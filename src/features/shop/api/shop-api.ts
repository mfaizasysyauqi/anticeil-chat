import { api } from '@/lib/api';
import { translate as t } from '@/core/i18n';
import { AVATAR_DECORATIONS_LIST } from '@/features/profile/data/avatar-decorations';
import { NAMEPLATES_LIST } from '@/features/profile/data/nameplates';
import { BLENDER_COSMETIC_MEDIA, EFFECT_OPTIONS, FRAME_OPTIONS } from '@/features/profile/data/profile-constants';

export interface ShopItem {
  id: string;
  name: string;
  collection: string;
  category: 'avatar_decoration' | 'profile_effect' | 'profile_frame' | 'nameplate' | 'bundle' | 'theme' | 'profile_banner' | 'animated_avatar' | string;
  description: string;
  priceIdr: number;
  priceDew: number;
  allowDew?: boolean;
  priceOrbs?: number;
  discountPercent?: number;
  bannerUrl?: string;
  previewIcon?: string;
  gifUrl?: string;
  badge?: string;
  animatedUrl?: string;
  webpUrl?: string;
  staticFrameSrc?: string;
  staticImageUrl?: string;
  videoUrl?: string;
  itemTypes?: string[];
  featured?: boolean;
  purchasedAt?: string;
  transactionId?: string;
}

export interface ShopCollection {
  id: string;
  name: string;
  tagline: string;
  subtitle: string;
  bannerUrl: string;
  actionLabel: string;
  items: ShopItem[];
}

export interface ShopFeaturedResponse {
  heroCollection: ShopCollection;
  collections: ShopCollection[];
  featuredItems: ShopItem[];
}

export interface ShopBalance {
  dew: number;
  orbs?: number;
  paidDew?: number;
  seasonalDew?: number;
  seasonKey?: string;
  seasonLabel?: string;
  seasonEndsAt?: string;
  currencyCode: string;
}

function spreadBlenderUrls(id: string) {
  const m = BLENDER_COSMETIC_MEDIA[id];
  if (!m) return {};
  return {
    animatedUrl: m.apng,
    gifUrl: m.apng,
    webpUrl: m.webp,
    staticFrameSrc: m.png,
    staticImageUrl: m.png,
    videoUrl: m.webm,
    previewIcon: m.png,
  };
}

export const FALLBACK_SHOP_ITEMS: ShopItem[] = [
  ...AVATAR_DECORATIONS_LIST.map((item, idx) => ({
    id: item.id,
    name: item.name,
    collection: item.isExclusiveToNectar ? 'Blender 3D · Nectar Exclusive' : 'Anticeil Blender 3D',
    category: 'avatar_decoration' as const,
    description: item.description || `Dekorasi avatar 3D ${item.name} render Blender.`,
    priceIdr: item.isExclusiveToNectar ? 45000 : 0,
    priceDew: item.isExclusiveToNectar ? 0 : 180,
    allowDew: !item.isExclusiveToNectar,
    badge: item.isExclusiveToNectar ? 'Nectar' : undefined,
    featured: item.isExclusiveToNectar || idx === 2,
    ...spreadBlenderUrls(item.id),
  })),
  ...NAMEPLATES_LIST.map((item, idx) => ({
    id: item.id,
    name: item.name,
    collection: 'Anticeil Blender 3D',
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
    collection: 'Anticeil Blender 3D',
    category: 'profile_effect' as const,
    description: `Efek visual kartu profil 3D ${item.label}.`,
    priceIdr: 0,
    priceDew: 140,
    allowDew: true,
    featured: idx === 0,
    ...spreadBlenderUrls(item.id),
  })),
  ...FRAME_OPTIONS.filter((f) => f.id !== 'none').map((item, idx) => ({
    id: item.id,
    name: item.label,
    collection: 'Anticeil Blender 3D',
    category: 'profile_frame' as const,
    description: `Bingkai kartu profil 3D ${item.label}.`,
    priceIdr: 0,
    priceDew: 140,
    allowDew: true,
    badge: idx === 0 ? 'Nectar' : undefined,
    featured: idx === 0,
    ...spreadBlenderUrls(item.id),
  })),
  {
    id: 'dew_apprentice_badge',
    name: 'Dew Apprentice Crest',
    collection: 'Blender 3D · Dew Exclusive',
    category: 'profile_badge' as const,
    description: 'Medali kristal tetesan Dew 3D di dalam cincin perak bercahaya.',
    priceIdr: 0,
    priceDew: 50,
    allowDew: true,
    badge: 'Dew Exclusive',
    featured: true,
    ...spreadBlenderUrls('dew_apprentice_badge'),
  },
];

