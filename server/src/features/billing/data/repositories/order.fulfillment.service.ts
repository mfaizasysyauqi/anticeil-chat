import { dbQuery, kvGet, kvSet } from '../../../../core/infrastructure/db';
import { syncMediaPauseStates } from '../../../media/data/repositories/retention.service';
import { notifyGuardiansOfTeenPurchase } from '../../../family/data/repositories/family.service';
import { ensureBillingTables } from './order.tables.service';
import { updateBillingTransactionStatus } from './order.transaction.service';
import { creditShopItemPurchase } from './order.shop.service';
import { SUBSCRIPTION_PLANS, getSubscriptionPlanMeta } from './order.plans.service';
import { creditSubscriptionDewBonus } from './order.dew.service';

export async function fulfillBillingOrder(opts: {
  orderId: string;
  planId: string;
  targetUserId: string;
  itemDesc: string;
  paymentType?: string;
  gateway?: string;
  cycle?: 'month' | 'year';
  isGift?: boolean;
  isShop?: boolean;
  itemId?: string;
  isBoost?: boolean;
  count?: number;
}) {
  await ensureBillingTables();
  await updateBillingTransactionStatus({
    orderId: opts.orderId,
    targetUserId: opts.targetUserId,
    status: 'settlement',
    paymentType: opts.paymentType,
    gateway: opts.gateway,
  });

  if (opts.isGift) {
    try {
      const existingGifts = await dbQuery<any>(
        'SELECT * FROM anticeil_gifts WHERE order_id = $1 LIMIT 1',
        [opts.orderId]
      );
      if (existingGifts[0]) {
        return {
          success: true,
          status: 'settlement',
          isGift: true,
          code: existingGifts[0].code,
          gift: existingGifts[0],
          message: 'Hadiah berhasil diverifikasi!',
        };
      }
    } catch {
      const kvGifts = await kvGet<any[]>('billing_gifts', []);
      const existingKv = (Array.isArray(kvGifts) ? kvGifts : []).find((g) => g?.orderId === opts.orderId);
      if (existingKv) {
        return {
          success: true,
          status: 'settlement',
          isGift: true,
          code: existingKv.code,
          gift: existingKv,
          message: 'Hadiah berhasil diverifikasi!',
        };
      }
    }

    const prefix =
      opts.planId === 'royal_enterprise'
        ? 'ROYAL'
        : opts.planId === 'nectar_basic'
        ? 'POLLEN'
        : opts.planId === 'boost_1m'
        ? 'BOOST'
        : 'NECTAR';
    const rand1 = Math.random().toString(36).substring(2, 6).toUpperCase();
    const rand2 = Math.random().toString(36).substring(2, 6).toUpperCase();
    const code = `${prefix}-${rand1}-${rand2}`;
    const giftId = `gift-${Date.now()}-${rand1}`;
    const giftTitle =
      opts.itemDesc ||
      (opts.planId === 'royal_enterprise'
        ? 'Hadiah Royal Enterprise (1 Bulan)'
        : opts.planId === 'nectar_basic'
        ? 'Hadiah Pollen (1 Bulan)'
        : opts.planId === 'boost_1m'
        ? 'Hadiah 2x Colony Boost'
        : opts.planId === 'nectar_1y'
        ? 'Hadiah Nectar VIP (1 Tahun)'
        : 'Hadiah Nectar VIP (1 Bulan)');
    const createdAt = new Date().toISOString();
    const giftRecord = {
      id: giftId,
      senderUserId: opts.targetUserId,
      code,
      type: opts.planId,
      title: giftTitle,
      orderId: opts.orderId,
      redeemed: false,
      createdAt,
    };

    try {
      await dbQuery(
        `INSERT INTO anticeil_gifts (id, sender_user_id, code, type, title, order_id, redeemed, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, FALSE, NOW(), NOW())`,
        [giftId, opts.targetUserId, code, opts.planId, giftTitle, opts.orderId]
      );
    } catch {
      const kvGifts = await kvGet<any[]>('billing_gifts', []);
      await kvSet('billing_gifts', [
        giftRecord,
        ...(Array.isArray(kvGifts) ? kvGifts.filter((g) => g?.id !== giftId) : []),
      ]);
    }

    void notifyGuardiansOfTeenPurchase(
      undefined,
      opts.targetUserId,
      giftTitle,
      `Hadiah (${opts.planId})`,
    );

    return {
      success: true,
      status: 'settlement',
      isGift: true,
      code,
      gift: giftRecord,
      message: 'Hadiah berhasil dibeli! Kode voucher telah siap dibagikan.',
    };
  }

  if (opts.isShop) {
    const resolvedItemId =
      opts.itemId ||
      (typeof opts.planId === 'string' && opts.planId.startsWith('shop_')
        ? opts.planId.slice('shop_'.length)
        : undefined);
    const shopGrant = await creditShopItemPurchase({
      targetUserId: opts.targetUserId,
      itemId: resolvedItemId,
      orderId: opts.orderId,
      gateway: opts.gateway,
    });
    void notifyGuardiansOfTeenPurchase(
      undefined,
      opts.targetUserId,
      shopGrant.item?.name || opts.itemDesc || 'Item Shop',
      shopGrant.item?.priceIdr ? `Rp ${Number(shopGrant.item.priceIdr).toLocaleString('id-ID')}` : 'Toko Anticeil',
    );
    return {
      success: true,
      status: 'settlement',
      isShop: true,
      itemId: resolvedItemId,
      item: shopGrant.item || undefined,
      message: shopGrant.item
        ? `Pembelian ${shopGrant.item.name} berhasil diverifikasi!`
        : 'Item berhasil dibeli!',
    };
  }

  if (opts.isBoost || opts.planId === 'colony_boost') {
    const qty = Math.max(1, Number(opts.count) || 1);
    const boostIdempKey = `boost_credited_${opts.orderId}`;
    const alreadyCredited = await kvGet<{ boostSlots?: number } | null>(boostIdempKey, null);
    let boostSlots = alreadyCredited?.boostSlots;

    if (!alreadyCredited) {
      const subKey = `user_subscription_${opts.targetUserId}`;
      const existingSub = await kvGet<any>(subKey, {
        ...SUBSCRIPTION_PLANS.free,
        status: 'none',
      });
      boostSlots = Number(existingSub?.boostSlots || 0) + qty;
      try {
        const rows = await dbQuery<{ boost_slots: number }>(
          `INSERT INTO anticeil_user_subscriptions (user_id, plan_id, plan_name, status, boost_slots, updated_at)
           VALUES ($1, 'free', 'Anticeil Free Tier', 'none', $2, NOW())
           ON CONFLICT (user_id) DO UPDATE SET
             boost_slots = COALESCE(anticeil_user_subscriptions.boost_slots, 0) + $2,
             updated_at = NOW()
           RETURNING boost_slots`,
          [opts.targetUserId, qty]
        );
        if (rows[0] && typeof rows[0].boost_slots === 'number') {
          boostSlots = Number(rows[0].boost_slots);
        }
      } catch {}
      await kvSet(subKey, { ...existingSub, boostSlots });
      await kvSet(boostIdempKey, { boostSlots, qty, creditedAt: new Date().toISOString() });
    }

    return {
      success: true,
      status: 'settlement',
      boostSlots,
      message: `Berhasil menambahkan ${qty} Colony Boost!`,
    };
  }

  const planMeta = getSubscriptionPlanMeta(opts.planId);
  const resolvedPlanId = planMeta.planId === 'free' ? 'nectar_boost' : planMeta.planId;
  const resolvedMeta = SUBSCRIPTION_PLANS[resolvedPlanId];
  const cycle: 'month' | 'year' =
    opts.cycle === 'year' || opts.planId === 'nectar_1y' || String(opts.itemDesc || '').toLowerCase().includes('yearly')
      ? 'year'
      : 'month';

  const renewDate = new Date();
  if (cycle === 'year') {
    renewDate.setFullYear(renewDate.getFullYear() + 1);
  } else {
    renewDate.setMonth(renewDate.getMonth() + 1);
  }

  const renewIso = renewDate.toISOString();
  let boostSlots = resolvedMeta.boostSlots;

  try {
    const existingRows = await dbQuery<{ boost_slots: number; plan_id: string }>(
      'SELECT boost_slots, plan_id FROM anticeil_user_subscriptions WHERE user_id = $1 LIMIT 1',
      [opts.targetUserId]
    );
    const prevSlots = Number(existingRows[0]?.boost_slots || 0);
    boostSlots = Math.max(prevSlots, resolvedMeta.boostSlots);
    await dbQuery(
      `INSERT INTO anticeil_user_subscriptions (user_id, plan_id, plan_name, status, boost_slots, billing_cycle, cancel_at_period_end, canceled_at, renews_at, updated_at)
       VALUES ($1, $2, $3, 'active', $4, $5, FALSE, NULL, $6, NOW())
       ON CONFLICT (user_id) DO UPDATE SET
         plan_id = $2,
         plan_name = $3,
         status = 'active',
         boost_slots = $4,
         billing_cycle = $5,
         cancel_at_period_end = FALSE,
         canceled_at = NULL,
         renews_at = $6,
         updated_at = NOW()`,
      [opts.targetUserId, resolvedPlanId, resolvedMeta.planName, boostSlots, cycle, renewIso]
    );
    await syncMediaPauseStates({ userId: opts.targetUserId });
  } catch {
    await kvSet(`user_subscription_${opts.targetUserId}`, {
      planId: resolvedPlanId,
      planName: resolvedMeta.planName,
      status: 'active',
      billingCycle: cycle,
      cancelAtPeriodEnd: false,
      boostSlots,
      renewsAt: renewIso,
      perks: resolvedMeta.perks,
    });
  }

  const dewCredit = await creditSubscriptionDewBonus(opts.targetUserId, resolvedPlanId, opts.orderId);

  return {
    success: true,
    status: 'settlement',
    plan: resolvedPlanId,
    planName: resolvedMeta.planName,
    boostSlots,
    renewsAt: renewIso,
    dewGranted: dewCredit.dewGranted,
    newBalance: dewCredit.newBalance,
    message:
      dewCredit.dewGranted > 0
        ? `Langganan berhasil diaktifkan (+${dewCredit.dewGranted} Bonus Dew)!`
        : 'Langganan berhasil diaktifkan!',
  };
}
