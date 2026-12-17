import type { Dispatch, FormEvent, SetStateAction } from 'react';
import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';
import { translate as t } from '@/core/i18n/index';
import { shopApi, type ShopItem } from '@/shared/api/shop/shop-api';
import type { UserProfileWidgets } from '@/shared/api/profile/profile-api';

export interface UseProfileWishlistOptions {
  catalogItems: ShopItem[];
  setCatalogItems: (items: ShopItem[]) => void;
  wishlistItems: ShopItem[];
  setWishlistItems: (items: ShopItem[]) => void;
  setProfileWidgets: Dispatch<SetStateAction<UserProfileWidgets>>;
  newCustomWishlistInput: string;
  setNewCustomWishlistInput: (value: string) => void;
}

export function useProfileWishlist({
  catalogItems,
  setCatalogItems,
  wishlistItems,
  setWishlistItems,
  setProfileWidgets,
  newCustomWishlistInput,
  setNewCustomWishlistInput,
}: UseProfileWishlistOptions) {
  const { mutateAsync: toggleWishlistAsync } = useMutation({
    mutationFn: (params: { itemId: string; item?: ShopItem }) =>
      shopApi.toggleWishlist(params.itemId, params.item),
  });
  const toggleWishlist = (itemId: string, item?: ShopItem) =>
    toggleWishlistAsync({ itemId, item });

  const { mutateAsync: getWishlistAsync } = useMutation({
    mutationFn: () => shopApi.getWishlist(),
  });
  const getWishlist = () => getWishlistAsync();

  const { mutateAsync: createItemAsync } = useMutation({
    mutationFn: (payload: Parameters<typeof shopApi.createItem>[0]) => shopApi.createItem(payload),
  });
  const createItem = (payload: Parameters<typeof shopApi.createItem>[0]) =>
    createItemAsync(payload);

  const { mutateAsync: getItemsAsync } = useMutation({
    mutationFn: () => shopApi.getItems(),
  });
  const getItems = () => getItemsAsync();

  const handleToggleWishlist = async (itemId: string, itemTitle?: string) => {
    const matchedItem =
      catalogItems.find((c) => c.id === itemId) ||
      wishlistItems.find((w) => w.id === itemId);
    const wasWishlisted = wishlistItems.some((w) => w.id === itemId);

    const optimisticList = wasWishlisted
      ? wishlistItems.filter((w) => w.id !== itemId)
      : matchedItem
      ? [...wishlistItems, matchedItem]
      : [...wishlistItems, { id: itemId, name: itemTitle || itemId } as ShopItem];
    setWishlistItems(optimisticList);

    try {
      const res = await toggleWishlist(itemId, matchedItem);
      if (res.success) {
        const nextList = res.wishlist || (await getWishlist());
        setWishlistItems(nextList);
        setProfileWidgets((prev) => ({ ...prev, wishlist: nextList as any }));
        window.dispatchEvent(new CustomEvent('anticeil_wishlist_updated', { detail: nextList }));
        if (res.isWishlisted) {
          toast.success(t('{{name}} ditambahkan ke Wishlist!', { name: itemTitle || 'Item' }));
        } else {
          toast.info(t('{{name}} dihapus dari Wishlist', { name: itemTitle || 'Item' }));
        }
      } else {
        setWishlistItems(wishlistItems);
        toast.error(t('Gagal memperbarui Wishlist. Pastikan Anda sudah masuk.'));
      }
    } catch {
      setWishlistItems(wishlistItems);
      toast.error(t('Gagal memperbarui Wishlist'));
    }
  };

  const handleRemoveFromWishlist = async (itemId: string) => {
    try {
      const res = await toggleWishlist(itemId);
      if (res.success) {
        const nextList = res.wishlist || (await getWishlist());
        setWishlistItems(nextList);
        setProfileWidgets((prev) => ({ ...prev, wishlist: nextList as any }));
        toast.info(t('Item dihapus dari Wishlist'));
      }
    } catch {
      toast.error(t('Gagal menghapus item dari Wishlist'));
    }
  };

  const handleAddCustomWishlist = async (e: FormEvent) => {
    e.preventDefault();
    if (!newCustomWishlistInput.trim()) return;
    const name = newCustomWishlistInput.trim();
    try {
      const res = await createItem({
        name,
        category: 'avatar_decoration',
        collection: 'Kustom Anticeil',
        description: `Item kustom wishlist: ${name}`,
        priceDew: 160,
        priceOrbs: 160,
        priceIdr: 35000,
        previewIcon: '✨',
      });
      if (res && res.item) {
        const toggleRes = await toggleWishlist(res.item.id);
        const nextList = toggleRes.wishlist || (await getWishlist());
        setWishlistItems(nextList);
        setProfileWidgets((prev) => ({ ...prev, wishlist: nextList as any }));
        const freshCatalog = await getItems();
        setCatalogItems(freshCatalog);
        setNewCustomWishlistInput('');
        toast.success(t('Item "{{name}}" berhasil ditambahkan ke Wishlist!', { name }));
      }
    } catch {
      toast.error(t('Gagal menambahkan item kustom'));
    }
  };

  return { handleToggleWishlist, handleRemoveFromWishlist, handleAddCustomWishlist };
}
