import { api } from '@/core/network/api';
import { translate as t } from '@/core/i18n/index';
import { AVATAR_DECORATIONS_LIST } from '@/shared/contracts/profile/avatar-decorations';
import { NAMEPLATES_LIST } from '@/shared/contracts/profile/nameplates';
import { BLENDER_COSMETIC_MEDIA, EFFECT_OPTIONS, FRAME_OPTIONS } from '@/shared/contracts/profile/profile-constants';
import type {
  ShopBalance,
  ShopCollection,
  ShopFeaturedResponse,
  ShopItem,
} from '@/shared/contracts/shop/shop';
import { filterShopItems } from '@/shared/contracts/shop/filter-shop-items';
import { createTtlCache } from '@/shared/utils/ttl-cache';

export type {
  ShopBalance,
  ShopCollection,
  ShopFeaturedResponse,
  ShopItem,
} from '@/shared/contracts/shop/shop';
export { isShopGifItem } from '@/shared/contracts/shop/is-shop-gif-item';

function spreadBlenderUrls(id: string) {
  const m = BLENDER_COSMETIC_MEDIA[id];
  if (!m) return {};
  return {
    animatedUrl: m.apng,
    gifUrl: m.apng,
    webpUrl: m.webp,
    staticFrameSrc: m.png,
    staticImageUrl: m.png,
    previewIcon: m.png,
  };
}

export const FALLBACK_SHOP_ITEMS: ShopItem[] = [
  ...AVATAR_DECORATIONS_LIST.map((item, idx) => ({
    id: item.id,
    name: item.name,
    collection: item.isExclusiveToNectar ? 'Nectar Exclusive' : 'Anticeil Originals',
    category: 'avatar_decoration' as const,
    description: item.description || `Dekorasi avatar ${item.name}.`,
    priceIdr: 0,
    priceDew: item.priceDew,
    allowDew: true,
    paidOnly: Boolean(item.paidOnly),
    badge: item.isExclusiveToNectar ? 'Nectar' : undefined,
    featured: item.isExclusiveToNectar || idx === 2,
    ...spreadBlenderUrls(item.id),
  })),
  ...NAMEPLATES_LIST.map((item, idx) => ({
    id: item.id,
    name: item.name,
    collection: 'Anticeil Originals',
    category: 'nameplate' as const,
    description: item.description,
    priceIdr: 0,
    priceDew: 160,
    allowDew: true,
    featured: idx === 0,
    ...spreadBlenderUrls(item.id),
  })),
  ...EFFECT_OPTIONS.filter((e) => e.id !== 'none').map((item, idx) => ({
    id: item.id,
    name: item.label,
    collection: 'Anticeil Originals',
    category: 'profile_effect' as const,
    description:
      item.id === 'starlight_curtain'
        ? 'Komet & kilau bintang tipis menyapu sejenak saat kartu profil dibuka.'
        : item.id === 'jade_fireflies_fx'
          ? 'Kunang-kunang giok & emas melintas pelan sesaat lalu menyisakan pijar sudut tenang.'
          : 'Hembusan daun ginkgo gugur sebentar menyisakan daun tenang di sudut bawah.',
    priceIdr: 0,
    priceDew: 140,
    allowDew: true,
    featured: idx === 0,
    ...spreadBlenderUrls(item.id),
  })),
  ...FRAME_OPTIONS.filter((f) => f.id !== 'none').map((item) => {
    const isNectar = item.id === 'gilded_botanical_frame' || item.id === 'crimson_lantern_frame';
    const isPaid = item.id === 'crimson_lantern_frame';
    return {
      id: item.id,
      name: item.label,
      collection: isNectar ? 'Nectar Exclusive' : 'Anticeil Originals',
      category: 'profile_frame' as const,
      description:
        item.id === 'gilded_botanical_frame'
          ? 'Bingkai daun emas antik dengan kilau sudut lembut sesaat di pojok kartu.'
          : item.id === 'crimson_lantern_frame'
            ? 'Bingkai merah pernis berbalut manik emas dengan pijar lentera hangat sesaat.'
            : 'Bingkai obsidian membulat dengan aksen prisma cyan yang berkilau sesaat di sudut.',
      priceIdr: 0,
      priceDew: isPaid ? 180 : 140,
      allowDew: true,
      paidOnly: isPaid,
      badge: isNectar ? 'Nectar' : undefined,
      featured: item.id !== 'gilded_botanical_frame',
      ...spreadBlenderUrls(item.id),
    };
  }),
];

