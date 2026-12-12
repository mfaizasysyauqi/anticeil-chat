import { APP_SHOPS_ITEMS, ITEM_TYPE_OPTIONS, type AppShopEntry } from '@/shared/contracts/shop/shop-constants';

const SHOP_TABS: ShopTab[] = ['featured', 'browse', 'dew', 'app_shops', 'all'];

function findAppShopEntry(appIdOrName: string): AppShopEntry | undefined {
  const normalized = appIdOrName.trim().toLowerCase();
  return APP_SHOPS_ITEMS.find(
    (app) => app.id.toLowerCase() === normalized || app.name.toLowerCase() === normalized,
  );
}

function isItemCategory(category: string): boolean {
  return ITEM_TYPE_OPTIONS.some((option) => option.id === category);
}

function resolveDeepLink(search: string): ShopDeepLinkState {
  const params = new URLSearchParams(search);
  const rawTab = params.get('tab');
  const tab = SHOP_TABS.find((value) => value === rawTab) ?? null;
  const rawApp = params.get('app');
  const app = rawApp ? findAppShopEntry(rawApp) ?? null : null;
  const rawCategory = params.get('category');
  const category = rawCategory && isItemCategory(rawCategory) ? rawCategory : null;
  return { tab, category, app };
}

function appIdForName(name: string | null): string | null {
  if (!name) return null;
  return APP_SHOPS_ITEMS.find((app) => app.name === name)?.id ?? null;
}

function buildSearchParams({ search, tab, appId, category }: BuildShopSearchParamsOptions): string {
  const params = new URLSearchParams(search);
  if (tab === 'featured') {
    params.delete('tab');
  } else {
    params.set('tab', tab);
  }
  if (appId) {
    params.set('app', appId);
  } else {
    params.delete('app');
  }
  if (tab === 'browse' && category && isItemCategory(category)) {
    params.set('category', category);
  } else {
    params.delete('category');
  }
  return params.toString();
}

function navigateToShop({ tab, app, category }: NavigateToShopOptions = {}): void {
  if (typeof window === 'undefined') return;
  const url = new URL(window.location.href);
  const appEntry = app ? findAppShopEntry(app) : undefined;
  const nextTab: ShopTab = appEntry ? 'app_shops' : category ? 'browse' : tab ?? 'featured';
  url.search = buildSearchParams({
    search: url.search,
    tab: nextTab,
    appId: appEntry?.id ?? null,
    category: category ?? null,
  });
  window.history.replaceState(null, '', url.pathname + url.search);
  if (category) {
    window.dispatchEvent(new CustomEvent('anticeil:shop-category', { detail: category }));
  }
  window.dispatchEvent(new CustomEvent('anticeil:shop-navigate'));
  window.dispatchEvent(new CustomEvent('anticeil:navigate-home', { detail: 'shop' }));
}

export const shopNavigation = {
  resolveDeepLink,
  appIdForName,
  buildSearchParams,
  navigateToShop,
};

export type ShopTab = 'featured' | 'browse' | 'dew' | 'app_shops' | 'all';

export interface ShopDeepLinkState {
  tab: ShopTab | null;
  category: string | null;
  app: AppShopEntry | null;
}

export interface BuildShopSearchParamsOptions {
  search: string;
  tab: ShopTab;
  appId: string | null;
  category: string | null;
}

export interface NavigateToShopOptions {
  tab?: ShopTab;
  app?: string;
  category?: string;
}
