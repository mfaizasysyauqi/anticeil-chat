import type { FastifyRequest } from 'fastify';
import { dbQuery, getDbUserProfile, getReqUserId } from '../../infrastructure/db';

export async function resolveOrderPricingAndMeta(req: FastifyRequest) {
  const resolved = getReqUserId(req);
  const body = ((req as any).body || {}) as Record<string, any>;
  const currentUserId =
    resolved && resolved !== 'default-user'
      ? resolved
      : ((req as any).principal?.id || body.userId || 'me');

  const { plan, isGift, giftType, type, count, isShop, itemId, itemName, price, amount, colonyId } = body;
  const isGiftOrder = isGift === true || Boolean(giftType) || (typeof plan === 'string' && plan.startsWith('gift_'));
  const isBoostOrder = body.isBoost === true || type === 'colony_boost' || plan === 'colony_boost';
  const isShopOrder = Boolean(isShop || itemId);

  let planId = 'nectar_boost';
  let grossAmount = 85000;
  let finalItemName = 'Anticeil Nectar VIP Monthly Subscription';

  if (isGiftOrder) {
    const giftKey = String(giftType || plan || '').toLowerCase();
    if (giftKey === 'royal' || giftKey === 'royal_enterprise' || giftKey === 'gift_royal') {
      planId = 'royal_enterprise';
      grossAmount = 499000;
      finalItemName = 'Hadiah Anticeil: Royal Enterprise (1 Bulan)';
    } else if (giftKey === 'nectar_basic' || giftKey === 'pollen' || giftKey === 'pollen_1m' || giftKey === 'gift_pollen') {
      planId = 'nectar_basic';
      grossAmount = 29000;
      finalItemName = 'Hadiah Anticeil: Pollen Tier (1 Bulan)';
    } else if (giftKey === 'boost_1m' || giftKey === 'gift_boost') {
      planId = 'boost_1m';
      grossAmount = 65000;
      finalItemName = 'Hadiah Anticeil: 2x Colony Boost (1 Bulan)';
    } else if (giftKey === 'nectar_1y' || giftKey === 'gift_nectar_1y') {
      planId = 'nectar_1y';
      grossAmount = 850000;
      finalItemName = 'Hadiah Anticeil: Nectar VIP (1 Tahun)';
    } else {
      planId = 'nectar_boost';
      grossAmount = 85000;
      finalItemName = 'Hadiah Anticeil: Nectar VIP (1 Bulan)';
    }
  } else if (isBoostOrder) {
    const boostCount = Number(count) || 1;
    const unitPrice = boostCount >= 5 ? 30000 : boostCount >= 3 ? 33000 : 35000;
    planId = 'colony_boost';
    grossAmount = unitPrice * boostCount;
    finalItemName = `Anticeil: ${boostCount}x Colony Boost Slot`;
  } else if (isShopOrder) {
    planId = `shop_${itemId || 'item'}`;
    grossAmount = Number(price || amount) || 65000;
    finalItemName = itemName || `Item Shop #${itemId}`;
  } else {
    const planKey = String(plan || 'nectar_boost').toLowerCase();
    const isRoyal = planKey === 'royal_enterprise' || planKey === 'royal';
    const isPollen = planKey === 'nectar_basic' || planKey === 'pollen';
    planId = isRoyal ? 'royal_enterprise' : isPollen ? 'nectar_basic' : 'nectar_boost';
    grossAmount = isRoyal ? 499000 : isPollen ? 29000 : 85000;
    finalItemName = isRoyal
      ? 'Anticeil Royal Enterprise Monthly Subscription'
      : isPollen
      ? 'Anticeil Pollen Monthly Subscription'
      : 'Anticeil Nectar VIP Monthly Subscription';
  }

  const orderId = isGiftOrder
    ? `AC-GFT-${planId === 'royal_enterprise' ? 'ROY' : planId === 'nectar_basic' ? 'POL' : planId === 'boost_1m' ? 'BST' : planId === 'nectar_1y' ? 'YEA' : 'NEC'}-${Date.now()}`
    : isBoostOrder
    ? `AC-BST-${count || 1}-${Date.now()}`
    : isShopOrder
    ? `AC-SHP-${Date.now()}`
    : `AC-SUB-${planId === 'royal_enterprise' ? 'ROY' : planId === 'nectar_basic' ? 'POL' : 'NEC'}-${Date.now()}`;

  const profile = await getDbUserProfile(currentUserId);
  return {
    currentUserId,
    userName: profile?.name || 'Anticeil User',
    userEmail: profile?.email || 'anticeil.user@gmail.com',
    orderId,
    planId,
    grossAmount,
    itemName: finalItemName,
    isGiftOrder,
    isBoostOrder,
    isShopOrder,
    itemId,
    count: Number(count) || 1,
    colonyId,
  };
}