export const FALLBACK_HERO_COLLECTION: ShopCollection = {
  id: 'anticeil_originals',
  name: 'Anticeil Originals Collection',
  tagline: 'KOLEKSI EKSKLUSIF ANTICEIL',
  subtitle: 'Koleksi dekorasi avatar, nameplate, bingkai, dan efek profil animasi eksklusif Anticeil.',
  bannerUrl: '',
  actionLabel: 'Lihat Koleksi',
  items: [],
};

const SHOP_CATALOG_TTL_MS = 5 * 60_000;
const SHOP_USER_CACHE_TTL_MS = 60_000;

const shopCatalogCache = createTtlCache<ShopItem[]>({
  ttlMs: SHOP_CATALOG_TTL_MS,
  maxEntries: 30,
});
const shopFeaturedCache = createTtlCache<ShopFeaturedResponse>({
  ttlMs: SHOP_CATALOG_TTL_MS,
  maxEntries: 4,
});
const shopUserCache = createTtlCache<ShopItem[]>({
  ttlMs: SHOP_USER_CACHE_TTL_MS,
  maxEntries: 10,
});

const APP_BASE_PATH = import.meta.env.BASE_URL.replace(/\/+$/, '');
const SHOP_MEDIA_FIELDS = [
  'animatedUrl',
  'gifUrl',
  'webpUrl',
  'staticFrameSrc',
  'staticImageUrl',
  'previewIcon',
  'imageUrl',
  'bannerImage',
] as const;

function normalizeShopAssetUrl(url: unknown): unknown {
  if (typeof url !== 'string' || !APP_BASE_PATH || !url.startsWith('/shop/')) return url;
  return `${APP_BASE_PATH}${url}`;
}

function normalizeShopItem<T extends Record<string, any>>(item: T): T {
  if (!item || typeof item !== 'object' || !APP_BASE_PATH) return item;
  const next: Record<string, any> = { ...item };
  for (const field of SHOP_MEDIA_FIELDS) {
    if (field in next) next[field] = normalizeShopAssetUrl(next[field]);
  }
  return next as T;
}

export function resetShopUserCache(): void {
  shopUserCache.clear();
}

