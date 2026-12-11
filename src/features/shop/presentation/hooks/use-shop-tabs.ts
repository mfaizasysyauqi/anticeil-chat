import { useState, useEffect, useLayoutEffect, useCallback, useRef } from 'react';

export function useShopTabs() {
  const [activeTab, setActiveTab] = useState<'featured' | 'browse' | 'dew' | 'app_shops' | 'all'>('featured');
  const [isBrowseOpen, setIsBrowseOpen] = useState(false);
  const [isAppShopsOpen, setIsAppShopsOpen] = useState(false);
  const [browseCategory, setBrowseCategory] = useState<string | null>(null);
  const [selectedApp, setSelectedApp] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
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
    const width3PlusMore = wFeatured + gap + wBrowse + gap + wDew + gap + wMore + hysteresis;
    const width2PlusMore = wFeatured + gap + wBrowse + gap + wMore + hysteresis;

    let targetCollapsed = 0;
    if (availableWidth >= widthAll) {
      targetCollapsed = 0;
    } else if (availableWidth >= width3PlusMore) {
      targetCollapsed = 1;
    } else if (availableWidth >= width2PlusMore) {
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

  const showAppShops = collapsedCount < 1;
  const showDewShop = collapsedCount < 2;
  const showBrowse = collapsedCount < 3;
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
