import crypto from 'crypto';
import type { FastifyPluginAsync } from 'fastify';
import { env } from '../../config/env';
import { dbQuery, getDbUserProfile, kvGet, kvSet, requireAuthUserId, resolveAllowedRedirectUrl } from '../../infrastructure/db';
import { syncMediaPauseStates } from '../media/retention.service';
import { mayarService } from './mayar.service';
import { creditCopilotDewSeconds } from '../copilot/copilot-entitlement.service';
import {
  BUILTIN_SHOP_CATALOG,
  creditShopItemPurchase,
  creditSubscriptionDewBonus,
  ensureBillingTables,
  fulfillBillingOrder,
  getSubscriptionPlanMeta,
  isDewOnlyShopItem,
  NECTAR_REWARD_CHOICES,
  recordBillingTransaction,
  resolveBillingUserId,
  resolveOrderPricingAndMeta,
  SUBSCRIPTION_PLANS,
  updateBillingTransactionStatus,
} from './order.service';

interface SubscriptionCreditRow {
  id: string;
  planId: string;
  planName: string;
  durationDays: number;
  remainingDays: number;
  source: string;
  sourceCode?: string | null;
  status: 'available' | 'consumed' | 'expired';
  redeemedAt?: string | null;
  createdAt: string;
}

interface PaymentMethodRow {
  id: string;
  name: string;
  type: 'e-wallet' | 'card' | 'bank_transfer';
  provider?: string | null;
  details: string;
  last4?: string | null;
  isDefault: boolean;
  createdAt: string;
}

function getMidtransConfig() {
  const serverKey = (process.env.AP_MIDTRANS_SERVER_KEY || process.env.MIDTRANS_SERVER_KEY || '').trim();
  const clientKey =
    (process.env.AP_MIDTRANS_CLIENT_KEY || process.env.VITE_MIDTRANS_CLIENT_KEY || '').trim() ||
    'Mid-client-yRBpRaqmL0lFDRLN';
  const isProduction = process.env.AP_MIDTRANS_IS_PRODUCTION === 'true';
  return { serverKey, clientKey, isProduction };
}

function formatPaymentMethodLabel(paymentType?: string | null, gateway?: string | null): string {
  const raw = String(paymentType || '').trim();
  const lower = raw.toLowerCase();
  if (!raw || lower === 'manual') {
    if (gateway === 'mayar') return 'Mayar Checkout';
    if (gateway === 'midtrans') return 'Midtrans Snap';
    return 'Menunggu Pemilihan Metode';
  }
  if (lower === 'mayar') return 'Mayar (QRIS / E-Wallet / VA)';
  if (lower === 'midtrans') return 'Midtrans Snap';
  if (lower === 'qris') return 'QRIS';
  if (lower === 'gopay') return 'GoPay';
  if (lower === 'shopeepay') return 'ShopeePay';
  if (lower === 'bank_transfer' || lower === 'echannel') return 'Virtual Account Bank';
  if (lower === 'credit_card') return 'Kartu Kredit / Debit';
  if (lower === 'cstore') return 'Gerai Retail';
  return raw;
}

function resolveGatewayName(gateway?: string | null, snapToken?: string | null, paymentType?: string | null): string {
  const g = String(gateway || '').toLowerCase();
  const tok = String(snapToken || '').toLowerCase();
  const pt = String(paymentType || '').toLowerCase();
  if (g === 'mayar' || tok.startsWith('mayar_') || pt === 'mayar') return 'Mayar Payment Gateway';
  if (g === 'midtrans' || tok.length > 0 || pt === 'midtrans') return 'Midtrans Snap Gateway';
  return 'Anticeil Billing';
}

function resolveTxCategory(planId?: string | null, description?: string | null, id?: string | null): string {
  const p = String(planId || '').toLowerCase();
  const d = String(description || '').toLowerCase();
  const oid = String(id || '').toUpperCase();
  if (oid.includes('-BST-') || p === 'colony_boost' || d.includes('boost')) return 'boost';
  if (oid.includes('-GFT-') || p.startsWith('gift_') || d.includes('hadiah') || d.includes('gift')) return 'gift';
  if (oid.includes('-SHP-') || p.startsWith('shop_')) return 'shop';
  return 'subscription';
}

function maskAccountDetails(type: 'e-wallet' | 'card' | 'bank_transfer', provider: string, rawAccount: string): {
  details: string;
  last4: string | null;
} {
  const trimmed = rawAccount.trim();
  const digits = trimmed.replace(/\D/g, '');
  const last4 = digits.length >= 4 ? digits.slice(-4) : null;
  if (!trimmed) {
    return {
      details:
        type === 'e-wallet'
          ? `${provider || 'QRIS / E-Wallet'} Terhubung`
          : type === 'card'
          ? `${provider || 'Kartu'} Terdaftar`
          : `${provider || 'Virtual Account'} Bank`,
      last4: null,
    };
  }
  if (type === 'card' && digits.length >= 4) {
    return { details: `${provider ? `${provider} ` : ''}•••• •••• •••• ${digits.slice(-4)}`, last4 };
  }
  if (digits.length >= 7) {
    const head = digits.slice(0, Math.min(4, digits.length - 4));
    const tail = digits.slice(-4);
    return { details: `${provider ? `${provider} • ` : ''}${head}••••${tail}`, last4 };
  }
  return { details: `${provider ? `${provider} • ` : ''}${trimmed}`, last4 };
}

async function loadUserCredits(userId: string): Promise<SubscriptionCreditRow[]> {
  await ensureBillingTables();
  try {
    const rows = await dbQuery<any>(
      `SELECT * FROM anticeil_subscription_credits
       WHERE user_id = $1
       ORDER BY CASE WHEN status = 'available' THEN 0 ELSE 1 END, created_at DESC`,
      [userId]
    );
    return rows.map((r) => ({
      id: r.id,
      planId: r.plan_id,
      planName: r.plan_name,
      durationDays: Number(r.duration_days) || 30,
      remainingDays: Number(r.remaining_days) || 0,
      source: r.source || 'gift',
      sourceCode: r.source_code || null,
      status: r.status || 'available',
      redeemedAt: r.redeemed_at || null,
      createdAt: r.created_at || new Date().toISOString(),
    }));
  } catch {
    const kvList = await kvGet<SubscriptionCreditRow[]>(`subscription_credits_${userId}`, []);
    return Array.isArray(kvList) ? kvList : [];
  }
}

async function saveUserCredit(userId: string, credit: SubscriptionCreditRow): Promise<void> {
  await ensureBillingTables();
  try {
    await dbQuery(
      `INSERT INTO anticeil_subscription_credits
        (id, user_id, plan_id, plan_name, duration_days, remaining_days, source, source_code, status, redeemed_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW())
       ON CONFLICT (id) DO UPDATE SET
         remaining_days = $6,
         status = $9,
         redeemed_at = COALESCE($10, anticeil_subscription_credits.redeemed_at),
         updated_at = NOW()`,
      [
        credit.id,
        userId,
        credit.planId,
        credit.planName,
        credit.durationDays,
        credit.remainingDays,
        credit.source,
        credit.sourceCode || null,
        credit.status,
        credit.redeemedAt || null,
      ]
    );
    return;
  } catch {}

  const key = `subscription_credits_${userId}`;
  const current = await kvGet<SubscriptionCreditRow[]>(key, []);
  const next = [credit, ...(Array.isArray(current) ? current.filter((c) => c.id !== credit.id) : [])];
  await kvSet(key, next);
}

