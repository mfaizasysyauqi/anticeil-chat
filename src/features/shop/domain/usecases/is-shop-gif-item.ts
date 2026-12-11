import type { ShopItem } from '../entities/shop';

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
