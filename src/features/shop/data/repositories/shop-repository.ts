import { shopApi } from '@/shared/api/shop/shop-api';
import type { ShopRepository } from '@/shared/contracts/shop/shop-repository';

export const shopRepository: ShopRepository = {
  getItems: (category, query) => shopApi.getItems(category, query),
  getFeatured: () => shopApi.getFeatured(),
  getBalance: () => shopApi.getBalance(),
  topupDew: (amount) => shopApi.topupDew(amount),
  topupOrbs: (amount) => shopApi.topupOrbs(amount),
  purchaseItem: (itemId, currency, orderId) => shopApi.purchaseItem(itemId, currency, orderId),
  getInventory: () => shopApi.getInventory(),
  getWishlist: () => shopApi.getWishlist(),
  toggleWishlist: (itemId, item) => shopApi.toggleWishlist(itemId, item),
  equipItem: (itemId, slot) => shopApi.equipItem(itemId, slot),
  createItem: (item) => shopApi.createItem(item),
  updateItem: (itemId, item) => shopApi.updateItem(itemId, item),
  deleteItem: (itemId) => shopApi.deleteItem(itemId),
};
