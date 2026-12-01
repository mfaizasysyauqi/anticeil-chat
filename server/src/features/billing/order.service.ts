import type { FastifyRequest } from 'fastify';
import { dbQuery, getDbUserProfile, getReqUserId, kvGet, kvSet } from '../../infrastructure/db';

export const PLAN_DEW_REWARDS: Record<string, number> = {
  nectar_basic: 150,
  nectar_boost: 500,
  nectar_1y: 1500,
  royal_enterprise: 2500,
};

export interface BuiltinShopMeta {
  id: string;
  name: string;
  category: string;
  allowDew: boolean;
  priceIdr: number;
  priceDew: number;
}

export const BUILTIN_SHOP_CATALOG: Record<string, BuiltinShopMeta> = {
  // Exclusive IDR items (Nectar Exclusive)
  cyber_headset: { id: 'cyber_headset', name: 'Cyber Headset', category: 'avatar_decoration', allowDew: false, priceIdr: 45000, priceDew: 0 },
  cyber_hud: { id: 'cyber_hud', name: 'Cyberpunk HUD _23', category: 'avatar_decoration', allowDew: false, priceIdr: 45000, priceDew: 0 },
  toxic_skull: { id: 'toxic_skull', name: 'Toxic Skull', category: 'avatar_decoration', allowDew: false, priceIdr: 45000, priceDew: 0 },
  sakura: { id: 'sakura', name: 'Sakura Blossom', category: 'avatar_decoration', allowDew: false, priceIdr: 45000, priceDew: 0 },
  flame_aura: { id: 'flame_aura', name: 'Inferno Flames', category: 'avatar_decoration', allowDew: false, priceIdr: 45000, priceDew: 0 },
  angel_wings: { id: 'angel_wings', name: 'Celestial Wings', category: 'avatar_decoration', allowDew: false, priceIdr: 45000, priceDew: 0 },

  // Dew-exclusive Avatar Decorations
  ghost_smoke: { id: 'ghost_smoke', name: 'Ghostly Smoke', category: 'avatar_decoration', allowDew: true, priceIdr: 0, priceDew: 450 },
  electric_ring: { id: 'electric_ring', name: 'Plasma Electric Ring', category: 'avatar_decoration', allowDew: true, priceIdr: 0, priceDew: 450 },
  galaxy_vortex: { id: 'galaxy_vortex', name: 'Galaxy Vortex', category: 'avatar_decoration', allowDew: true, priceIdr: 0, priceDew: 450 },
  rage_veins: { id: 'rage_veins', name: 'Crimson Anger', category: 'avatar_decoration', allowDew: true, priceIdr: 0, priceDew: 450 },
  mystic_fire: { id: 'mystic_fire', name: 'Mystical Cyan Fire', category: 'avatar_decoration', allowDew: true, priceIdr: 0, priceDew: 450 },
  silver_blade: { id: 'silver_blade', name: 'Silver Blade Ring', category: 'avatar_decoration', allowDew: true, priceIdr: 0, priceDew: 450 },

  // Dew-exclusive Nameplates
  manga_eyes: { id: 'manga_eyes', name: 'Manga Gaze', category: 'nameplate', allowDew: true, priceIdr: 0, priceDew: 400 },
  cosmic_blue: { id: 'cosmic_blue', name: 'Cosmic Blue Nebula', category: 'nameplate', allowDew: true, priceIdr: 0, priceDew: 400 },
  purple_singularity: { id: 'purple_singularity', name: 'Void Singularity', category: 'nameplate', allowDew: true, priceIdr: 0, priceDew: 400 },
  shadow_hands: { id: 'shadow_hands', name: 'Phantom Shadows', category: 'nameplate', allowDew: true, priceIdr: 0, priceDew: 400 },
  cyber_grid: { id: 'cyber_grid', name: 'Cyber Matrix Grid', category: 'nameplate', allowDew: true, priceIdr: 0, priceDew: 400 },
  golden_hive: { id: 'golden_hive', name: 'Golden Honeycomb', category: 'nameplate', allowDew: true, priceIdr: 0, priceDew: 400 },
  crimson_neon: { id: 'crimson_neon', name: 'Crimson Voltage', category: 'nameplate', allowDew: true, priceIdr: 0, priceDew: 400 },

  // Dew-exclusive Profile Effects
  teal_sparkles: { id: 'teal_sparkles', name: 'Teal Sparkles', category: 'profile_effect', allowDew: true, priceIdr: 0, priceDew: 350 },
  fireflies: { id: 'fireflies', name: 'Fireflies', category: 'profile_effect', allowDew: true, priceIdr: 0, priceDew: 350 },
  aurora_glow: { id: 'aurora_glow', name: 'Aurora Glow', category: 'profile_effect', allowDew: true, priceIdr: 0, priceDew: 350 },

  // Dew-exclusive Profile Frames
  teal_ring: { id: 'teal_ring', name: 'Teal Ring', category: 'profile_frame', allowDew: true, priceIdr: 0, priceDew: 350 },
  gold_bee: { id: 'gold_bee', name: 'Gold Bee', category: 'profile_frame', allowDew: true, priceIdr: 0, priceDew: 350 },
  cyber_matrix: { id: 'cyber_matrix', name: 'Cyber Matrix', category: 'profile_frame', allowDew: true, priceIdr: 0, priceDew: 350 },
  sakura_blossom: { id: 'sakura_blossom', name: 'Sakura Blossom', category: 'profile_frame', allowDew: true, priceIdr: 0, priceDew: 350 },
  dark_void: { id: 'dark_void', name: 'Dark Void', category: 'profile_frame', allowDew: true, priceIdr: 0, priceDew: 350 },
};

