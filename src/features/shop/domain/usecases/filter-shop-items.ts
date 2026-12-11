import type { ShopItem } from '../entities/shop';

interface FilterShopItemsParams {
  items: ShopItem[];
  category?: string;
  query?: string;
}

export function filterShopItems({
  items,
  category,
  query,
}: FilterShopItemsParams): ShopItem[] {
  let merged = [...items];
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
}

export type { FilterShopItemsParams };
