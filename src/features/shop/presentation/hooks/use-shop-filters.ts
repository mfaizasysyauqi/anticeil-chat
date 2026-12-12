import { useState, useEffect, useMemo } from 'react';
import type { ShopItem } from '@/shared/api/shop/shop-api';
import { COLOR_OPTIONS, THEME_OPTIONS } from '@/shared/contracts/shop/shop-constants';
import { shopNavigation } from '@/shared/utils/shop-navigation';

export interface UseShopFiltersOptions {
  items: ShopItem[];
  activeTab: 'featured' | 'browse' | 'dew' | 'app_shops' | 'all';
  browseCategory: string | null;
  selectedApp: string | null;
  appShops: Array<{ name: string; query?: string }>;
  searchQuery: string;
  setActiveTab: (tab: 'featured' | 'browse' | 'dew' | 'app_shops' | 'all') => void;
  setBrowseCategory: (category: string | null) => void;
}

export function useShopFilters({
  items,
  activeTab,
  browseCategory,
  selectedApp,
  appShops,
  searchQuery,
  setActiveTab,
  setBrowseCategory,
}: UseShopFiltersOptions) {
  const [isFilterDrawerOpen, setIsFilterDrawerOpen] = useState(false);
  const [sortBy, setSortBy] = useState<'recent' | 'price_asc' | 'price_desc' | 'name_asc'>('recent');
  const [selectedTypes, setSelectedTypes] = useState<string[]>(() => {
    const category = shopNavigation.resolveDeepLink(
      typeof window === 'undefined' ? '' : window.location.search,
    ).category;
    return category ? [category] : [];
  });
  const [showOnlyDew, setShowOnlyDew] = useState(false);
  const [showOnlyFeatured, setShowOnlyFeatured] = useState(false);
  const [showOnlyDiscount, setShowOnlyDiscount] = useState(false);
  const [selectedColor, setSelectedColor] = useState<string | null>(null);
  const [selectedThemes, setSelectedThemes] = useState<string[]>([]);

  useEffect(() => {
    const handleCategoryEvent = (e: any) => {
      const cat = typeof e.detail === 'string' ? e.detail : e.detail?.category;
      if (cat) {
        setActiveTab('browse');
        setBrowseCategory(cat);
        setSelectedTypes([cat]);
      }
    };
    window.addEventListener('anticeil:shop-category', handleCategoryEvent);
    return () => window.removeEventListener('anticeil:shop-category', handleCategoryEvent);
  }, []);

  const toggleType = (typeId: string) => {
    setSelectedTypes((prev) =>
      prev.includes(typeId) ? prev.filter((item) => item !== typeId) : [...prev, typeId]
    );
  };

  const toggleTheme = (themeId: string) => {
    setSelectedThemes((prev) =>
      prev.includes(themeId) ? prev.filter((item) => item !== themeId) : [...prev, themeId]
    );
  };

  const toggleColor = (colorId: string) => {
    setSelectedColor((prev) => (prev === colorId ? null : colorId));
  };

  const activeFilterCount = useMemo(() => {
    let count = selectedTypes.length + selectedThemes.length;
    if (showOnlyDew) count += 1;
    if (showOnlyFeatured) count += 1;
    if (showOnlyDiscount) count += 1;
    if (selectedColor) count += 1;
    return count;
  }, [selectedTypes, showOnlyDew, showOnlyFeatured, showOnlyDiscount, selectedColor, selectedThemes]);

  const handleResetFilters = () => {
    setSelectedTypes([]);
    setShowOnlyDew(false);
    setShowOnlyFeatured(false);
    setShowOnlyDiscount(false);
    setSelectedColor(null);
    setSelectedThemes([]);
  };

  const filteredItems = useMemo(() => {
    let list = [...items];

    if (activeTab === 'dew') {
      list = list.filter((i) => i.allowDew !== false && (i.priceDew ?? i.priceOrbs ?? 0) > 0);
    } else if (activeTab === 'featured') {
      list = list.filter((i) => i.featured);
    } else if (activeTab === 'app_shops' && selectedApp) {
      const targetApp = appShops.find((a) => a.name === selectedApp);
      const q = (targetApp?.query || selectedApp).toLowerCase();
      list = list.filter(
        (i) =>
          i.collection?.toLowerCase().includes(q) ||
          i.name?.toLowerCase().includes(q) ||
          i.description?.toLowerCase().includes(q)
      );
    } else if (activeTab === 'browse' && browseCategory && browseCategory !== 'all') {
      if (browseCategory === 'collabs') {
        list = list.filter((i) => i.featured || i.collection?.toLowerCase().includes('anticeil'));
      } else {
        list = list.filter((i) => i.category === browseCategory);
      }
    }

    if (selectedTypes.length > 0) {
      list = list.filter((i) => selectedTypes.includes(i.category));
    }
    if (showOnlyDew) {
      list = list.filter((i) => i.allowDew !== false && (i.priceDew ?? i.priceOrbs ?? 0) > 0);
    }
    if (showOnlyFeatured) {
      list = list.filter((i) => Boolean(i.featured));
    }
    if (showOnlyDiscount) {
      list = list.filter((i) =>
        Boolean(
          (i.discountPercent && i.discountPercent > 0) ||
            i.badge?.toLowerCase().includes('diskon') ||
            i.badge?.toLowerCase().includes('promo')
        )
      );
    }
    if (selectedColor) {
      const colorOpt = COLOR_OPTIONS.find((c) => c.id === selectedColor);
      if (colorOpt) {
        list = list.filter((i) => {
          const text = `${i.name} ${i.description} ${i.collection} ${i.badge || ''}`.toLowerCase();
          return colorOpt.keywords.some((kw) => text.includes(kw));
        });
      }
    }
    if (selectedThemes.length > 0) {
      list = list.filter((i) => {
        const text = `${i.name} ${i.description} ${i.collection} ${i.badge || ''}`.toLowerCase();
        return selectedThemes.some((themeId) => {
          const themeOpt = THEME_OPTIONS.find((opt) => opt.id === themeId);
          return themeOpt ? themeOpt.keywords.some((kw) => text.includes(kw)) : false;
        });
      });
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(
        (i) =>
          i.name?.toLowerCase().includes(q) ||
          i.description?.toLowerCase().includes(q) ||
          i.collection?.toLowerCase().includes(q)
      );
    }
    if (sortBy === 'price_asc') {
      list.sort((a, b) => (a.priceIdr || (a.priceDew || 0) * 250) - (b.priceIdr || (b.priceDew || 0) * 250));
    } else if (sortBy === 'price_desc') {
      list.sort((a, b) => (b.priceIdr || (b.priceDew || 0) * 250) - (a.priceIdr || (a.priceDew || 0) * 250));
    } else if (sortBy === 'name_asc') {
      list.sort((a, b) => a.name.localeCompare(b.name));
    }

    return list;
  }, [
    items,
    activeTab,
    browseCategory,
    selectedApp,
    selectedTypes,
    setSelectedTypes,
    showOnlyDew,
    showOnlyFeatured,
    showOnlyDiscount,
    selectedColor,
    setSelectedColor,
    selectedThemes,
    setSelectedThemes,
    searchQuery,
    sortBy,
  ]);

  return {
    isFilterDrawerOpen,
    setIsFilterDrawerOpen,
    sortBy,
    setSortBy,
    selectedTypes,
    setSelectedTypes,
    showOnlyDew,
    setShowOnlyDew,
    showOnlyFeatured,
    setShowOnlyFeatured,
    showOnlyDiscount,
    setShowOnlyDiscount,
    selectedColor,
    setSelectedColor,
    selectedThemes,
    setSelectedThemes,
    activeFilterCount,
    filteredItems,
    toggleType,
    toggleTheme,
    toggleColor,
    handleResetFilters,
  };
}

