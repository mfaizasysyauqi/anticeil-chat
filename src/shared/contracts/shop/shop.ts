export interface ShopItem {
  id: string;
  name: string;
  collection: string;
  category: 'avatar_decoration' | 'profile_effect' | 'profile_frame' | 'nameplate' | 'bundle' | 'theme' | 'profile_banner' | 'animated_avatar' | string;
  description: string;
  priceIdr: number;
  priceDew: number;
  allowDew?: boolean;
  paidOnly?: boolean;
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
  waterDew?: number;
  honeyDew?: number;
  dailyClaimDew?: number;
  dailyClaimedToday?: boolean;
  nextDailyClaimAt?: string;
  seasonKey?: string;
  seasonLabel?: string;
  seasonEndsAt?: string;
  currencyCode: string;
}