export function isDewOnlyShopItem(item: any): boolean {
  if (!item) return false;
  return item.allowDew !== false && Number(item.priceDew ?? item.priceOrbs ?? 0) > 0;
}

export async function creditSubscriptionDewBonus(
  targetUserId: string,
  planId: string,
  orderId: string
): Promise<{ dewGranted: number; newBalance?: { dew: number; orbs: number; currencyCode: string } }> {
  const bonus = PLAN_DEW_REWARDS[planId] || 0;
  if (!bonus || !targetUserId || targetUserId === 'me' || targetUserId === 'default-user') {
    return { dewGranted: 0 };
  }

  const idempKey = `mayar_dew_credited_${orderId}`;
  const alreadyCredited = await kvGet<{ dewGranted?: number } | null>(idempKey, null);
  const balanceKey = `community_shop_balance_${targetUserId}`;
  const currentStored = await kvGet<any>(balanceKey, { dew: 0, currencyCode: 'IDR' });
  const prevDew =
    typeof currentStored?.dew === 'number'
      ? currentStored.dew
      : typeof currentStored?.orbs === 'number'
      ? currentStored.orbs
      : 0;

  if (alreadyCredited) {
    return {
      dewGranted: alreadyCredited.dewGranted || 0,
      newBalance: {
        dew: prevDew,
        orbs: prevDew,
        currencyCode: currentStored?.currencyCode || 'IDR',
      },
    };
  }

  const nextDew = prevDew + bonus;
  const newBalance = {
    dew: nextDew,
    orbs: nextDew,
    currencyCode: currentStored?.currencyCode || 'IDR',
  };
  await kvSet(balanceKey, newBalance);
  await kvSet(idempKey, { dewGranted: bonus, planId, creditedAt: new Date().toISOString() });
  return { dewGranted: bonus, newBalance };
}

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

  const dewCredit = await creditSubscriptionDewBonus(opts.targetUserId, opts.planId, opts.orderId);

  return {
    success: true,
    status: 'settlement',
    plan: opts.planId,
    dewGranted: dewCredit.dewGranted,
    newBalance: dewCredit.newBalance,
    message:
      dewCredit.dewGranted > 0
        ? `Langganan berhasil diaktifkan (+${dewCredit.dewGranted} Bonus Dew)!`
        : 'Langganan berhasil diaktifkan!',
  };
}