export function isShopGifItem(item: Partial<ShopItem> | null | undefined): boolean {
  if (!item) return false;
  const asset = (
    item.animatedUrl ||
    item.gifUrl ||
    item.webpUrl ||
    (item as any).bannerUrl ||
    item.previewIcon ||
    item.videoUrl ||
    ''
  )
    .trim()
    .toLowerCase();
  if (!asset) return false;
  if (
    asset.startsWith('data:image/gif') ||
    asset.startsWith('data:image/apng') ||
    asset.startsWith('data:image/png') ||
    asset.startsWith('data:image/webp') ||
    asset.startsWith('data:video/webm') ||
    asset.startsWith('data:video/mp4')
  ) {
    return true;
  }
  const clean = asset.split('?')[0].split('#')[0];
  return (
    clean.endsWith('.gif') ||
    clean.endsWith('.apng') ||
    clean.endsWith('.png') ||
    clean.endsWith('.webp') ||
    clean.endsWith('.webm') ||
    clean.endsWith('.mp4')
  );
}

export const FALLBACK_HERO_COLLECTION: ShopCollection = {
  id: 'anticeil_blender_3d',
  name: 'Anticeil Blender 3D Collection',
  tagline: 'KOLEKSI 3D BLENDER',
  subtitle: 'Seluruh dekorasi avatar, nameplate, bingkai, dan efek profil kini dibuat eksklusif dengan render 3D animasi Blender Studio.',
  bannerUrl: '',
  actionLabel: 'Lihat Koleksi',
  items: [],
};

export const shopApi = {
  async getItems(category?: string, query?: string): Promise<ShopItem[]> {
    const hasFilter = Boolean((category && category !== 'all') || query?.trim());
    try {
      const params: Record<string, string> = {};
      if (category && category !== 'all') params.category = category;
      if (query) params.q = query;
      const res = await api.get<any>('/v1/community/shop/items', { params });
      if (Array.isArray(res) && (res.length > 0 || hasFilter)) {
        return res;
      }
    } catch {}

    let merged = [...FALLBACK_SHOP_ITEMS];
    if (category && category !== 'all') {
      merged = merged.filter((i) => i.category === category);
    }
    if (query) {
      const q = query.toLowerCase();
      merged = merged.filter(
        (i) =>
          i.name?.toLowerCase().includes(q) ||
          i.collection?.toLowerCase().includes(q) ||
          i.description?.toLowerCase().includes(q),
      );
    }
    return merged;
  },

  async getFeatured(): Promise<ShopFeaturedResponse | null> {
    try {
      const res = await api.get<any>('/v1/community/shop/featured');
      if (res && (res.heroCollection || (Array.isArray(res.featuredItems) && res.featuredItems.length > 0))) {
        return {
          heroCollection: res.heroCollection || FALLBACK_HERO_COLLECTION,
          collections: Array.isArray(res.collections) && res.collections.length > 0 ? res.collections : [FALLBACK_HERO_COLLECTION],
          featuredItems: Array.isArray(res.featuredItems) && res.featuredItems.length > 0
            ? res.featuredItems
            : FALLBACK_SHOP_ITEMS.filter((i) => i.featured),
        };
      }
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
      return await api.request('POST', '/v1/community/shop/purchase', { itemId, currency, orderId });
    } catch (err: any) {
      return { success: false, message: err?.message || t('Gagal membeli item') };
    }
  },

  async getInventory(): Promise<ShopItem[]> {
    try {
      const res = await api.get<any>('/v1/community/shop/inventory');
      if (Array.isArray(res)) return res;
    } catch {}
    return [];
  },

  async getWishlist(): Promise<ShopItem[]> {
    try {
      const res = await api.get<any>('/v1/community/shop/wishlist');
      if (Array.isArray(res)) return res;
    } catch {}
    return [];
  },

  async toggleWishlist(
    itemId: string,
    item?: Partial<ShopItem>,
  ): Promise<{ success: boolean; isWishlisted: boolean; wishlist?: ShopItem[] }> {
    try {
      return await api.post(`/v1/community/shop/wishlist/${itemId}`, item ? { item } : {});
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
      return await api.post('/v1/community/shop/items', item);
    } catch (err: any) {
      return { success: false, message: err?.message || t('Gagal menambahkan item ke database') };
    }
  },

  async updateItem(itemId: string, item: Partial<ShopItem>): Promise<{ success: boolean; message: string; item?: ShopItem }> {
    try {
      return await api.put(`/v1/community/shop/items/${itemId}`, item);
    } catch (err: any) {
      return { success: false, message: err?.message || t('Gagal memperbarui item') };
    }
  },

  async deleteItem(itemId: string): Promise<{ success: boolean; message: string }> {
    try {
      return await api.delete(`/v1/community/shop/items/${itemId}`);
    } catch (err: any) {
      return { success: false, message: err?.message || t('Gagal menghapus item') };
    }
  },
};
