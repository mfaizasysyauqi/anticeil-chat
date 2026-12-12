import { useState, useEffect, useLayoutEffect, useCallback, useRef, useMemo } from 'react';
import { shopNavigation, type ShopTab } from '@/shared/utils/shop-navigation';

export function useShopTabs() {
  const initialDeepLink = useMemo(() => shopNavigation.resolveDeepLink(getCurrentSearch()), []);
  const [activeTab, setActiveTab] = useState<ShopTab>(
    initialDeepLink.app ? 'app_shops' : initialDeepLink.category ? 'browse' : initialDeepLink.tab ?? 'featured',
  );
  const [isBrowseOpen, setIsBrowseOpen] = useState(false);
  const [isAppShopsOpen, setIsAppShopsOpen] = useState(false);
  const [browseCategory, setBrowseCategory] = useState<string | null>(initialDeepLink.category);
  const [selectedApp, setSelectedApp] = useState<string | null>(initialDeepLink.app?.name ?? null);
  const [searchQuery, setSearchQuery] = useState(initialDeepLink.app?.query ?? '');
  const [isMoreOpen, setIsMoreOpen] = useState(false);
  const [expandedMoreSubmenu, setExpandedMoreSubmenu] = useState<'browse' | 'app_shops' | null>(null);

  const tabsContainerRef = useRef<HTMLDivElement | null>(null);
  const tabWidthsRef = useRef<{ [key: string]: number }>({
    featured: 78,
    browse: 88,
    dew: 88,
    app_shops: 110,
    more: 74,
  });
  const [collapsedCount, setCollapsedCount] = useState<number>(0);

  const updateTabsLayout = useCallback(() => {
    const el = tabsContainerRef.current;
    if (!el) return;

    const children = Array.from(el.children) as HTMLElement[];
    for (const child of children) {
      const tabId = child.getAttribute('data-tab-id');
      if (tabId && child.offsetWidth > 0) {
        tabWidthsRef.current[tabId] = child.offsetWidth;
      }
    }

    const availableWidth = el.clientWidth;
    if (availableWidth <= 0) return;

    const gap = 4;
    const hysteresis = 4;
    const wFeatured = tabWidthsRef.current.featured || 78;
    const wBrowse = tabWidthsRef.current.browse || 88;
    const wDew = tabWidthsRef.current.dew || 88;
    const wAppShops = tabWidthsRef.current.app_shops || 110;
    const wMore = tabWidthsRef.current.more || 74;

    const widthAll = wFeatured + gap + wBrowse + gap + wDew + gap + wAppShops + hysteresis;
    const widthKeepAppShops = wFeatured + gap + wBrowse + gap + wAppShops + gap + wMore + hysteresis;
    const widthKeepAppShopsOnly = wFeatured + gap + wAppShops + gap + wMore + hysteresis;

    let targetCollapsed = 0;
    if (availableWidth >= widthAll) {
      targetCollapsed = 0;
    } else if (availableWidth >= widthKeepAppShops) {
      targetCollapsed = 1;
    } else if (availableWidth >= widthKeepAppShopsOnly) {
      targetCollapsed = 2;
    } else {
      targetCollapsed = 3;
    }

    setCollapsedCount(targetCollapsed);
  }, []);

  useEffect(() => {
    const el = tabsContainerRef.current;
    if (!el) return;
    updateTabsLayout();

    const observer = new ResizeObserver(() => {
      updateTabsLayout();
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [updateTabsLayout]);

  useLayoutEffect(() => {
    const el = tabsContainerRef.current;
    if (!el) return;
    if (el.scrollWidth > el.clientWidth + 1 && collapsedCount < 3) {
      setCollapsedCount((prev) => Math.min(3, prev + 1));
    }
  });

  useEffect(() => {
    const handleShopNavigate = () => {
      const deepLink = shopNavigation.resolveDeepLink(getCurrentSearch());
      if (deepLink.app) {
        setActiveTab('app_shops');
        setSelectedApp(deepLink.app.name);
        setSearchQuery(deepLink.app.query);
        return;
      }
      if (deepLink.category) {
        setActiveTab('browse');
        setBrowseCategory(deepLink.category);
        setSearchQuery('');
        return;
      }
      setActiveTab(deepLink.tab ?? 'featured');
      setBrowseCategory(null);
      setSelectedApp(null);
      setSearchQuery('');
    };
    window.addEventListener('anticeil:shop-navigate', handleShopNavigate);
    return () => window.removeEventListener('anticeil:shop-navigate', handleShopNavigate);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const search = shopNavigation.buildSearchParams({
      search: window.location.search,
      tab: activeTab,
      appId: activeTab === 'app_shops' ? shopNavigation.appIdForName(selectedApp) : null,
      category: activeTab === 'browse' ? browseCategory : null,
    });
    const nextUrl = `${window.location.pathname}${search ? `?${search}` : ''}`;
    const currentUrl = `${window.location.pathname}${window.location.search}`;
    if (nextUrl !== currentUrl) {
      window.history.replaceState(null, '', nextUrl);
    }
  }, [activeTab, selectedApp, browseCategory]);

  const showAppShops = collapsedCount < 3;
  const showBrowse = collapsedCount < 2;
  const showDewShop = collapsedCount < 1;
  const hasOverflow = collapsedCount > 0;

  const isMoreActive =
    (!showAppShops && activeTab === 'app_shops') ||
    (!showDewShop && activeTab === 'dew') ||
    (!showBrowse && (activeTab === 'browse' || activeTab === 'all'));

  return {
    activeTab,
    setActiveTab,
    isBrowseOpen,
    setIsBrowseOpen,
    isAppShopsOpen,
    setIsAppShopsOpen,
    browseCategory,
    setBrowseCategory,
    selectedApp,
    setSelectedApp,
    searchQuery,
    setSearchQuery,
    isMoreOpen,
    setIsMoreOpen,
    expandedMoreSubmenu,
    setExpandedMoreSubmenu,
    tabsContainerRef,
    showAppShops,
    showDewShop,
    showBrowse,
    hasOverflow,
    isMoreActive,
  };
}

function getCurrentSearch(): string {
  return typeof window === 'undefined' ? '' : window.location.search;
}