async function loadUserSubscription(userId: string) {
  await ensureBillingTables();
  const credits = await loadUserCredits(userId);
  let row: any = null;
  let fromDb = false;

  try {
    const rows = await dbQuery<any>('SELECT * FROM anticeil_user_subscriptions WHERE user_id = $1 LIMIT 1', [userId]);
    fromDb = true;
    row = rows[0] || null;
  } catch {
    row = await kvGet<any>(`user_subscription_${userId}`, null);
  }

  if (!row) {
    return {
      ...SUBSCRIPTION_PLANS.free,
      status: 'none' as const,
      billingCycle: 'month' as const,
      cancelAtPeriodEnd: false,
      canceledAt: null as string | null,
      renewsAt: undefined as string | undefined,
      credits,
    };
  }

  let planId = (row.plan_id ?? row.planId ?? 'free') as string;
  let status = (row.status ?? 'none') as 'active' | 'canceled' | 'past_due' | 'none';
  let boostSlots = Number(row.boost_slots ?? row.boostSlots ?? 0);
  let cancelAtPeriodEnd = Boolean(row.cancel_at_period_end ?? row.cancelAtPeriodEnd ?? false);
  let canceledAt = (row.canceled_at ?? row.canceledAt ?? null) as string | null;
  let renewsAt = (row.renews_at ?? row.renewsAt ?? undefined) as string | undefined;
  const billingCycle = ((row.billing_cycle ?? row.billingCycle ?? 'month') === 'year' ? 'year' : 'month') as
    | 'month'
    | 'year';

  // Expire canceled subscription automatically once period ends
  if ((status === 'canceled' || cancelAtPeriodEnd) && renewsAt && Date.now() >= new Date(renewsAt).getTime()) {
    planId = 'free';
    status = 'none';
    boostSlots = 0;
    cancelAtPeriodEnd = false;
    renewsAt = undefined;
    if (fromDb) {
      await dbQuery(
        `UPDATE anticeil_user_subscriptions
         SET plan_id = 'free', plan_name = $2, status = 'none', boost_slots = 0, cancel_at_period_end = FALSE, renews_at = NULL, updated_at = NOW()
         WHERE user_id = $1`,
        [userId, SUBSCRIPTION_PLANS.free.planName]
      ).catch(() => {});
      await syncMediaPauseStates({ userId }).catch(() => {});
    } else {
      await kvSet(`user_subscription_${userId}`, {
        ...SUBSCRIPTION_PLANS.free,
        status: 'none',
        billingCycle: 'month',
        cancelAtPeriodEnd: false,
        canceledAt,
      });
    }
  }

  const meta = getSubscriptionPlanMeta(planId);
  const isEntitledPaid =
    meta.planId !== 'free' &&
    (status === 'active' || (status === 'canceled' && Boolean(renewsAt && Date.now() < new Date(renewsAt).getTime())));
  const eligibleForRewardChoice =
    isEntitledPaid && (meta.planId === 'nectar_boost' || meta.planId === 'royal_enterprise');
  const periodKey = renewsAt ? String(renewsAt).slice(0, 10) : new Date().toISOString().slice(0, 7);
  const rewardClaim = await kvGet<{ choiceId?: string; periodKey?: string; claimedAt?: string } | null>(
    `nectar_reward_choice_${userId}`,
    null
  );
  const claimedInCurrentPeriod =
    rewardClaim && rewardClaim.periodKey === periodKey && rewardClaim.choiceId
      ? rewardClaim.choiceId
      : null;

  return {
    planId: meta.planId,
    planName: row.plan_name ?? row.planName ?? meta.planName,
    status,
    renewsAt,
    billingCycle,
    cancelAtPeriodEnd,
    canceledAt,
    boostSlots,
    perks: meta.perks,
    credits,
    rewardChoice: {
      eligible: eligibleForRewardChoice,
      claimedChoiceId: claimedInCurrentPeriod,
      claimedAt: claimedInCurrentPeriod ? rewardClaim?.claimedAt || null : null,
      periodKey,
      choices: NECTAR_REWARD_CHOICES,
    },
  };
}

async function persistUserSubscriptionState(
  userId: string,
  sub: {
    planId: string;
    planName: string;
    status: string;
    boostSlots: number;
    billingCycle: 'month' | 'year';
    cancelAtPeriodEnd: boolean;
    canceledAt?: string | null;
    renewsAt?: string | null;
  }
) {
  await ensureBillingTables();
  try {
    await dbQuery(
      `INSERT INTO anticeil_user_subscriptions
        (user_id, plan_id, plan_name, status, boost_slots, billing_cycle, cancel_at_period_end, canceled_at, renews_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW())
       ON CONFLICT (user_id) DO UPDATE SET
         plan_id = $2,
         plan_name = $3,
         status = $4,
         boost_slots = $5,
         billing_cycle = $6,
         cancel_at_period_end = $7,
         canceled_at = $8,
         renews_at = $9,
         updated_at = NOW()`,
      [
        userId,
        sub.planId,
        sub.planName,
        sub.status,
        sub.boostSlots,
        sub.billingCycle,
        sub.cancelAtPeriodEnd,
        sub.canceledAt || null,
        sub.renewsAt || null,
      ]
    );
    await syncMediaPauseStates({ userId }).catch(() => {});
    return;
  } catch {}

  const meta = getSubscriptionPlanMeta(sub.planId);
  await kvSet(`user_subscription_${userId}`, {
    ...sub,
    perks: meta.perks,
  });
}

async function loadUserPaymentMethods(userId: string): Promise<PaymentMethodRow[]> {
  await ensureBillingTables();
  try {
    const rows = await dbQuery<any>(
      `SELECT * FROM anticeil_payment_methods
       WHERE user_id = $1
       ORDER BY is_default DESC, created_at DESC`,
      [userId]
    );
    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      type: (r.type || 'e-wallet') as PaymentMethodRow['type'],
      provider: r.provider || null,
      details: r.details,
      last4: r.last4 || null,
      isDefault: Boolean(r.is_default),
      createdAt: r.created_at || new Date().toISOString(),
    }));
  } catch {
    const key = `billing_payment_methods_${userId}`;
    const list = await kvGet<PaymentMethodRow[]>(key, []);
    const clean = (Array.isArray(list) ? list : []).filter((p) => p && p.id !== 'pm-qris' && p.id !== 'pm-va');
    return clean.sort((a, b) => Number(Boolean(b.isDefault)) - Number(Boolean(a.isDefault)));
  }
}

async function loadUserTransactions(userId: string) {
  await ensureBillingTables();
  const profile = await getDbUserProfile(userId).catch(() => null);
  let rows: any[] = [];

  try {
    rows = await dbQuery<any>(
      `SELECT id, user_id, plan_id, description, amount, currency, status, payment_type, gateway, snap_token, payment_url, created_at, updated_at
       FROM anticeil_billing_transactions
       WHERE user_id = $1
       ORDER BY created_at DESC
       LIMIT 100`,
      [userId]
    );
  } catch {
    const kvList = await kvGet<any[]>(`billing_transactions_${userId}`, []);
    rows = Array.isArray(kvList) ? kvList : [];
  }

  return Promise.all(
    rows.map(async (r) => {
      const id = String(r.id);
      const snapToken = r.snap_token ?? r.snapToken ?? null;
      const paymentType = r.payment_type ?? r.paymentType ?? null;
      let paymentUrl = r.payment_url ?? r.paymentUrl ?? null;

      if (!paymentUrl && typeof snapToken === 'string' && snapToken.startsWith('mayar_')) {
        const cached = await kvGet<any>(`mayar_order_${id}`, null);
        if (cached?.paymentUrl) paymentUrl = cached.paymentUrl;
      }

      const planId = String(r.plan_id ?? r.planId ?? '');
      const description = String(r.description || 'Transaksi Anticeil');
      const gateway = resolveGatewayName(r.gateway, snapToken, paymentType);
      return {
        id,
        planId,
        description,
        amount: Number(r.amount) || 0,
        currency: String(r.currency || 'IDR'),
        status: (r.status || 'pending') as 'settlement' | 'pending' | 'failed' | 'canceled',
        date: r.created_at ?? r.createdAt ?? r.date ?? new Date().toISOString(),
        updatedAt: r.updated_at ?? r.updatedAt ?? r.created_at ?? new Date().toISOString(),
        paymentMethod: formatPaymentMethodLabel(paymentType, r.gateway),
        rawPaymentType: paymentType,
        gateway,
        category: resolveTxCategory(planId, description, id),
        paymentUrl,
        snapToken,
        invoiceNumber: `INV-${id.replace(/^trx_/i, '').toUpperCase()}`,
        customerName: profile?.name || 'Pengguna Anticeil',
        customerEmail: profile?.email || null,
      };
    })
  );
}

async function checkMidtransOrderStatus(orderId: string) {
  const { serverKey, isProduction } = getMidtransConfig();
  if (!serverKey) {
    return { configured: false as const };
  }
  const auth = Buffer.from(`${serverKey}:`).toString('base64');
  const endpoint = isProduction
    ? `https://api.midtrans.com/v2/${encodeURIComponent(orderId)}/status`
    : `https://api.sandbox.midtrans.com/v2/${encodeURIComponent(orderId)}/status`;
  const res = await fetch(endpoint, {
    headers: { Accept: 'application/json', Authorization: `Basic ${auth}` },
  });
  const data = (await res.json()) as any;
  const txStatus = String(data?.transaction_status || '').toLowerCase();
  const fraudStatus = String(data?.fraud_status || '').toLowerCase();
  const isPaid = txStatus === 'settlement' || (txStatus === 'capture' && fraudStatus === 'accept');
  const isFailed = txStatus === 'expire' || txStatus === 'cancel' || txStatus === 'deny' || txStatus === 'failure';
  return {
    configured: true as const,
    txStatus,
    isPaid,
    isFailed,
    paymentType: data?.payment_type || 'midtrans',
    statusMessage: data?.status_message || null,
  };
}

