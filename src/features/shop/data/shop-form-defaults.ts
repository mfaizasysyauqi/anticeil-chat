import type { ShopItem } from '@/features/shop/data/datasources/shop-api';

export type ShopExtraMediaSlot = 'webp' | 'staticPng' | 'video';

export const EMPTY_EXTRA_MEDIA_FILES: Record<ShopExtraMediaSlot, File | null> = {
  webp: null,
  staticPng: null,
  video: null,
};

export const EMPTY_EXTRA_MEDIA_PREVIEWS: Record<ShopExtraMediaSlot, string> = {
  webp: '',
  staticPng: '',
  video: '',
};

export const DEFAULT_PRODUCT_FORM = {
  name: '',
  collection: 'Anticeil Cyber Core',
  category: 'avatar_decoration' as ShopItem['category'],
  description: '',
  priceIdr: 0,
  priceDew: 160,
  allowDew: true,
  paidOnly: false,
  previewIcon: '',
  animatedUrl: '',
  webpUrl: '',
  staticFrameSrc: '',
  videoUrl: '',
  badge: 'Baru',
  featured: true,
};
