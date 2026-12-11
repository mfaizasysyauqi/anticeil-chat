import { dbQuery, getDbUserProfile, kvGet, kvSet } from '../../../../core/infrastructure/db';
import { syncMediaPauseStates } from '../../../media/data/repositories/retention.service';
import { ensureBillingTables, getSubscriptionPlanMeta, NECTAR_REWARD_CHOICES, SUBSCRIPTION_PLANS } from './order.service';
import { resolveGatewayName } from './billing.gateway';
import { formatPaymentMethodLabel } from '../../domain/usecases/format-payment-method-label';
import { resolveTxCategory } from '../../domain/usecases/resolve-transaction-category';
import type { PaymentMethodRow, SubscriptionCreditRow } from '../../domain/entities/billing.types';

export async function loadUserCredits(userId: string): Promise<SubscriptionCreditRow[]> {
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

export async function saveUserCredit(userId: string, credit: SubscriptionCreditRow): Promise<void> {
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

export async function loadUserSubscription(userId: string) {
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

export async function persistUserSubscriptionState(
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

export async function loadUserPaymentMethods(userId: string): Promise<PaymentMethodRow[]> {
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

export async function loadUserTransactions(userId: string) {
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
