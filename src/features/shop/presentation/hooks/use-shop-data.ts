import { useState, useEffect, useMemo } from 'react';
import { shopApi, resetShopUserCache, type ShopItem, type ShopCollection, type ShopBalance } from '@/shared/api/shop/shop-api';
import { antAppsApi } from '@/shared/api/ant-apps/ant-apps-api';
import { APP_SHOPS_ITEMS, mapAppsToShopItems, type AppShopEntry } from '@/shared/contracts/shop/shop-constants';

export interface UseShopDataOptions {
  currentUser?: any;
}

let lastShopUserId: string | null = null;

export function useShopData({ currentUser }: UseShopDataOptions) {
  const [items, setItems] = useState<ShopItem[]>([]);
  const [appShops, setAppShops] = useState<AppShopEntry[]>(APP_SHOPS_ITEMS);

  useEffect(() => {
    let mounted = true;
    antAppsApi.getApps().then((apps) => {
      if (mounted && Array.isArray(apps) && apps.length > 0) {
        setAppShops(mapAppsToShopItems(apps));
      }
    }).catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const [collections, setCollections] = useState<ShopCollection[]>([]);
  const [heroCollection, setHeroCollection] = useState<ShopCollection | null>(null);
  const [balance, setBalance] = useState<ShopBalance>({ dew: 0, currencyCode: 'IDR' });
  const [inventory, setInventory] = useState<ShopItem[]>([]);
  const [wishlist, setWishlist] = useState<ShopItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const fetchShopData = async () => {
    setIsLoading(true);
    try {
      const isAuth = Boolean(currentUser && (currentUser.id || currentUser.email));
      const [allItems, featuredRes, userBal, userInv, userWish] = await Promise.all([
        shopApi.getItems(),
        shopApi.getFeatured(),
        isAuth ? shopApi.getBalance() : Promise.resolve({ dew: 0, currencyCode: 'IDR' }),
        isAuth ? shopApi.getInventory() : Promise.resolve([]),
        isAuth ? shopApi.getWishlist() : Promise.resolve([]),
      ]);
      if (Array.isArray(allItems)) setItems(allItems);
      if (featuredRes && featuredRes.heroCollection) {
        setHeroCollection(featuredRes.heroCollection);
        setCollections(featuredRes.collections || []);
      }
      if (userBal && typeof (userBal as any).dew === 'number') {
        setBalance(userBal as any);
      } else if (!isAuth) {
        setBalance({ dew: 0, currencyCode: 'IDR' });
      }
      if (Array.isArray(userInv)) {
        setInventory(isAuth ? userInv : []);
      }
      if (Array.isArray(userWish)) {
        setWishlist(isAuth ? userWish : []);
      } else if (!isAuth) {
        setWishlist([]);
      }
    } catch (err) {
      console.warn('Failed to fetch shop data from API', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    const nextUserId = currentUser?.id ?? null;
    if (lastShopUserId !== nextUserId) {
      resetShopUserCache();
      lastShopUserId = nextUserId;
    }
    fetchShopData();
    const handleBalanceChanged = (e: any) => {
      if (e.detail) {
        setBalance(e.detail);
      } else if (currentUser) {
        shopApi.getBalance().then((b) => b && setBalance(b));
      }
    };
    window.addEventListener('anticeil_balance_changed', handleBalanceChanged);
    return () => window.removeEventListener('anticeil_balance_changed', handleBalanceChanged);
  }, [currentUser?.id, Boolean(currentUser)]);

  const ownedItemIds = useMemo(() => new Set(inventory.map((i) => i.id)), [inventory]);
  const wishlistedItemIds = useMemo(() => {
    if (!currentUser) return new Set<string>();
    return new Set(wishlist.map((i) => i.id));
  }, [currentUser, wishlist]);

  return {
    items,
    setItems,
    appShops,
    collections,
    heroCollection,
    balance,
    setBalance,
    inventory,
    setInventory,
    wishlist,
    setWishlist,
    isLoading,
    ownedItemIds,
    wishlistedItemIds,
  };
}