export async function fulfillBillingOrder(opts: {
  orderId: string;
  planId: string;
  targetUserId: string;
  itemDesc: string;
  paymentType?: string;
  isGift?: boolean;
  isShop?: boolean;
  itemId?: string;
  isBoost?: boolean;
  count?: number;
}) {
  try {
    await dbQuery(
      `UPDATE anticeil_billing_transactions
       SET status = 'settlement', payment_type = $2, updated_at = NOW()
       WHERE id = $1`,
      [opts.orderId, opts.paymentType || 'mayar']
    );
  } catch {}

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
    } catch {}

    const prefix = opts.planId === 'nectar_basic' ? 'POLLEN' : opts.planId === 'boost_1m' ? 'BOOST' : 'NECTAR';
    const rand1 = Math.random().toString(36).substring(2, 6).toUpperCase();
    const rand2 = Math.random().toString(36).substring(2, 6).toUpperCase();
    const code = `${prefix}-${rand1}-${rand2}`;
    const giftId = `gift-${Date.now()}-${rand1}`;
    const giftTitle =
      opts.itemDesc ||
      (opts.planId === 'nectar_basic'
        ? 'Hadiah Pollen (1 Bulan)'
        : opts.planId === 'boost_1m'
        ? 'Hadiah 2x Colony Boost'
        : opts.planId === 'nectar_1y'
        ? 'Hadiah Nectar VIP (1 Tahun)'
        : 'Hadiah Nectar VIP (1 Bulan)');

    try {
      await dbQuery(
        `INSERT INTO anticeil_gifts (id, sender_user_id, code, type, title, order_id, redeemed, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, FALSE, NOW(), NOW())`,
        [giftId, opts.targetUserId, code, opts.planId, giftTitle, opts.orderId]
      );
    } catch {}

    return {
      success: true,
      status: 'settlement',
      isGift: true,
      code,
      gift: {
        id: giftId,
        code,
        type: opts.planId,
        title: giftTitle,
        redeemed: false,
        createdAt: new Date().toISOString(),
      },
      message: 'Hadiah berhasil dibeli! Kode voucher telah siap dibagikan.',
    };
  }

  if (opts.isShop) {
    return { success: true, status: 'settlement', isShop: true, itemId: opts.itemId, message: 'Item berhasil dibeli!' };
  }

  if (opts.isBoost || opts.planId === 'colony_boost') {
    return {
      success: true,
      status: 'settlement',
      message: `Berhasil menambahkan ${opts.count || 1} Colony Boost!`,
    };
  }

  const planName =
    opts.planId === 'royal_enterprise'
      ? 'Royal Enterprise'
      : opts.planId === 'nectar_boost'
      ? 'Nectar Tier'
      : 'Pollen Tier';
  const boostSlots = opts.planId === 'royal_enterprise' ? 10 : opts.planId === 'nectar_boost' ? 2 : 0;
  const renewDate = new Date();
  renewDate.setMonth(renewDate.getMonth() + 1);

  try {
    await dbQuery(
      `INSERT INTO anticeil_user_subscriptions (user_id, plan_id, plan_name, status, boost_slots, renews_at, updated_at)
       VALUES ($1, $2, $3, 'active', $4, $5, NOW())
       ON CONFLICT (user_id) DO UPDATE SET
         plan_id = $2,
         plan_name = $3,
         status = 'active',
         boost_slots = $4,
         renews_at = $5,
         updated_at = NOW()`,
      [opts.targetUserId, opts.planId, planName, boostSlots, renewDate.toISOString()]
    );
  } catch {}

  return { success: true, status: 'settlement', plan: opts.planId, message: 'Langganan berhasil diaktifkan!' };
}
