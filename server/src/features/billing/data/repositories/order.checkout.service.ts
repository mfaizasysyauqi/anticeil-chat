import type { FastifyRequest } from 'fastify';
import { getDbUserProfile, getReqUserId } from '../../../../core/infrastructure/db';
import { checkFamilySpendingCap } from '../../../family/data/repositories/family.service';
import { isDewOnlyShopItem, resolveShopItemById } from './order.shop.service';
import { SUBSCRIPTION_PLANS, getSubscriptionPlanMeta } from './order.plans.service';

export function resolveBillingUserId(req: FastifyRequest): string {
  const resolved = getReqUserId(req);
  if (resolved && resolved !== 'default-user' && resolved !== 'me') return resolved;
  return '';
}

export async function resolveOrderPricingAndMeta(req: FastifyRequest) {
  const currentUserId = resolveBillingUserId(req);
  if (!currentUserId) {
    throw new Error('AUTHENTICATION_REQUIRED: Silakan login terlebih dahulu.');
  }
  const body = ((req as any).body || {}) as Record<string, any>;

  const { plan, cycle, isGift, giftType, type, count, isShop, itemId, itemName, colonyId } = body;
  const billingCycle: 'month' | 'year' = cycle === 'year' ? 'year' : 'month';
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
    const parsedCount = Number(count ?? 1);
    if (!Number.isInteger(parsedCount) || parsedCount < 1 || parsedCount > 100) {
      throw new Error('INVALID_BOOST_COUNT: Jumlah Colony Boost harus bilangan bulat antara 1 dan 100.');
    }
    const boostCount = parsedCount;
    const unitPrice = boostCount >= 5 ? 30000 : boostCount >= 3 ? 33000 : 35000;
    planId = 'colony_boost';
    grossAmount = unitPrice * boostCount;
    finalItemName = `Anticeil: ${boostCount}x Colony Boost Slot`;
  } else if (isShopOrder) {
    const resolvedItem = await resolveShopItemById(itemId);
    if (!resolvedItem) {
      throw new Error('SHOP_ITEM_NOT_FOUND: Item Shop tidak ditemukan di database.');
    }
    if (isDewOnlyShopItem(resolvedItem)) {
      throw new Error('DEW_ONLY_ITEM: Item Toko Dew eksklusif hanya dapat dibeli menggunakan saldo Dew.');
    }
    const authoritativePriceIdr = Math.round(Number(resolvedItem.priceIdr || 0));
    if (!authoritativePriceIdr || authoritativePriceIdr <= 0) {
      throw new Error('INVALID_SHOP_PRICE: Harga IDR item tidak valid.');
    }
    planId = `shop_${resolvedItem.id}`;
    grossAmount = authoritativePriceIdr;
    finalItemName = resolvedItem.name || itemName || `Item Shop #${resolvedItem.id}`;
  } else {
    const planMeta = getSubscriptionPlanMeta(String(plan || 'nectar_boost'));
    planId = planMeta.planId === 'free' ? 'nectar_boost' : planMeta.planId;
    const resolvedMeta = SUBSCRIPTION_PLANS[planId as keyof typeof SUBSCRIPTION_PLANS];
    grossAmount = billingCycle === 'year' ? resolvedMeta.yearlyPriceIdr : resolvedMeta.monthlyPriceIdr;
    finalItemName =
      planId === 'royal_enterprise'
        ? `Anticeil Royal Enterprise ${billingCycle === 'year' ? 'Yearly' : 'Monthly'} Subscription`
        : planId === 'nectar_basic'
        ? `Anticeil Pollen ${billingCycle === 'year' ? 'Yearly' : 'Monthly'} Subscription`
        : `Anticeil Nectar VIP ${billingCycle === 'year' ? 'Yearly' : 'Monthly'} Subscription`;
  }

  const orderId = isGiftOrder
    ? `AC-GFT-${planId === 'royal_enterprise' ? 'ROY' : planId === 'nectar_basic' ? 'POL' : planId === 'boost_1m' ? 'BST' : planId === 'nectar_1y' ? 'YEA' : 'NEC'}-${Date.now()}`
    : isBoostOrder
    ? `AC-BST-${count || 1}-${Date.now()}`
    : isShopOrder
    ? `AC-SHP-${Date.now()}`
    : `AC-SUB-${planId === 'royal_enterprise' ? 'ROY' : planId === 'nectar_basic' ? 'POL' : 'NEC'}-${Date.now()}`;

  const isSubscriptionOrder = !isShopOrder && !isGiftOrder && !isBoostOrder;
  const capCheck = await checkFamilySpendingCap(currentUserId, grossAmount, {
    isSubscription: isSubscriptionOrder,
  });
  if (!capCheck.allowed) {
    throw new Error(`FAMILY_SPENDING_CAP_EXCEEDED: ${capCheck.message}`);
  }

  const profile = await getDbUserProfile(currentUserId);
  return {
    currentUserId,
    userName: profile?.name || 'Anticeil User',
    userEmail: profile?.email || 'anticeil.user@gmail.com',
    orderId,
    planId,
    cycle: billingCycle,
    grossAmount,
    itemName: finalItemName,
    isGiftOrder,
    isBoostOrder,
    isShopOrder,
    itemId,
    count: Number.isInteger(Number(count)) && Number(count) >= 1 && Number(count) <= 100 ? Number(count) : 1,
    colonyId,
  };
}
