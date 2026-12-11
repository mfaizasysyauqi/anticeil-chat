import { AVATAR_DECORATIONS_LIST } from '@/features/profile/data/avatar-decorations';
import type { ShopItem } from '@/features/shop/data/datasources/shop-api';

export type DecorationItem = Omit<ShopItem, 'description'> & { description?: string };

export function isNectarItem(d: { id: string; badge?: string; collection?: string }) {
  return (
    d.badge?.toLowerCase().includes('nectar') ||
    d.badge?.toLowerCase().includes('exclusive') ||
    d.collection?.toLowerCase().includes('nectar') ||
    d.collection?.toLowerCase().includes('nitro') ||
    AVATAR_DECORATIONS_LIST.some((ref) => ref.id === d.id && ref.category === 'nectar')
  );
}

export function buildShopFallback(): ShopItem[] {
  return AVATAR_DECORATIONS_LIST.map((dec) => ({
    id: dec.id,
    name: dec.name,
    category: 'avatar_decoration',
    collection: dec.category === 'nectar' ? 'Nectar Exclusive' : 'Anticeil Originals',
    description: dec.description || '',
    priceIdr: 0,
    priceDew: dec.priceDew,
    allowDew: true,
    paidOnly: Boolean(dec.paidOnly),
    animatedUrl: dec.animatedUrl,
    gifUrl: dec.animatedUrl,
    webpUrl: dec.webpUrl,
    staticFrameSrc: dec.staticFrameSrc,
    previewIcon: dec.staticFrameSrc,
  }));
}

export function buildNectarFallback(): DecorationItem[] {
  return AVATAR_DECORATIONS_LIST.filter((d) => d.category === 'nectar').map((d) => ({
    id: d.id,
    name: d.name,
    category: 'avatar_decoration',
    collection: 'Nectar Exclusive',
    description: d.description,
    priceIdr: 0,
    priceDew: d.priceDew,
    allowDew: true,
    paidOnly: Boolean(d.paidOnly),
    animatedUrl: d.animatedUrl,
    gifUrl: d.animatedUrl,
    webpUrl: d.webpUrl,
    staticFrameSrc: d.staticFrameSrc,
    previewIcon: d.staticFrameSrc,
  }));
}

export function buildStandardFallback(): DecorationItem[] {
  return AVATAR_DECORATIONS_LIST.filter((d) => d.category === 'shop').map((d) => ({
    id: d.id,
    name: d.name,
    category: 'avatar_decoration',
    collection: 'Anticeil Originals',
    description: d.description,
    priceIdr: 0,
    priceDew: d.priceDew,
    allowDew: true,
    paidOnly: Boolean(d.paidOnly),
    animatedUrl: d.animatedUrl,
    gifUrl: d.animatedUrl,
    webpUrl: d.webpUrl,
    staticFrameSrc: d.staticFrameSrc,
    previewIcon: d.staticFrameSrc,
  }));
}

export function resolveNectarDecorations(shopDecorations: ShopItem[]): DecorationItem[] {
  return shopDecorations.filter(isNectarItem).length > 0
    ? shopDecorations.filter(isNectarItem)
    : buildNectarFallback();
}

export function resolveShopDecorations(shopDecorations: ShopItem[]): DecorationItem[] {
  const standardShopDecorations = shopDecorations.filter((d) => !isNectarItem(d));
  return standardShopDecorations.length > 0 ? standardShopDecorations : buildStandardFallback();
}
