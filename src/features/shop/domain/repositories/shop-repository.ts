import type { ShopBalance, ShopFeaturedResponse, ShopItem } from '../entities/shop';

export interface ShopRepository {
  getItems: (category?: string, query?: string) => Promise<ShopItem[]>;
  getFeatured: () => Promise<ShopFeaturedResponse | null>;
  getBalance: () => Promise<ShopBalance>;
  topupDew: (
    amount?: number,
  ) => Promise<{ success: boolean; message: string; balance?: ShopBalance }>;
  topupOrbs: (
    amount?: number,
  ) => Promise<{ success: boolean; message: string; balance?: ShopBalance }>;
  purchaseItem: (
    itemId: string,
    currency?: 'dew' | 'idr' | 'orbs',
    orderId?: string,
  ) => Promise<{
    success: boolean;
    message: string;
    item?: ShopItem;
    newBalance?: ShopBalance;
  }>;
  getInventory: () => Promise<ShopItem[]>;
  getWishlist: () => Promise<ShopItem[]>;
  toggleWishlist: (
    itemId: string,
    item?: Partial<ShopItem>,
  ) => Promise<{ success: boolean; isWishlisted: boolean; wishlist?: ShopItem[] }>;
  equipItem: (itemId: string, slot: string) => Promise<{ success: boolean; profile?: any }>;
  createItem: (
    item: Partial<ShopItem>,
  ) => Promise<{ success: boolean; message: string; item?: ShopItem }>;
  updateItem: (
    itemId: string,
    item: Partial<ShopItem>,
  ) => Promise<{ success: boolean; message: string; item?: ShopItem }>;
  deleteItem: (itemId: string) => Promise<{ success: boolean; message: string }>;
}
