import { useEffect, useMemo } from 'react';
import { useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import {
  shopApi,
  resetShopUserCache,
  type ShopItem,
  type ShopCollection,
  type ShopBalance,
} from '@/shared/api/shop/shop-api';
import { antAppsApi } from '@/shared/api/ant-apps/ant-apps-api';
import { APP_SHOPS_ITEMS, mapAppsToShopItems, type AppShopEntry } from '@/shared/contracts/shop/shop-constants';

export interface UseShopDataOptions {
  currentUser?: any;
}

interface ShopData {
  items: ShopItem[];
  collections: ShopCollection[];
  heroCollection: ShopCollection | null;
  balance: ShopBalance;
  inventory: ShopItem[];
  wishlist: ShopItem[];
}

const EMPTY_BALANCE: ShopBalance = { dew: 0, currencyCode: 'IDR' };

const EMPTY_DATA: ShopData = {
  items: [],
  collections: [],
  heroCollection: null,
  balance: EMPTY_BALANCE,
  inventory: [],
  wishlist: [],
};

let lastShopUserId: string | null = null;

function updateShopCache<K extends keyof ShopData>(
  queryClient: QueryClient,
  queryKey: readonly unknown[],
  field: K,
  updater: ShopData[K] | ((prev: ShopData[K]) => ShopData[K]),
): void {
  queryClient.setQueryData<ShopData>(queryKey, (prev) => {
    const current = prev ?? EMPTY_DATA;
    const value =
      typeof updater === 'function'
        ? (updater as (prev: ShopData[K]) => ShopData[K])(current[field])
        : updater;

    return { ...current, [field]: value };
  });
}

export function useShopData({ currentUser }: UseShopDataOptions) {
  const queryClient = useQueryClient();
  const isAuth = Boolean(currentUser && (currentUser.id || currentUser.email));
  const userId = currentUser?.id ?? null;
  const shopKey = ['shop-data', userId ?? 'anon'] as const;

  useEffect(() => {
    if (lastShopUserId !== userId) {
      resetShopUserCache();
      lastShopUserId = userId;
    }
  }, [userId]);

  const shopQuery = useQuery({
    queryKey: shopKey,
    queryFn: async (): Promise<ShopData> => {
      const [allItems, featuredRes, userBal, userInv, userWish] = await Promise.all([
        shopApi.getItems(),
        shopApi.getFeatured(),
        isAuth ? shopApi.getBalance() : Promise.resolve(EMPTY_BALANCE),
        isAuth ? shopApi.getInventory() : Promise.resolve([]),
        isAuth ? shopApi.getWishlist() : Promise.resolve([]),
      ]);

      return {
        items: Array.isArray(allItems) ? allItems : [],
        collections: featuredRes?.heroCollection ? featuredRes.collections || [] : [],
        heroCollection: featuredRes?.heroCollection ?? null,
        balance:
          userBal && typeof (userBal as any).dew === 'number'
            ? (userBal as ShopBalance)
            : EMPTY_BALANCE,
        inventory: Array.isArray(userInv) ? userInv : [],
        wishlist: Array.isArray(userWish) ? userWish : [],
      };
    },
  });

  const appsQuery = useQuery({
    queryKey: ['shop-apps'],
    queryFn: async (): Promise<AppShopEntry[]> => {
      const apps = await antAppsApi.getApps();
      return Array.isArray(apps) && apps.length > 0 ? mapAppsToShopItems(apps) : APP_SHOPS_ITEMS;
    },
    initialData: APP_SHOPS_ITEMS,
  });

  const data = shopQuery.data ?? EMPTY_DATA;
  const { refetch } = shopQuery;

  useEffect(() => {
    const handleBalanceChanged = (e: any) => {
      if (e.detail) {
        updateShopCache(queryClient, ['shop-data', userId ?? 'anon'], 'balance', e.detail);
      } else if (currentUser) {
        void refetch();
      }
    };

    window.addEventListener('anticeil_balance_changed', handleBalanceChanged);
    return () => window.removeEventListener('anticeil_balance_changed', handleBalanceChanged);
  }, [userId, currentUser, queryClient, refetch]);

  const ownedItemIds = useMemo(() => new Set(data.inventory.map((i) => i.id)), [data.inventory]);

  const wishlistedItemIds = useMemo(() => {
    if (!currentUser) return new Set<string>();
    return new Set(data.wishlist.map((i) => i.id));
  }, [currentUser, data.wishlist]);

  return {
    items: data.items,
    setItems: (updater: ShopItem[] | ((prev: ShopItem[]) => ShopItem[])) =>
      updateShopCache(queryClient, shopKey, 'items', updater),
    appShops: appsQuery.data ?? APP_SHOPS_ITEMS,
    collections: data.collections,
    heroCollection: data.heroCollection,
    balance: data.balance,
    setBalance: (updater: ShopBalance | ((prev: ShopBalance) => ShopBalance)) =>
      updateShopCache(queryClient, shopKey, 'balance', updater),
    inventory: data.inventory,
    setInventory: (updater: ShopItem[] | ((prev: ShopItem[]) => ShopItem[])) =>
      updateShopCache(queryClient, shopKey, 'inventory', updater),
    wishlist: data.wishlist,
    setWishlist: (updater: ShopItem[] | ((prev: ShopItem[]) => ShopItem[])) =>
      updateShopCache(queryClient, shopKey, 'wishlist', updater),
    isLoading: shopQuery.isLoading,
    ownedItemIds,
    wishlistedItemIds,
  };
}