export const shopApi = {
  async getItems(category?: string, query?: string): Promise<ShopItem[]> {
    const hasFilter = Boolean((category && category !== 'all') || query?.trim());
    const cacheKey = `items:${category || 'all'}:${query?.trim() || ''}`;
    try {
      return await shopCatalogCache.getOrLoad(cacheKey, async () => {
        const params: Record<string, string> = {};
        if (category && category !== 'all') params.category = category;
        if (query) params.q = query;
        const res = await api.get<any>('/v1/community/shop/items', { params });
        if (Array.isArray(res) && (res.length > 0 || hasFilter)) {
          return res.map(normalizeShopItem);
        }
        throw new Error('empty shop catalog response');
      });
    } catch {}

    return filterShopItems({ items: FALLBACK_SHOP_ITEMS, category, query });
  },

  async getFeatured(): Promise<ShopFeaturedResponse | null> {
    try {
      return await shopFeaturedCache.getOrLoad('featured', async () => {
        const res = await api.get<any>('/v1/community/shop/featured');
        if (
          !res ||
          (!res.heroCollection &&
            !(Array.isArray(res.featuredItems) && res.featuredItems.length > 0))
        ) {
          throw new Error('empty featured response');
        }
        return {
          heroCollection: res.heroCollection
            ? normalizeShopItem(res.heroCollection)
            : FALLBACK_HERO_COLLECTION,
          collections:
            Array.isArray(res.collections) && res.collections.length > 0
              ? res.collections.map(normalizeShopItem)
              : [FALLBACK_HERO_COLLECTION],
          featuredItems:
            Array.isArray(res.featuredItems) && res.featuredItems.length > 0
              ? res.featuredItems.map(normalizeShopItem)
              : FALLBACK_SHOP_ITEMS.filter((i) => i.featured),
        };
      });
    } catch {}
    return {
      heroCollection: FALLBACK_HERO_COLLECTION,
      collections: [FALLBACK_HERO_COLLECTION],
      featuredItems: FALLBACK_SHOP_ITEMS.filter((i) => i.featured),
    };
  },

  async getBalance(): Promise<ShopBalance> {
    try {
      const res = await api.get<any>('/v1/community/shop/balance');
      if (res && (typeof res.dew === 'number' || typeof res.orbs === 'number')) {
        const dew = typeof res.dew === 'number' ? res.dew : res.orbs;
        return {
          dew,
          orbs: dew,
          paidDew: typeof res.paidDew === 'number' ? res.paidDew : undefined,
          seasonalDew: typeof res.seasonalDew === 'number' ? res.seasonalDew : undefined,
          waterDew: typeof res.waterDew === 'number' ? res.waterDew : undefined,
          honeyDew: typeof res.honeyDew === 'number' ? res.honeyDew : undefined,
          dailyClaimDew: typeof res.dailyClaimDew === 'number' ? res.dailyClaimDew : undefined,
          dailyClaimedToday: res.dailyClaimedToday === true ? true : undefined,
          nextDailyClaimAt: typeof res.nextDailyClaimAt === 'string' ? res.nextDailyClaimAt : undefined,
          seasonKey: typeof res.seasonKey === 'string' ? res.seasonKey : undefined,
          seasonLabel: typeof res.seasonLabel === 'string' ? res.seasonLabel : undefined,
          seasonEndsAt: typeof res.seasonEndsAt === 'string' ? res.seasonEndsAt : undefined,
          currencyCode: res.currencyCode || 'IDR',
        };
      }
    } catch {}
    return { dew: 0, orbs: 0, currencyCode: 'IDR' };
  },

  async topupDew(amount: number = 500): Promise<{ success: boolean; message: string; balance?: ShopBalance }> {
    try {
      return await api.post('/v1/community/shop/topup', { amount });
    } catch (err: any) {
      return { success: false, message: err?.message || t('Gagal menambahkan Dew') };
    }
  },

  topupOrbs(amount: number = 500) {
    return this.topupDew(amount);
  },

  async purchaseItem(itemId: string, currency: 'dew' | 'idr' | 'orbs' = 'dew', orderId?: string): Promise<{ success: boolean; message: string; item?: ShopItem; newBalance?: ShopBalance }> {
    try {
      const res = await api.request<{ success: boolean; message: string; item?: ShopItem; newBalance?: ShopBalance }>(
        'POST',
        '/v1/community/shop/purchase',
        { itemId, currency, orderId },
      );
      if (res?.success) shopUserCache.delete('inventory');
      return res;
    } catch (err: any) {
      return { success: false, message: err?.message || t('Gagal membeli item') };
    }
  },

  async getInventory(): Promise<ShopItem[]> {
    try {
      return await shopUserCache.getOrLoad('inventory', async () => {
        const res = await api.get<any>('/v1/community/shop/inventory');
        if (!Array.isArray(res)) throw new Error('invalid inventory response');
        return res.map(normalizeShopItem);
      });
    } catch {}
    return [];
  },

  async getWishlist(): Promise<ShopItem[]> {
    try {
      return await shopUserCache.getOrLoad('wishlist', async () => {
        const res = await api.get<any>('/v1/community/shop/wishlist');
        if (!Array.isArray(res)) throw new Error('invalid wishlist response');
        return res.map(normalizeShopItem);
      });
    } catch {}
    return [];
  },

  async toggleWishlist(
    itemId: string,
    item?: Partial<ShopItem>,
  ): Promise<{ success: boolean; isWishlisted: boolean; wishlist?: ShopItem[] }> {
    try {
      const res = await api.post<{ success: boolean; isWishlisted: boolean; wishlist?: ShopItem[] }>(
        `/v1/community/shop/wishlist/${itemId}`,
        item ? { item } : {},
      );
      if (res?.success) shopUserCache.delete('wishlist');
      return res;
    } catch {
      return { success: false, isWishlisted: false };
    }
  },

  async equipItem(itemId: string, slot: string): Promise<{ success: boolean; profile?: any }> {
    try {
      return await api.post('/v1/community/shop/equip', { itemId, slot });
    } catch {
      return { success: false };
    }
  },

  async createItem(item: Partial<ShopItem>): Promise<{ success: boolean; message: string; item?: ShopItem }> {
    try {
      const res = await api.post<any>('/v1/community/shop/items', item);
      shopCatalogCache.clear();
      shopFeaturedCache.clear();
      return res;
    } catch (err: any) {
      return { success: false, message: err?.message || t('Gagal menambahkan item ke database') };
    }
  },

  async updateItem(itemId: string, item: Partial<ShopItem>): Promise<{ success: boolean; message: string; item?: ShopItem }> {
    try {
      const res = await api.put<any>(`/v1/community/shop/items/${itemId}`, item);
      shopCatalogCache.clear();
      shopFeaturedCache.clear();
      return res;
    } catch (err: any) {
      return { success: false, message: err?.message || t('Gagal memperbarui item') };
    }
  },

  async deleteItem(itemId: string): Promise<{ success: boolean; message: string }> {
    try {
      const res = await api.delete<any>(`/v1/community/shop/items/${itemId}`);
      shopCatalogCache.clear();
      shopFeaturedCache.clear();
      return res;
    } catch (err: any) {
      return { success: false, message: err?.message || t('Gagal menghapus item') };
    }
  },
};