function inferOrderFlags(orderId: string, planId?: string | null) {
  const upper = orderId.toUpperCase();
  const p = String(planId || '').toLowerCase();
  const isGift = upper.includes('-GFT-') || p.startsWith('gift_');
  const isShop = upper.includes('-SHP-') || p.startsWith('shop_');
  const isBoost = !isGift && (upper.includes('-BST-') || p === 'colony_boost');
  let boostCount = 1;
  if (isBoost) {
    const match = upper.match(/-BST-(\d+)-/);
    if (match) boostCount = Math.max(1, Number(match[1]) || 1);
  }
  const fallbackPlanId = upper.includes('-ROY-')
    ? 'royal_enterprise'
    : upper.includes('-POL-')
    ? 'nectar_basic'
    : upper.includes('-BST-')
    ? 'boost_1m'
    : upper.includes('-YEA-')
    ? 'nectar_1y'
    : 'nectar_boost';
  return {
    isGift,
    isShop,
    isBoost,
    count: boostCount,
    planId: p || fallbackPlanId,
  };
}

export const billingRoutes: FastifyPluginAsync = async (app) => {
  await ensureBillingTables().catch(() => {});
  const prefixes = ['/v1/billing', '/api/v1/billing'];

  for (const prefix of prefixes) {
    // ── Subscriptions ───────────────────────────────────────────────────────
    app.get(`${prefix}/subscriptions`, async (req, reply) => {
      const userId = requireAuthUserId(req, reply);
      if (!userId) return;
      return loadUserSubscription(userId);
    });

    app.post(`${prefix}/subscriptions`, async (req, reply) => {
      const userId = requireAuthUserId(req, reply);
      if (!userId) return;
      const body = ((req as any).body || {}) as Record<string, any>;
      const requestedPlan = String(body.planId || 'free');
      if (requestedPlan !== 'free') {
        return reply.status(400).send({
          success: false,
          error: 'PAYMENT_VERIFICATION_REQUIRED',
          message: 'Aktivasi langganan berbayar memerlukan verifikasi pembayaran Mayar/Midtrans atau klaim kredit.',
        });
      }
      await persistUserSubscriptionState(userId, {
        planId: 'free',
        planName: SUBSCRIPTION_PLANS.free.planName,
        status: 'none',
        boostSlots: 0,
        billingCycle: 'month',
        cancelAtPeriodEnd: false,
        canceledAt: new Date().toISOString(),
        renewsAt: null,
      });
      return loadUserSubscription(userId);
    });

    app.post(`${prefix}/subscriptions/cancel`, async (req, reply) => {
      const userId = requireAuthUserId(req, reply);
      if (!userId) return;
      const body = ((req as any).body || {}) as Record<string, any>;
      const current = await loadUserSubscription(userId);
      const immediate = Boolean(body.immediate);
      const nowIso = new Date().toISOString();
      const hasFuturePeriod = Boolean(current.renewsAt && new Date(current.renewsAt).getTime() > Date.now());

      if (!immediate && current.planId !== 'free' && hasFuturePeriod) {
        await persistUserSubscriptionState(userId, {
          planId: current.planId,
          planName: current.planName,
          status: 'canceled',
          boostSlots: current.boostSlots,
          billingCycle: current.billingCycle,
          cancelAtPeriodEnd: true,
          canceledAt: nowIso,
          renewsAt: current.renewsAt || null,
        });
      } else {
        await persistUserSubscriptionState(userId, {
          planId: 'free',
          planName: SUBSCRIPTION_PLANS.free.planName,
          status: 'none',
          boostSlots: 0,
          billingCycle: 'month',
          cancelAtPeriodEnd: false,
          canceledAt: nowIso,
          renewsAt: null,
        });
      }
      return loadUserSubscription(userId);
    });

    app.post(`${prefix}/subscriptions/resume`, async (req, reply) => {
      const userId = requireAuthUserId(req, reply);
      if (!userId) return;
      const current = await loadUserSubscription(userId);
      if (current.planId === 'free' || !current.renewsAt || new Date(current.renewsAt).getTime() <= Date.now()) {
        return reply.status(400).send({
          success: false,
          message: 'Tidak ada langganan dibatalkan yang masih aktif periodenya untuk dilanjutkan.',
        });
      }
      await persistUserSubscriptionState(userId, {
        planId: current.planId,
        planName: current.planName,
        status: 'active',
        boostSlots: current.boostSlots,
        billingCycle: current.billingCycle,
        cancelAtPeriodEnd: false,
        canceledAt: null,
        renewsAt: current.renewsAt,
      });
      return loadUserSubscription(userId);
    });

    app.post(`${prefix}/subscriptions/reward-choice`, async (req, reply) => {
      const userId = requireAuthUserId(req, reply);
      if (!userId) return;
      const body = ((req as any).body || {}) as { choiceId?: string };
      const choiceId = String(body.choiceId || '').trim();
      const choice = NECTAR_REWARD_CHOICES.find((c) => c.id === choiceId);
      if (!choice) {
        return reply.status(400).send({ success: false, message: 'Pilihan hadiah tidak valid.' });
      }

      const current = await loadUserSubscription(userId);
      const isActivePaid =
        current.status === 'active' ||
        (current.status === 'canceled' && Boolean(current.renewsAt && new Date(current.renewsAt).getTime() > Date.now()));
      if (!isActivePaid || (current.planId !== 'nectar_boost' && current.planId !== 'royal_enterprise')) {
        return reply.status(403).send({
          success: false,
          error: 'NECTAR_REQUIRED',
          message: 'Free Reward Choice hanya tersedia bagi pelanggan aktif Nectar atau Royal Enterprise.',
        });
      }

      const periodKey = current.rewardChoice?.periodKey || new Date().toISOString().slice(0, 7);
      if (current.rewardChoice?.claimedChoiceId) {
        return reply.status(409).send({
          success: false,
          error: 'REWARD_ALREADY_CLAIMED',
          message: 'Anda sudah mengklaim hadiah pilihan pada periode langganan ini.',
          claimedChoiceId: current.rewardChoice.claimedChoiceId,
        });
      }

      let dewGranted = 0;
      let newBalance: { dew: number; orbs: number; currencyCode: string } | undefined;

      if (choice.id === 'extra_dew_150') {
        const wallet = await creditCopilotDewSeconds(userId, 150);
        const bal = await kvGet<any>(`community_shop_balance_${userId}`, null);
        dewGranted = 150;
        const dewTotal =
          typeof bal?.dew === 'number' ? bal.dew : Math.floor((wallet?.dewBalanceSeconds || 0) / 60);
        newBalance = { dew: dewTotal, orbs: dewTotal, currencyCode: bal?.currencyCode || 'IDR' };
      } else if (choice.id === 'extra_boost_1') {
        await persistUserSubscriptionState(userId, {
          planId: current.planId,
          planName: current.planName,
          status: current.status,
          boostSlots: (current.boostSlots || 0) + 1,
          billingCycle: current.billingCycle || 'month',
          cancelAtPeriodEnd: Boolean(current.cancelAtPeriodEnd),
          canceledAt: current.canceledAt || null,
          renewsAt: current.renewsAt || null,
        });
      } else if (choice.id === 'gold_bee_frame') {
        await creditShopItemPurchase({
          targetUserId: userId,
          itemId: 'gold_bee',
          orderId: `reward_${userId}_${periodKey}`,
          gateway: 'nectar_reward_choice',
        });
      }

      await kvSet(`nectar_reward_choice_${userId}`, {
        choiceId: choice.id,
        periodKey,
        claimedAt: new Date().toISOString(),
      });

      const subscription = await loadUserSubscription(userId);
      return reply.send({
        success: true,
        claimedChoice: choice,
        dewGranted,
        newBalance,
        subscription,
        message: `Hadiah "${choice.title}" berhasil diklaim ke akun Anda!`,
      });
    });

    // ── Subscription Credits ────────────────────────────────────────────────
    app.get(`${prefix}/credits`, async (req, reply) => {
      const userId = requireAuthUserId(req, reply);
      if (!userId) return;
      const credits = await loadUserCredits(userId);
      return {
        credits,
        availableCount: credits.filter((c) => c.status === 'available').length,
      };
    });

    app.post(`${prefix}/credits/:id/apply`, async (req, reply) => {
      const userId = requireAuthUserId(req, reply);
      if (!userId) return;
      const { id } = req.params as { id: string };

      let target: SubscriptionCreditRow | undefined;
      let consumedInDb = false;
      try {
        const claimed = await dbQuery<any>(
          `UPDATE anticeil_subscription_credits
           SET status = 'consumed', remaining_days = 0, redeemed_at = NOW(), updated_at = NOW()
           WHERE id = $1 AND user_id = $2 AND status = 'available' AND remaining_days > 0
           RETURNING *`,
          [id, userId]
        );
        consumedInDb = true;
        if (claimed[0]) {
          target = {
            id: claimed[0].id,
            planId: claimed[0].plan_id,
            planName: claimed[0].plan_name,
            durationDays: Number(claimed[0].duration_days) || 30,
            remainingDays: Number(claimed[0].duration_days) || 30,
            source: claimed[0].source || 'gift',
            sourceCode: claimed[0].source_code || null,
            status: 'consumed',
            redeemedAt: claimed[0].redeemed_at || new Date().toISOString(),
            createdAt: claimed[0].created_at || new Date().toISOString(),
          };
        }
      } catch {
        consumedInDb = false;
      }

      if (!target) {
        if (consumedInDb) {
          const credits = await loadUserCredits(userId);
          const existing = credits.find((c) => c.id === id);
          if (!existing) {
            return reply.status(404).send({ success: false, message: 'Kredit langganan tidak ditemukan.' });
          }
          return reply.status(400).send({ success: false, message: 'Kredit langganan ini sudah digunakan atau kedaluwarsa.' });
        }
        const credits = await loadUserCredits(userId);
        const found = credits.find((c) => c.id === id);
        if (!found) {
          return reply.status(404).send({ success: false, message: 'Kredit langganan tidak ditemukan.' });
        }
        if (found.status !== 'available' || found.remainingDays <= 0) {
          return reply.status(400).send({ success: false, message: 'Kredit langganan ini sudah digunakan atau kedaluwarsa.' });
        }
        target = found;
      }

      const current = await loadUserSubscription(userId);
      const planMeta = getSubscriptionPlanMeta(target.planId);
      const resolvedPlanId = planMeta.planId === 'free' ? 'nectar_boost' : planMeta.planId;
      const resolvedMeta = SUBSCRIPTION_PLANS[resolvedPlanId];
      const addMs = target.remainingDays * 24 * 60 * 60 * 1000;
      const now = Date.now();
      let newRenewDate = new Date(now + addMs);

      if (current.status === 'active' && current.planId !== 'free' && current.renewsAt) {
        const currentRenewMs = new Date(current.renewsAt).getTime();
        if (currentRenewMs > now) {
          if (current.planId === resolvedPlanId) {
            newRenewDate = new Date(currentRenewMs + addMs);
          } else {
            const leftoverDays = Math.floor((currentRenewMs - now) / (24 * 60 * 60 * 1000));
            if (leftoverDays >= 1) {
              await saveUserCredit(userId, {
                id: `cred_sw_${Date.now()}`,
                planId: current.planId,
                planName: current.planName,
                durationDays: leftoverDays,
                remainingDays: leftoverDays,
                source: 'plan_switch',
                sourceCode: null,
                status: 'available',
                createdAt: new Date().toISOString(),
              });
            }
          }
        }
      }

      const renewIso = newRenewDate.toISOString();
      const consumedCredit: SubscriptionCreditRow = {
        ...target,
        remainingDays: 0,
        status: 'consumed',
        redeemedAt: new Date().toISOString(),
      };
      await saveUserCredit(userId, consumedCredit);

      const nextBoostSlots = Math.max(current.boostSlots || 0, resolvedMeta.boostSlots);
      await persistUserSubscriptionState(userId, {
        planId: resolvedPlanId,
        planName: resolvedMeta.planName,
        status: 'active',
        boostSlots: nextBoostSlots,
        billingCycle: target.durationDays >= 360 ? 'year' : 'month',
        cancelAtPeriodEnd: false,
        canceledAt: null,
        renewsAt: renewIso,
      });

      const dewCredit = await creditSubscriptionDewBonus(userId, resolvedPlanId, `credit_${target.id}`);
      const updatedSub = await loadUserSubscription(userId);
      return reply.send({
        success: true,
        subscription: updatedSub,
        credit: consumedCredit,
        credits: updatedSub.credits,
        dewGranted: dewCredit.dewGranted,
        newBalance: dewCredit.newBalance,
        message: `Kredit ${resolvedMeta.planName} (${target.durationDays} hari) berhasil diaktifkan!`,
      });
    });

    // ── Payment Methods (Full CRUD) ─────────────────────────────────────────
    app.get(`${prefix}/payment-methods`, async (req, reply) => {
      const userId = requireAuthUserId(req, reply);
      if (!userId) return;
      return loadUserPaymentMethods(userId);
    });

    app.post(`${prefix}/payment-methods`, async (req, reply) => {
      await ensureBillingTables();
      const userId = requireAuthUserId(req, reply);
      if (!userId) return;
      const body = ((req as any).body || {}) as Record<string, any>;
      const type = (['e-wallet', 'bank_transfer', 'card'].includes(body.type) ? body.type : 'e-wallet') as
        | 'e-wallet'
        | 'bank_transfer'
        | 'card';
      const provider = String(body.provider || '').trim();
      const rawAccount = String(body.accountNumber || body.details || '').trim();
      const customName = String(body.name || '').trim();

      if (!provider && !customName) {
        return reply.status(400).send({ success: false, message: 'Nama atau penyedia metode pembayaran wajib diisi.' });
      }
      if (!rawAccount) {
        return reply.status(400).send({ success: false, message: 'Nomor akun, VA, e-wallet, atau 4 digit terakhir kartu wajib diisi.' });
      }

      const { details, last4 } = maskAccountDetails(type, provider, rawAccount);
      const name = customName || (provider ? `${provider}` : 'Metode Pembayaran');
      const existing = await loadUserPaymentMethods(userId);
      const isDefault = body.isDefault === true || existing.length === 0;
      const newMethod: PaymentMethodRow = {
        id: `pm_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name,
        type,
        provider: provider || null,
        details,
        last4,
        isDefault,
        createdAt: new Date().toISOString(),
      };

      try {
        if (isDefault) {
          await dbQuery('UPDATE anticeil_payment_methods SET is_default = FALSE, updated_at = NOW() WHERE user_id = $1', [
            userId,
          ]);
        }
        await dbQuery(
          `INSERT INTO anticeil_payment_methods (id, user_id, name, type, provider, details, last4, is_default)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
          [newMethod.id, userId, newMethod.name, newMethod.type, newMethod.provider, newMethod.details, newMethod.last4, isDefault]
        );
      } catch {
        const key = `billing_payment_methods_${userId}`;
        const updated = existing.map((p) => (isDefault ? { ...p, isDefault: false } : p));
        await kvSet(key, [newMethod, ...updated]);
      }

      return reply.status(201).send(newMethod);
    });

    app.patch(`${prefix}/payment-methods/:id`, async (req, reply) => {
      await ensureBillingTables();
      const userId = requireAuthUserId(req, reply);
      if (!userId) return;
      const { id } = req.params as { id: string };
      const body = ((req as any).body || {}) as Record<string, any>;
      const existing = await loadUserPaymentMethods(userId);
      const target = existing.find((p) => p.id === id);

      if (!target) {
        return reply.status(404).send({ success: false, message: 'Metode pembayaran tidak ditemukan.' });
      }

      const nextName = typeof body.name === 'string' && body.name.trim() ? body.name.trim() : target.name;
      const nextDetails = typeof body.details === 'string' && body.details.trim() ? body.details.trim() : target.details;
      const nextDefault = body.isDefault === true ? true : body.isDefault === false ? false : target.isDefault;

      try {
        if (nextDefault) {
          await dbQuery('UPDATE anticeil_payment_methods SET is_default = FALSE, updated_at = NOW() WHERE user_id = $1', [
            userId,
          ]);
        }
        await dbQuery(
          `UPDATE anticeil_payment_methods
           SET name = $3, details = $4, is_default = $5, updated_at = NOW()
           WHERE id = $1 AND user_id = $2`,
          [id, userId, nextName, nextDetails, nextDefault]
        );
      } catch {
        const key = `billing_payment_methods_${userId}`;
        const updatedList = existing.map((p) => {
          if (p.id === id) return { ...p, name: nextName, details: nextDetails, isDefault: nextDefault };
          return nextDefault ? { ...p, isDefault: false } : p;
        });
        await kvSet(key, updatedList);
      }

      const refreshed = await loadUserPaymentMethods(userId);
      return refreshed.find((p) => p.id === id) || { ...target, name: nextName, details: nextDetails, isDefault: nextDefault };
    });

    app.delete(`${prefix}/payment-methods/:id`, async (req, reply) => {
      await ensureBillingTables();
      const userId = requireAuthUserId(req, reply);
      if (!userId) return;
      const { id } = req.params as { id: string };
      const existing = await loadUserPaymentMethods(userId);
      const target = existing.find((p) => p.id === id);

      if (!target) {
        return reply.status(404).send({ success: false, message: 'Metode pembayaran tidak ditemukan.' });
      }

      const remaining = existing.filter((p) => p.id !== id);
      const promoteId = target.isDefault && remaining.length > 0 ? remaining[0].id : null;

      try {
        await dbQuery('DELETE FROM anticeil_payment_methods WHERE id = $1 AND user_id = $2', [id, userId]);
        if (promoteId) {
          await dbQuery('UPDATE anticeil_payment_methods SET is_default = TRUE, updated_at = NOW() WHERE id = $1 AND user_id = $2', [
            promoteId,
            userId,
          ]);
        }
      } catch {
        const key = `billing_payment_methods_${userId}`;
        await kvSet(
          key,
          remaining.map((p) => (p.id === promoteId ? { ...p, isDefault: true } : p))
        );
      }

      return { success: true, id };
    });

    // ── Transactions & Invoices ─────────────────────────────────────────────
    app.get(`${prefix}/transactions`, async (req, reply) => {
      const userId = requireAuthUserId(req, reply);
      if (!userId) return;
      const query = ((req.query as any) || {}) as Record<string, string>;
      const list = await loadUserTransactions(userId);
      const cat = (query.category || 'all').toLowerCase();
      const search = (query.search || '').trim().toLowerCase();
      return list.filter((tx) => {
        if (cat !== 'all' && tx.category !== cat) return false;
        if (search) {
          const hay = `${tx.id} ${tx.description} ${tx.paymentMethod} ${tx.gateway} ${tx.invoiceNumber}`.toLowerCase();
          if (!hay.includes(search)) return false;
        }
        return true;
      });
    });

    app.post(`${prefix}/transactions/:id/verify`, async (req, reply) => {
      const userId = requireAuthUserId(req, reply);
      if (!userId) return;
      const { id } = req.params as { id: string };
      const txs = await loadUserTransactions(userId);
      const tx = txs.find((t) => t.id === id);

      if (!tx) {
        return reply.status(404).send({ success: false, message: 'Transaksi tidak ditemukan.' });
      }
      if (tx.status === 'settlement') {
        return reply.send({ success: true, status: 'settlement', message: 'Transaksi ini sudah lunas & terverifikasi.' });
      }

      const cachedMayar = await kvGet<any>(`mayar_order_${tx.id}`, null);
      const flags = inferOrderFlags(tx.id, tx.planId || cachedMayar?.planId);
      const isMayar = tx.gateway.toLowerCase().includes('mayar') || String(tx.snapToken || '').startsWith('mayar_') || Boolean(cachedMayar);

      if (isMayar) {
        if (!mayarService.isConfigured()) {
          return reply.status(503).send({ success: false, status: tx.status, message: 'Mayar gateway belum dikonfigurasi.' });
        }
        const paymentId =
          cachedMayar?.paymentId ||
          (typeof tx.snapToken === 'string' ? tx.snapToken.replace(/^mayar_/, '') : '');
        if (!paymentId) {
          return reply.send({ success: false, status: 'pending', message: 'ID pembayaran Mayar tidak ditemukan.' });
        }
        const statusInfo = await mayarService.getPaymentStatus(paymentId);
        if (statusInfo.isPaid) {
          return reply.send(
            await fulfillBillingOrder({
              orderId: tx.id,
              planId: cachedMayar?.planId || flags.planId,
              targetUserId: userId,
              itemDesc: tx.description,
              paymentType: 'mayar',
              gateway: 'mayar',
              cycle: cachedMayar?.cycle,
              isGift: cachedMayar?.isGiftOrder ?? flags.isGift,
              isShop: cachedMayar?.isShopOrder ?? flags.isShop,
              itemId: cachedMayar?.itemId,
              isBoost: cachedMayar?.isBoostOrder ?? flags.isBoost,
              count: cachedMayar?.count ?? flags.count,
            })
          );
        }
        if (['expired', 'expire', 'failed', 'canceled', 'cancelled'].includes(statusInfo.status)) {
          await updateBillingTransactionStatus({ orderId: tx.id, targetUserId: userId, status: 'failed' });
          return reply.send({ success: false, status: 'failed', message: `Pembayaran Mayar berstatus ${statusInfo.status}.` });
        }
        return reply.send({
          success: false,
          status: statusInfo.status || 'pending',
          message: 'Pembayaran Mayar belum diselesaikan.',
        });
      }

      const midtrans = await checkMidtransOrderStatus(tx.id);
      if (!midtrans.configured) {
        return reply.status(503).send({ success: false, status: tx.status, message: 'Gateway pembayaran belum dikonfigurasi.' });
      }
      if (midtrans.isPaid) {
        return reply.send(
          await fulfillBillingOrder({
            orderId: tx.id,
            planId: flags.planId,
            targetUserId: userId,
            itemDesc: tx.description,
            paymentType: midtrans.paymentType,
            gateway: 'midtrans',
            isGift: flags.isGift,
            isShop: flags.isShop,
            isBoost: flags.isBoost,
            count: flags.count,
          })
        );
      }
      if (midtrans.isFailed) {
        await updateBillingTransactionStatus({
          orderId: tx.id,
          targetUserId: userId,
          status: 'failed',
          paymentType: midtrans.paymentType,
          gateway: 'midtrans',
        });
        return reply.send({ success: false, status: 'failed', message: `Pembayaran Midtrans ${midtrans.txStatus}.` });
      }
      return reply.send({
        success: false,
        status: midtrans.txStatus || 'pending',
        message: midtrans.statusMessage || 'Pembayaran masih menunggu penyelesaian.',
      });
    });

    app.post(`${prefix}/transactions/:id/cancel`, async (req, reply) => {
      const userId = requireAuthUserId(req, reply);
      if (!userId) return;
      const { id } = req.params as { id: string };
      const txs = await loadUserTransactions(userId);
      const tx = txs.find((t) => t.id === id);

      if (!tx) {
        return reply.status(404).send({ success: false, message: 'Transaksi tidak ditemukan.' });
      }
      if (tx.status === 'settlement') {
        return reply.status(400).send({ success: false, message: 'Transaksi yang sudah lunas tidak dapat dibatalkan.' });
      }

      await updateBillingTransactionStatus({ orderId: id, targetUserId: userId, status: 'canceled' });
      return reply.send({ success: true, id, status: 'canceled', message: 'Tagihan tertunda dibatalkan.' });
    });

    // ── Mayar Checkout / Verify / Webhook ───────────────────────────────────
    app.post(`${prefix}/mayar-checkout`, async (req, reply) => {
      if (!mayarService.isConfigured()) {
        return reply.send({ configured: false, paymentUrl: '', orderId: '' });
      }

      const body = ((req as any).body || {}) as Record<string, any>;
      if (body.isShop || body.itemId) {
        const storedItems = await kvGet<any[]>('community_shop_items', []);
        const targetItem =
          (Array.isArray(storedItems) ? storedItems : []).find((i) => i?.id === body.itemId) ||
          (body.itemId ? BUILTIN_SHOP_CATALOG[String(body.itemId)] : undefined);
        if (body.allowDew === true || isDewOnlyShopItem(targetItem)) {
          return reply.status(400).send({
            configured: true,
            paymentUrl: '',
            orderId: '',
            error: 'DEW_ONLY_ITEM',
            message: 'Item Toko Dew hanya dapat dibeli menggunakan saldo Dew, bukan uang asli.',
          });
        }
      }

      let meta: Awaited<ReturnType<typeof resolveOrderPricingAndMeta>>;
      try {
        meta = await resolveOrderPricingAndMeta(req);
      } catch (err: any) {
        const msg = String(err?.message || 'ITEM_INVALID');
        const statusCode = msg.includes('AUTHENTICATION_REQUIRED')
          ? 401
          : msg.includes('FAMILY_SPENDING_CAP_EXCEEDED')
          ? 403
          : 400;
        return reply.status(statusCode).send({
          configured: true,
          paymentUrl: '',
          orderId: '',
          error: msg.includes('FAMILY_SPENDING_CAP_EXCEEDED') ? 'FAMILY_SPENDING_CAP_EXCEEDED' : msg,
          message: msg.replace(/^(FAMILY_SPENDING_CAP_EXCEEDED|AUTHENTICATION_REQUIRED):\s*/, '') || 'Item tidak valid untuk checkout.',
        });
      }
      const reqOrigin = req.headers?.origin && env.isAllowedOrigin(String(req.headers.origin)) ? String(req.headers.origin) : env.frontendUrl;
      const redirectUrl = resolveAllowedRedirectUrl(
        body.redirectUrl,
        `/?mayarOrder=${encodeURIComponent(meta.orderId)}`
      ) || `${reqOrigin.replace(/\/+$/, '')}/?mayarOrder=${encodeURIComponent(meta.orderId)}`;

      try {
        const paymentLink = await mayarService.createPaymentLink({
          name: meta.userName,
          email: meta.userEmail,
          amount: meta.grossAmount,
          redirectUrl,
          description: `${meta.itemName} (${meta.orderId})`,
        });

        await recordBillingTransaction({
          id: meta.orderId,
          userId: meta.currentUserId,
          planId: meta.planId,
          description: meta.itemName,
          amount: meta.grossAmount,
          currency: 'IDR',
          status: 'pending',
          snapToken: `mayar_${paymentLink.id}`,
          paymentType: 'mayar',
          gateway: 'mayar',
          paymentUrl: paymentLink.link,
        });

        await kvSet(`mayar_order_${meta.orderId}`, {
          ...meta,
          paymentId: paymentLink.id,
          paymentUrl: paymentLink.link,
        });
        await kvSet(`mayar_payment_${paymentLink.id}`, { orderId: meta.orderId });

        return reply.send({
          configured: true,
          paymentId: paymentLink.id,
          paymentUrl: paymentLink.link,
          orderId: meta.orderId,
        });
      } catch (err: any) {
        req.log.error({ err }, '[Mayar] Failed to create payment link');
        return reply.send({
          configured: true,
          paymentUrl: '',
          orderId: meta.orderId,
          error: err?.message || 'Gagal membuat link pembayaran Mayar',
        });
      }
    });

    app.post(`${prefix}/mayar-verify`, async (req, reply) => {
      const authUserId = requireAuthUserId(req, reply);
      if (!authUserId) return;
      const { orderId, paymentId } = ((req as any).body || {}) as Record<string, any>;
      let resolvedOrderId = orderId as string | undefined;

      if (!resolvedOrderId && paymentId) {
        const map = await kvGet<{ orderId?: string }>(`mayar_payment_${paymentId}`, {});
        resolvedOrderId = map?.orderId;
      }
      if (!resolvedOrderId) {
        return reply.status(400).send({ success: false, message: 'orderId atau paymentId wajib diisi' });
      }

      const cached = await kvGet<any>(`mayar_order_${resolvedOrderId}`, null);
      let resolvedPaymentId = paymentId || cached?.paymentId;
      let planId = cached?.planId || 'nectar_boost';
      let targetUserId = cached?.currentUserId || authUserId;
      let itemDesc = cached?.itemName || '';

      try {
        const txRows = await dbQuery<any>(
          'SELECT user_id, plan_id, description, status, snap_token FROM anticeil_billing_transactions WHERE id = $1 LIMIT 1',
          [resolvedOrderId]
        );
        if (txRows[0]) {
          if (!resolvedPaymentId && typeof txRows[0].snap_token === 'string' && txRows[0].snap_token.startsWith('mayar_')) {
            resolvedPaymentId = txRows[0].snap_token.replace(/^mayar_/, '');
          }
          if (txRows[0].user_id) targetUserId = txRows[0].user_id;
          if (txRows[0].plan_id) planId = txRows[0].plan_id;
          if (txRows[0].description) itemDesc = txRows[0].description;
          if (targetUserId !== authUserId) {
            return reply.status(403).send({ success: false, message: 'Anda tidak memiliki akses ke pesanan ini.' });
          }
          if (txRows[0].status === 'settlement') {
            const credited = await kvGet<{ dewGranted?: number } | null>(`mayar_dew_credited_${resolvedOrderId}`, null);
            const bal = await kvGet<any>(`community_shop_balance_${targetUserId}`, null);
            const currentDew = typeof bal?.dew === 'number' ? bal.dew : typeof bal?.orbs === 'number' ? bal.orbs : undefined;
            return reply.send({
              success: true,
              status: 'settlement',
              plan: planId,
              dewGranted: credited?.dewGranted || 0,
              newBalance:
                typeof currentDew === 'number'
                  ? { dew: currentDew, orbs: currentDew, currencyCode: bal?.currencyCode || 'IDR' }
                  : undefined,
              message: 'Pembayaran Mayar sudah terverifikasi!',
            });
          }
        }
      } catch {}

      if (targetUserId !== authUserId) {
        return reply.status(403).send({ success: false, message: 'Anda tidak memiliki akses ke pesanan ini.' });
      }
      if (!mayarService.isConfigured() || !resolvedPaymentId) {
        return reply.send({ success: false, status: 'pending', message: 'Pembayaran Mayar belum selesai' });
      }

      try {
        const statusInfo = await mayarService.getPaymentStatus(resolvedPaymentId);
        if (!statusInfo.isPaid) {
          return reply.send({
            success: false,
            status: statusInfo.status || 'pending',
            message: 'Pembayaran Mayar belum selesai.',
          });
        }

        const result = await fulfillBillingOrder({
          orderId: resolvedOrderId,
          planId,
          targetUserId,
          itemDesc,
          paymentType: 'mayar',
          gateway: 'mayar',
          cycle: cached?.cycle,
          isGift: cached?.isGiftOrder || resolvedOrderId.includes('-GFT-'),
          isShop: cached?.isShopOrder || resolvedOrderId.includes('-SHP-'),
          itemId: cached?.itemId,
          isBoost: cached?.isBoostOrder || resolvedOrderId.includes('-BST-'),
          count: cached?.count || 1,
        });
        return reply.send(result);
      } catch (err: any) {
        return reply.send({
          success: false,
          status: 'pending',
          message: err?.message || 'Gagal memverifikasi pembayaran Mayar',
        });
      }
    });

    app.all(`${prefix}/mayar-webhook`, async (req, reply) => {
      if (!mayarService.verifyWebhookToken(req)) {
        return reply.status(401).send({ ok: false, message: 'Invalid Mayar webhook token' });
      }

      const payload = ((req as any).body || {}) as Record<string, any>;
      const event = String(payload?.event || '').toLowerCase();
      const data = payload?.data || payload;
      const status = String(data?.status || '').toLowerCase();
      const isPaid = event === 'payment.received' || status === 'paid' || status === 'settled' || status === 'success';
      if (!isPaid) return reply.send({ ok: true, ignored: true });

      const paymentId = data?.productId || data?.paymentLinkId || data?.id;
      let orderId: string | undefined;
      if (paymentId) {
        const map = await kvGet<{ orderId?: string }>(`mayar_payment_${paymentId}`, {});
        orderId = map?.orderId;
      }
      if (!orderId && typeof data?.productDescription === 'string') {
        const match = data.productDescription.match(/AC-[A-Z0-9-]+|ATC-\d+-[A-Z0-9]+/);
        if (match) orderId = match[0];
      }
      if (!orderId) return reply.send({ ok: true, matched: false });

      const cached = await kvGet<any>(`mayar_order_${orderId}`, null);
      let targetUserId = cached?.currentUserId || '';
      let planId = cached?.planId || 'nectar_boost';
      let itemDesc = cached?.itemName || '';
      let expectedAmount = Number(cached?.grossAmount || 0);
      try {
        const txRows = await dbQuery<any>(
          'SELECT user_id, plan_id, description, amount FROM anticeil_billing_transactions WHERE id = $1 LIMIT 1',
          [orderId]
        );
        if (txRows[0]) {
          if (txRows[0].user_id) targetUserId = txRows[0].user_id;
          if (txRows[0].plan_id) planId = txRows[0].plan_id;
          if (txRows[0].description) itemDesc = txRows[0].description;
          if (txRows[0].amount) expectedAmount = Number(txRows[0].amount);
        }
      } catch {}
      if (!targetUserId || targetUserId === 'me') {
        return reply.status(400).send({ ok: false, message: 'Order owner not found' });
      }
      const paidAmount = Number(data?.amount || data?.nominal || 0);
      if (expectedAmount > 0 && paidAmount > 0 && Math.round(paidAmount) < Math.round(expectedAmount)) {
        return reply.status(400).send({ ok: false, message: 'Payment amount mismatch' });
      }

      await fulfillBillingOrder({
        orderId,
        planId,
        targetUserId,
        itemDesc,
        paymentType: 'mayar',
        gateway: 'mayar',
        cycle: cached?.cycle,
        isGift: cached?.isGiftOrder || orderId.includes('-GFT-'),
        isShop: cached?.isShopOrder || orderId.includes('-SHP-'),
        itemId: cached?.itemId,
        isBoost: cached?.isBoostOrder || orderId.includes('-BST-'),
        count: cached?.count || 1,
      });

      return reply.send({ ok: true, matched: true, orderId });
    });

    // ── Midtrans Token / Verify / Webhooks ──────────────────────────────────
    app.post(`${prefix}/midtrans-token`, async (req, reply) => {
      let meta: Awaited<ReturnType<typeof resolveOrderPricingAndMeta>>;
      try {
        meta = await resolveOrderPricingAndMeta(req);
      } catch (err: any) {
        const msg = String(err?.message || 'ITEM_INVALID');
        const statusCode = msg.includes('AUTHENTICATION_REQUIRED')
          ? 401
          : msg.includes('FAMILY_SPENDING_CAP_EXCEEDED')
          ? 403
          : 400;
        return reply.status(statusCode).send({
          error: msg.includes('FAMILY_SPENDING_CAP_EXCEEDED') ? 'FAMILY_SPENDING_CAP_EXCEEDED' : msg,
          message: msg.replace(/^(FAMILY_SPENDING_CAP_EXCEEDED|AUTHENTICATION_REQUIRED):\s*/, '') || 'Item tidak valid untuk checkout.',
        });
      }

      const { serverKey, clientKey, isProduction } = getMidtransConfig();
      if (!serverKey) {
        return reply.status(503).send({
          configured: false,
          error: 'MIDTRANS_NOT_CONFIGURED',
          message: 'Payment gateway belum dikonfigurasi di server.',
        });
      }
      const auth = Buffer.from(`${serverKey}:`).toString('base64');
      const endpoint = isProduction
        ? 'https://app.midtrans.com/snap/v1/transactions'
        : 'https://app.sandbox.midtrans.com/snap/v1/transactions';

      try {
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            Authorization: `Basic ${auth}`,
          },
          body: JSON.stringify({
            transaction_details: { order_id: meta.orderId, gross_amount: meta.grossAmount },
            customer_details: { first_name: meta.userName, email: meta.userEmail },
            item_details: [{ id: meta.planId, price: meta.grossAmount, quantity: 1, name: meta.itemName }],
          }),
        });
        const data = (await res.json()) as any;
        if (!res.ok || !data?.token) {
          return reply.status(502).send({ error: data?.error_messages?.[0] || 'Gagal membuat token pembayaran Midtrans' });
        }

        await recordBillingTransaction({
          id: meta.orderId,
          userId: meta.currentUserId,
          planId: meta.planId,
          description: meta.itemName,
          amount: meta.grossAmount,
          currency: 'IDR',
          status: 'pending',
          snapToken: data.token,
          paymentType: 'midtrans',
          gateway: 'midtrans',
          paymentUrl: data.redirect_url || null,
        });

        await kvSet(`midtrans_order_${meta.orderId}`, meta);
        return reply.send({
          snapToken: data.token,
          redirectUrl: data.redirect_url,
          orderId: meta.orderId,
          clientKey,
        });
      } catch (err: any) {
        return reply.status(500).send({ error: err?.message || 'Gagal menghubungi Midtrans' });
      }
    });

    app.post(`${prefix}/midtrans-verify`, async (req, reply) => {
      const userId = requireAuthUserId(req, reply);
      if (!userId) return;
      const { orderId } = ((req as any).body || {}) as Record<string, any>;
      if (!orderId) {
        return reply.status(400).send({ success: false, message: 'orderId diperlukan' });
      }
      const midtrans = await checkMidtransOrderStatus(orderId);
      if (!midtrans.configured) {
        return reply.status(503).send({ success: false, message: 'Midtrans payment gateway belum dikonfigurasi.' });
      }

      const cached = await kvGet<any>(`midtrans_order_${orderId}`, null);
      let targetUserId = cached?.currentUserId || userId;
      let dbPlanId = cached?.planId || '';
      let itemDesc = cached?.itemName || '';

      try {
        const txRows = await dbQuery<any>(
          'SELECT user_id, plan_id, description FROM anticeil_billing_transactions WHERE id = $1 LIMIT 1',
          [orderId]
        );
        if (txRows[0]) {
          if (txRows[0].user_id) targetUserId = txRows[0].user_id;
          if (txRows[0].plan_id) dbPlanId = txRows[0].plan_id;
          if (txRows[0].description) itemDesc = txRows[0].description;
        }
      } catch {}
      if (targetUserId !== userId) {
        return reply.status(403).send({ success: false, message: 'Anda tidak memiliki akses ke pesanan ini.' });
      }

      const flags = inferOrderFlags(orderId, dbPlanId);

      if (midtrans.isPaid) {
        const result = await fulfillBillingOrder({
          orderId,
          planId: flags.planId,
          targetUserId,
          itemDesc,
          paymentType: midtrans.paymentType,
          gateway: 'midtrans',
          cycle: cached?.cycle,
          isGift: cached?.isGiftOrder ?? flags.isGift,
          isShop: cached?.isShopOrder ?? flags.isShop,
          itemId: cached?.itemId,
          isBoost: cached?.isBoostOrder ?? flags.isBoost,
          count: cached?.count ?? flags.count,
        });
        return reply.send(result);
      }

      if (midtrans.isFailed) {
        await updateBillingTransactionStatus({
          orderId,
          targetUserId,
          status: 'failed',
          paymentType: midtrans.paymentType,
          gateway: 'midtrans',
        });
      }

      return reply.send({
        success: false,
        status: midtrans.txStatus || 'unknown',
        message: midtrans.statusMessage || 'Pembayaran belum diselesaikan',
      });
    });

    const midtransWebhookHandler = async (req: any, reply: any) => {
      const body = (req.body || {}) as Record<string, any>;
      const orderId = body.order_id as string | undefined;
      if (!orderId) return reply.status(400).send({ ok: false, message: 'Missing order_id' });

      const { serverKey } = getMidtransConfig();
      const incomingSig = String(body.signature_key || '').trim().toLowerCase();
      if (!serverKey || !incomingSig) {
        return reply.status(401).send({ ok: false, message: 'Missing Midtrans signature verification key' });
      }
      const expectedHex = crypto
        .createHash('sha512')
        .update(`${orderId}${body.status_code || ''}${body.gross_amount || ''}${serverKey}`)
        .digest('hex')
        .toLowerCase();
      const expBuf = Buffer.from(expectedHex, 'hex');
      const incBuf = Buffer.from(incomingSig, 'hex');
      if (expBuf.length !== 64 || incBuf.length !== 64 || !crypto.timingSafeEqual(expBuf, incBuf)) {
        return reply.status(401).send({ ok: false, message: 'Invalid Midtrans signature' });
      }

      const txStatus = String(body.transaction_status || '').toLowerCase();
      const fraudStatus = String(body.fraud_status || '').toLowerCase();
      const isPaid = txStatus === 'settlement' || (txStatus === 'capture' && fraudStatus === 'accept');
      const isFailed = txStatus === 'expire' || txStatus === 'cancel' || txStatus === 'deny' || txStatus === 'failure';

      const cached = await kvGet<any>(`midtrans_order_${orderId}`, null);
      let targetUserId = cached?.currentUserId || '';
      let dbPlanId = cached?.planId || '';
      let itemDesc = cached?.itemName || '';
      let expectedAmount = Number(cached?.grossAmount || 0);

      try {
        const txRows = await dbQuery<any>(
          'SELECT user_id, plan_id, description, amount FROM anticeil_billing_transactions WHERE id = $1 LIMIT 1',
          [orderId]
        );
        if (txRows[0]) {
          if (txRows[0].user_id) targetUserId = txRows[0].user_id;
          if (txRows[0].plan_id) dbPlanId = txRows[0].plan_id;
          if (txRows[0].description) itemDesc = txRows[0].description;
          if (txRows[0].amount) expectedAmount = Number(txRows[0].amount);
        }
      } catch {}

      if (!targetUserId || targetUserId === 'me') {
        return reply.status(400).send({ ok: false, message: 'Order owner not found' });
      }
      const paidAmount = Number(body.gross_amount || 0);
      if (expectedAmount > 0 && Number.isFinite(paidAmount) && Math.round(paidAmount) < Math.round(expectedAmount)) {
        return reply.status(400).send({ ok: false, message: 'Payment amount mismatch' });
      }

      const flags = inferOrderFlags(orderId, dbPlanId);

      if (isPaid) {
        await fulfillBillingOrder({
          orderId,
          planId: flags.planId,
          targetUserId,
          itemDesc,
          paymentType: body.payment_type || 'midtrans',
          gateway: 'midtrans',
          cycle: cached?.cycle,
          isGift: cached?.isGiftOrder ?? flags.isGift,
          isShop: cached?.isShopOrder ?? flags.isShop,
          itemId: cached?.itemId,
          isBoost: cached?.isBoostOrder ?? flags.isBoost,
          count: cached?.count ?? flags.count,
        });
      } else if (isFailed) {
        await updateBillingTransactionStatus({
          orderId,
          targetUserId,
          status: 'failed',
          paymentType: body.payment_type || 'midtrans',
          gateway: 'midtrans',
        });
      }

      return reply.send({ status: 'ok' });
    };

    app.all(`${prefix}/midtrans-notification`, midtransWebhookHandler);
    app.all(`${prefix}/midtrans-webhook`, midtransWebhookHandler);

    // ── Gifts Inventory & Redemption ────────────────────────────────────────
    app.get(`${prefix}/gifts`, async (req, reply) => {
      await ensureBillingTables();
      const userId = requireAuthUserId(req, reply);
      if (!userId) return;
      try {
        const rows = await dbQuery<any>(
          'SELECT * FROM anticeil_gifts WHERE sender_user_id = $1 OR recipient_user_id = $1 ORDER BY created_at DESC',
          [userId]
        );
        const countRes = await dbQuery<{ count: number }>(
          'SELECT COUNT(*)::int AS count FROM anticeil_gifts WHERE sender_user_id = $1',
          [userId]
        );
        const gifts = rows.map((r) => ({
          id: r.id,
          code: r.code,
          type: r.type,
          title: r.title,
          senderUserId: r.sender_user_id,
          recipientEmail: r.recipient_email,
          recipientUserId: r.recipient_user_id,
          redeemed: Boolean(r.redeemed),
          redeemedAt: r.redeemed_at,
          orderId: r.order_id,
          createdAt: r.created_at,
        }));
        return { gifts, giftingCount: countRes[0]?.count ?? gifts.length };
      } catch {
        const kvGifts = await kvGet<any[]>('billing_gifts', []);
        const filtered = (Array.isArray(kvGifts) ? kvGifts : []).filter(
          (g) => g && (g.senderUserId === userId || g.recipientUserId === userId || !g.senderUserId)
        );
        return { gifts: filtered, giftingCount: filtered.length };
      }
    });

    app.post(`${prefix}/gifts/redeem`, async (req, reply) => {
      await ensureBillingTables();
      const userId = requireAuthUserId(req, reply);
      if (!userId) return;
      const { code } = ((req as any).body || {}) as { code?: string };
      if (!code || !code.trim()) {
        return reply.status(400).send({ success: false, message: 'Kode hadiah tidak boleh kosong' });
      }
      const cleanCode = code.trim().toUpperCase();

      const redeemedAt = new Date().toISOString();
      let giftRow: any = null;
      let dbHandled = false;
      try {
        const claimedRows = await dbQuery<any>(
          `UPDATE anticeil_gifts
           SET redeemed = TRUE, redeemed_at = NOW(), recipient_user_id = $2, updated_at = NOW()
           WHERE UPPER(code) = $1 AND redeemed = FALSE
           RETURNING *`,
          [cleanCode, userId]
        );
        dbHandled = true;
        giftRow = claimedRows[0] || null;
        if (!giftRow) {
          const checkRows = await dbQuery<any>('SELECT redeemed FROM anticeil_gifts WHERE UPPER(code) = $1 LIMIT 1', [
            cleanCode,
          ]);
          if (checkRows[0]) {
            return reply.status(400).send({ success: false, message: 'Kode hadiah ini sudah pernah diklaim sebelumnya' });
          }
          return reply.status(404).send({ success: false, message: 'Kode hadiah tidak ditemukan atau tidak valid' });
        }
      } catch {
        dbHandled = false;
      }

      if (!dbHandled) {
        const kvGifts = await kvGet<any[]>('billing_gifts', []);
        giftRow = (Array.isArray(kvGifts) ? kvGifts : []).find((g) => String(g?.code || '').toUpperCase() === cleanCode);
        if (!giftRow) {
          return reply.status(404).send({ success: false, message: 'Kode hadiah tidak ditemukan atau tidak valid' });
        }
        if (giftRow.redeemed) {
          return reply.status(400).send({ success: false, message: 'Kode hadiah ini sudah pernah diklaim sebelumnya' });
        }
        await kvSet(
          'billing_gifts',
          (Array.isArray(kvGifts) ? kvGifts : []).map((g) =>
            g.id === giftRow.id ? { ...g, redeemed: true, redeemedAt, recipientUserId: userId } : g
          )
        );
      }

      const currentSub = await loadUserSubscription(userId);
      const giftPayload = {
        id: giftRow.id,
        code: giftRow.code,
        type: giftRow.type,
        title: giftRow.title,
        redeemed: true,
        redeemedAt,
      };

      if (giftRow.type === 'boost_1m') {
        const nextSlots = (currentSub.boostSlots || 0) + 2;
        await persistUserSubscriptionState(userId, {
          planId: currentSub.planId,
          planName: currentSub.planName,
          status: currentSub.status === 'none' ? 'active' : currentSub.status,
          boostSlots: nextSlots,
          billingCycle: currentSub.billingCycle,
          cancelAtPeriodEnd: currentSub.cancelAtPeriodEnd,
          canceledAt: currentSub.canceledAt,
          renewsAt: currentSub.renewsAt || null,
        });
        return reply.send({
          success: true,
          gift: giftPayload,
          message: `Selamat! Hadiah "${giftRow.title}" berhasil diklaim (+2 Colony Boost)!`,
        });
      }

      const planMeta = getSubscriptionPlanMeta(giftRow.type);
      const targetPlanId = planMeta.planId === 'free' ? 'nectar_boost' : planMeta.planId;
      const targetMeta = SUBSCRIPTION_PLANS[targetPlanId];
      const durationDays = giftRow.type === 'nectar_1y' ? 365 : 30;

      // If user already has an active paid subscription, store gift as Subscription Credit instead of overwriting
      if (currentSub.status === 'active' && currentSub.planId !== 'free') {
        const credit: SubscriptionCreditRow = {
          id: `cred_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          planId: targetPlanId,
          planName: targetMeta.planName,
          durationDays,
          remainingDays: durationDays,
          source: 'gift',
          sourceCode: giftRow.code,
          status: 'available',
          createdAt: new Date().toISOString(),
        };
        await saveUserCredit(userId, credit);
        return reply.send({
          success: true,
          credited: true,
          credit,
          gift: giftPayload,
          message: `Karena langganan aktif masih berjalan, hadiah "${giftRow.title}" ditambahkan ke Subscription Credit Anda!`,
        });
      }

      const renewDate = new Date();
      renewDate.setDate(renewDate.getDate() + durationDays);
      await persistUserSubscriptionState(userId, {
        planId: targetPlanId,
        planName: targetMeta.planName,
        status: 'active',
        boostSlots: Math.max(currentSub.boostSlots || 0, targetMeta.boostSlots),
        billingCycle: durationDays >= 360 ? 'year' : 'month',
        cancelAtPeriodEnd: false,
        canceledAt: null,
        renewsAt: renewDate.toISOString(),
      });
      await creditSubscriptionDewBonus(userId, targetPlanId, giftRow.id);

      return reply.send({
        success: true,
        gift: giftPayload,
        message: `Selamat! Hadiah "${giftRow.title}" berhasil diklaim dan paket Anda aktif!`,
      });
    });
  }
};
