import React, { useState } from 'react';
import { toast } from 'sonner';
import { useTranslation } from '@/core/i18n/index';
import { api } from '@/core/network/api';
import { subscriptionsApi } from '@/features/billing/data/datasources/subscriptions-api';
import { emitBadgesUpdated } from '@/features/badges/index';
import { shopApi, type ShopItem, type ShopBalance } from '@/features/shop/data/datasources/shop-api';

export interface UseShopPurchaseOptions {
  currentUser?: any;
  requireAuth?: (action: () => void, title?: string, desc?: string) => void;
  setWishlist: React.Dispatch<React.SetStateAction<ShopItem[]>>;
  setInventory: React.Dispatch<React.SetStateAction<ShopItem[]>>;
  setBalance: React.Dispatch<React.SetStateAction<ShopBalance>>;
  setActiveModalItem: (item: ShopItem | null) => void;
}

export function useShopPurchase({
  currentUser,
  requireAuth,
  setWishlist,
  setInventory,
  setBalance,
  setActiveModalItem,
}: UseShopPurchaseOptions) {
  const { t } = useTranslation();
  const [isPurchasing, setIsPurchasing] = useState(false);
  const [isEquipping, setIsEquipping] = useState(false);

  const handleToggleWishlist = async (e: React.MouseEvent, item: ShopItem) => {
    e.stopPropagation();
    if (!currentUser) {
      if (requireAuth) {
        requireAuth(
          () => handleToggleWishlist(e, item),
          t('Wishlist Shop'),
          t('Masuk ke Anticeil untuk menambahkan item ke wishlist Anda.'),
        );
      } else {
        toast.info(t('Masuk ke Anticeil untuk menambahkan item ke wishlist Anda.'));
      }
      return;
    }
    try {
      const res = await shopApi.toggleWishlist(item.id, item);
      if (res.success) {
        if (Array.isArray(res.wishlist)) {
          setWishlist(res.wishlist);
        } else if (res.isWishlisted) {
          setWishlist((prev) => [...prev.filter((i) => i.id !== item.id), item]);
        } else {
          setWishlist((prev) => prev.filter((i) => i.id !== item.id));
        }
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('anticeil:wishlist-updated', { detail: res.wishlist }));
        }
        if (res.isWishlisted) {
          toast.success(t('Item ditambahkan ke Wishlist! ❤️'));
        } else {
          toast.info(t('Item dihapus dari Wishlist.'));
        }
      } else {
        toast.error(t('Gagal mengubah wishlist'));
      }
    } catch {
      toast.error(t('Gagal mengubah wishlist'));
    }
  };

  const handlePurchase = async (item: ShopItem, currency: 'dew' | 'idr') => {
    if (!currentUser && requireAuth) {
      requireAuth(
        () => handlePurchase(item, currency),
        t('Beli Item Shop'),
        t('Masuk ke Anticeil untuk membeli avatar deco dan kosmetik.'),
      );
      return;
    }
    const isDewOnly = item.allowDew !== false && (item.priceDew ?? item.priceOrbs ?? 0) > 0;
    if (isDewOnly && currency === 'idr') {
      toast.error(t('Item Toko Dew eksklusif hanya dapat dibeli menggunakan Dew.'));
      return;
    }
    if (!isDewOnly && currency === 'dew') {
      toast.error(t('Item ini hanya dapat dibeli menggunakan uang asli (IDR).'));
      return;
    }
    setIsPurchasing(true);
    try {
      if (currency === 'idr') {
        const onShopPaid = async (verifyRes: any, gatewayLabel?: string) => {
          const verifiedItem = verifyRes?.item as ShopItem | undefined;
          if (verifiedItem?.id) {
            setInventory((prev) => [...prev.filter((i) => i.id !== verifiedItem.id), verifiedItem]);
            emitBadgesUpdated();
            toast.success(
              verifyRes?.message || (gatewayLabel ? t('Pembelian via {{gateway}} berhasil! 🎉', { gateway: gatewayLabel }) : t('Pembelian berhasil! 🎉')),
            );
            setActiveModalItem(null);
            return;
          }
          const refreshedInv = await shopApi.getInventory();
          if (Array.isArray(refreshedInv) && refreshedInv.some((i) => i.id === item.id)) {
            setInventory(refreshedInv);
            emitBadgesUpdated();
            toast.success((gatewayLabel ? t('Pembelian via {{gateway}} berhasil! 🎉', { gateway: gatewayLabel }) : t('Pembelian berhasil! 🎉')));
            setActiveModalItem(null);
            return;
          }
          const res = await shopApi.purchaseItem(item.id, 'idr', verifyRes?.orderId);
          if (res.success) {
            toast.success(
              res.message || (gatewayLabel ? t('Pembelian via {{gateway}} berhasil! 🎉', { gateway: gatewayLabel }) : t('Pembelian berhasil! 🎉')),
            );
            if (res.item) {
              setInventory((prev) => [...prev.filter((i) => i.id !== res.item!.id), res.item!]);
            }
            setActiveModalItem(null);
          } else {
            toast.error(res.message || t('Pembayaran belum terverifikasi lunas.'));
          }
        };
        await subscriptionsApi.runGatewayCheckout({
          mayarPayload: { isShop: true, itemId: item.id, itemName: item.name, price: item.priceIdr, allowDew: false },
          createMidtransToken: () =>
            api.request<{ snapToken: string; redirectUrl?: string; orderId: string; clientKey?: string }>(
              'POST',
              '/v1/billing/midtrans-token',
              { isShop: true, itemId: item.id, itemName: item.name, price: item.priceIdr },
            ),
          verifyMidtransPayment: (orderId) =>
            api.request<{ success?: boolean; message?: string; item?: ShopItem; orderId?: string }>(
              'POST',
              '/v1/billing/midtrans-verify',
              { orderId },
            ),
          mayarOpenMessage: t('Halaman pembayaran Mayar dibuka. Selesaikan pembayaran untuk mengklaim item.'),
          verifyLoadingMessage: t('Memverifikasi transaksi...'),
          errorMessage: t('Pembayaran dibatalkan atau terjadi kesalahan'),
          onDone: () => setIsPurchasing(false),
          onVerified: async (verifyRes, gateway) => {
            await onShopPaid(verifyRes, gateway === 'Mayar' ? 'Mayar' : 'Midtrans');
          },
        });
        return;
      }

      const res = await shopApi.purchaseItem(item.id, currency);
      if (res.success) {
        toast.success(res.message || t('Pembelian berhasil! 🎉'));
        if (res.item) {
          setInventory((prev) => [...prev.filter((i) => i.id !== res.item!.id), res.item!]);
        }
        if (res.newBalance) {
          setBalance(res.newBalance);
          window.dispatchEvent(new CustomEvent('anticeil_balance_changed', { detail: res.newBalance }));
        }
        emitBadgesUpdated();
        setActiveModalItem(null);
      } else {
        toast.error(res.message || t('Gagal melakukan pembelian'));
      }
    } catch {
      toast.error(t('Terjadi kesalahan saat memproses pembelian'));
    } finally {
      setIsPurchasing(false);
    }
  };

  const handleEquip = async (item: ShopItem) => {
    if (!currentUser && requireAuth) {
      requireAuth(
        () => handleEquip(item),
        t('Pasang Item'),
        t('Masuk ke Anticeil untuk memasang item ke profil Anda.'),
      );
      return;
    }
    setIsEquipping(true);
    try {
      const slotMap: Record<string, string> = {
        avatar_decoration: 'avatarDecoration',
        profile_effect: 'profileEffect',
        profile_frame: 'profileFrame',
        nameplate: 'nameplate',
        profile_banner: 'bannerUrl',
        animated_avatar: 'avatarUrl',
        bundle: 'bundle',
      };
      const slot = slotMap[item.category] || 'profileTheme';
      const res = await shopApi.equipItem(item.id, slot);
      if (res.success) {
        if (res.profile && typeof window !== 'undefined') {
          try {
            localStorage.setItem('anticeil_user_profile', JSON.stringify(res.profile));
          } catch {}
          window.dispatchEvent(new CustomEvent('anticeil_profile_updated', { detail: res.profile }));
        }
        toast.success(t('Item berhasil dipasang ke profil Anda! ✨'));
        setActiveModalItem(null);
      } else {
        toast.error((res as any).message || t('Gagal memasang item'));
      }
    } catch {
      toast.error(t('Gagal memasang item'));
    } finally {
      setIsEquipping(false);
    }
  };

  return {
    isPurchasing,
    isEquipping,
    handleToggleWishlist,
    handlePurchase,
    handleEquip,
  };
}
