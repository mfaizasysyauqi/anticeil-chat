import type { FastifyInstance } from 'fastify';
import { dbQuery, kvGet, kvSet, requireAuthUserId } from '../../../../core/infrastructure/db';
import {
  SUBSCRIPTION_PLANS,
  creditSubscriptionDewBonus,
  ensureBillingTables,
  getSubscriptionPlanMeta,
} from '../../data/repositories/order.service';
import { loadUserSubscription, persistUserSubscriptionState, saveUserCredit } from '../../data/repositories/billing.state.service';
import type { SubscriptionCreditRow } from '../../domain/entities/billing.types';

export function registerGiftRoutes(app: FastifyInstance, prefix: string): void {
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
    const giftDewCredit = await creditSubscriptionDewBonus(userId, targetPlanId, giftRow.id);

    return reply.send({
      success: true,
      gift: giftPayload,
      dewGranted: giftDewCredit.dewGranted,
      newBalance: giftDewCredit.newBalance,
      message: `Selamat! Hadiah "${giftRow.title}" berhasil diklaim dan paket Anda aktif!`,
    });
  });
}
