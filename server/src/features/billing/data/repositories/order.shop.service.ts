import { kvGet, kvSet } from '../../../../core/infrastructure/db';

export interface BuiltinShopMeta {
  id: string;
  name: string;
  category: string;
  allowDew: boolean;
  paidOnly?: boolean;
  priceIdr: number;
  priceDew: number;
  animatedUrl?: string;
  gifUrl?: string;
  webpUrl?: string;
  staticFrameSrc?: string;
  staticImageUrl?: string;
  previewIcon?: string;
}

const COSMETIC_ASSET_VERSION = '20261207_r2';

function blenderMedia(id: string) {
  const q = `?v=${COSMETIC_ASSET_VERSION}`;
  return {
    animatedUrl: `/shop/blender/${id}.apng${q}`,
    gifUrl: `/shop/blender/${id}.apng${q}`,
    webpUrl: `/shop/blender/${id}.webp${q}`,
    staticFrameSrc: `/shop/blender/${id}.png${q}`,
    staticImageUrl: `/shop/blender/${id}.png${q}`,
    previewIcon: `/shop/blender/${id}.png${q}`,
  };
}

export const BUILTIN_SHOP_CATALOG: Record<string, BuiltinShopMeta> = {
  // Paid-Dew Collector items (Nectar Exclusive — requires Permanent Dew, play-once + calm resting state)
  sleepy_kitty: { id: 'sleepy_kitty', name: 'Sleepy Kitty', category: 'avatar_decoration', allowDew: true, paidOnly: true, priceIdr: 0, priceDew: 200, ...blenderMedia('sleepy_kitty') },
  stellar_monocle: { id: 'stellar_monocle', name: 'Astral Loupe', category: 'avatar_decoration', allowDew: true, paidOnly: true, priceIdr: 0, priceDew: 260, ...blenderMedia('stellar_monocle') },

  // Dew-exclusive Avatar Decorations
  froggy_lily: { id: 'froggy_lily', name: 'Pond Sprout', category: 'avatar_decoration', allowDew: true, priceIdr: 0, priceDew: 180, ...blenderMedia('froggy_lily') },
  cherry_breeze: { id: 'cherry_breeze', name: 'Sakura Twigs', category: 'avatar_decoration', allowDew: true, priceIdr: 0, priceDew: 180, ...blenderMedia('cherry_breeze') },

  // Dew-exclusive Nameplates
  midnight_cat_walk: { id: 'midnight_cat_walk', name: 'Midnight Alleys', category: 'nameplate', allowDew: true, priceIdr: 0, priceDew: 160, ...blenderMedia('midnight_cat_walk') },
  koi_serenity: { id: 'koi_serenity', name: 'Zen Koi Pond', category: 'nameplate', allowDew: true, priceIdr: 0, priceDew: 160, ...blenderMedia('koi_serenity') },
  cyber_hud_strip: { id: 'cyber_hud_strip', name: 'Telemetry Rail', category: 'nameplate', allowDew: true, priceIdr: 0, priceDew: 160, ...blenderMedia('cyber_hud_strip') },

  // Dew-exclusive Profile Frames
  cozy_cat_frame: { id: 'cozy_cat_frame', name: 'Whisker Bezel', category: 'profile_frame', allowDew: true, priceIdr: 0, priceDew: 140, ...blenderMedia('cozy_cat_frame') },
  gilded_botanical_frame: { id: 'gilded_botanical_frame', name: 'Botanical Filigree', category: 'profile_frame', allowDew: true, priceIdr: 0, priceDew: 140, ...blenderMedia('gilded_botanical_frame') },

  // Dew-exclusive Profile Effects
  starlight_curtain: { id: 'starlight_curtain', name: 'Prism Veil', category: 'profile_effect', allowDew: true, priceIdr: 0, priceDew: 140, ...blenderMedia('starlight_curtain') },
  golden_petals_fx: { id: 'golden_petals_fx', name: 'Autumn Drift', category: 'profile_effect', allowDew: true, priceIdr: 0, priceDew: 140, ...blenderMedia('golden_petals_fx') },
};

export function isDewOnlyShopItem(item: any): boolean {
  if (!item) return false;
  return item.allowDew !== false && Number(item.priceDew ?? item.priceOrbs ?? 0) > 0;
}

export async function resolveShopItemById(itemId?: string | null): Promise<any | null> {
  if (!itemId) return null;
  const cleanId = String(itemId).trim();
  const storedItems = await kvGet<any[]>('community_shop_items', []);
  const foundStored = (Array.isArray(storedItems) ? storedItems : []).find((i) => i?.id === cleanId);
  if (foundStored) return foundStored;
  return BUILTIN_SHOP_CATALOG[cleanId] || null;
}

export async function creditShopItemPurchase(opts: {
  targetUserId: string;
  itemId?: string | null;
  orderId: string;
  gateway?: string;
}): Promise<{ item: any | null; alreadyOwned?: boolean }> {
  const { targetUserId, itemId, orderId, gateway } = opts;
  if (!targetUserId || !itemId || targetUserId === 'me' || targetUserId === 'default-user' || targetUserId === 'anonymous') {
    return { item: null };
  }

  const targetItem = await resolveShopItemById(itemId);
  if (!targetItem) return { item: null };

  const idempKey = `shop_credited_${orderId}`;
  const existingCredit = await kvGet<{ item?: any } | null>(idempKey, null);
  const invKey = `community_shop_inventory_${targetUserId}`;
  const rawInv = await kvGet<any[]>(invKey, []);
  const inventory = Array.isArray(rawInv) ? rawInv : [];
  const existingOwned = inventory.find((i) => i?.id === targetItem.id);
  if (existingOwned) {
    return { item: existingOwned, alreadyOwned: true };
  }
  if (existingCredit?.item) {
    const updated = [...inventory, existingCredit.item];
    await kvSet(invKey, updated);
    return { item: existingCredit.item };
  }

  const purchasedRecord = {
    ...targetItem,
    purchasedAt: new Date().toISOString(),
    transactionId: orderId,
    paymentGateway: gateway || 'midtrans',
  };
  await kvSet(invKey, [...inventory, purchasedRecord]);
  await kvSet(idempKey, { item: purchasedRecord, creditedAt: purchasedRecord.purchasedAt });
  return { item: purchasedRecord };
}
