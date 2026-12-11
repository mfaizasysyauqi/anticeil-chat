import { useState } from 'react';
import { useTranslation } from '@/core/i18n/index';
import { isOfficialDeveloperUser } from '@/shared/utils/index';
import type { ShopItem } from '@/features/shop/data/datasources/shop-api';
import type { ShopExtraMediaSlot } from '@/features/shop/data/shop-form-defaults';
import { useShopTabs } from '@/features/shop/presentation/hooks/use-shop-tabs';
import { useShopData } from '@/features/shop/presentation/hooks/use-shop-data';
import { useShopFilters } from '@/features/shop/presentation/hooks/use-shop-filters';
import { useShopAdmin } from '@/features/shop/presentation/hooks/use-shop-admin';
import { useShopPurchase } from '@/features/shop/presentation/hooks/use-shop-purchase';

export type { ShopExtraMediaSlot };

export interface UseShopViewOptions {
  currentUser?: any;
  requireAuth?: (action: () => void, title?: string, desc?: string) => void;
}

export function useShopView({ currentUser, requireAuth }: UseShopViewOptions) {
  const { t } = useTranslation();
  const tabs = useShopTabs();
  const data = useShopData({ currentUser });
  const [activeModalItem, setActiveModalItem] = useState<ShopItem | null>(null);
  const [isWishlistDrawerOpen, setIsWishlistDrawerOpen] = useState(false);
  const isAdmin = isOfficialDeveloperUser(currentUser);

  const filters = useShopFilters({
    items: data.items,
    activeTab: tabs.activeTab,
    browseCategory: tabs.browseCategory,
    selectedApp: tabs.selectedApp,
    appShops: data.appShops,
    searchQuery: tabs.searchQuery,
    setActiveTab: tabs.setActiveTab,
    setBrowseCategory: tabs.setBrowseCategory,
  });

  const admin = useShopAdmin({
    currentUser,
    requireAuth,
    isAdmin,
    activeModalItem,
    setActiveModalItem,
    setItems: data.setItems,
  });

  const purchase = useShopPurchase({
    currentUser,
    requireAuth,
    setWishlist: data.setWishlist,
    setInventory: data.setInventory,
    setBalance: data.setBalance,
    setActiveModalItem,
  });

  const handleShowAllCatalog = () => {
    tabs.setActiveTab('all');
    tabs.setBrowseCategory(null);
    tabs.setSelectedApp(null);
    tabs.setSearchQuery('');
    filters.handleResetFilters();
    filters.setIsFilterDrawerOpen(false);
    tabs.setIsBrowseOpen(false);
    tabs.setIsMoreOpen(false);
  };

  const handleOpenItemDetail = (item: ShopItem) => {
    if (!currentUser && requireAuth) {
      requireAuth(
        () => handleOpenItemDetail(item),
        t('Buka Detail Produk'),
        t('Masuk ke Anticeil untuk melihat dan membeli item di Shop.'),
      );
      return;
    }
    setActiveModalItem(item);
  };

  return {
    activeTab: tabs.activeTab,
    setActiveTab: tabs.setActiveTab,
    isBrowseOpen: tabs.isBrowseOpen,
    setIsBrowseOpen: tabs.setIsBrowseOpen,
    isAppShopsOpen: tabs.isAppShopsOpen,
    setIsAppShopsOpen: tabs.setIsAppShopsOpen,
    browseCategory: tabs.browseCategory,
    setBrowseCategory: tabs.setBrowseCategory,
    selectedApp: tabs.selectedApp,
    setSelectedApp: tabs.setSelectedApp,
    searchQuery: tabs.searchQuery,
    setSearchQuery: tabs.setSearchQuery,
    isMoreOpen: tabs.isMoreOpen,
    setIsMoreOpen: tabs.setIsMoreOpen,
    expandedMoreSubmenu: tabs.expandedMoreSubmenu,
    setExpandedMoreSubmenu: tabs.setExpandedMoreSubmenu,
    tabsContainerRef: tabs.tabsContainerRef,
    showAppShops: tabs.showAppShops,
    showDewShop: tabs.showDewShop,
    showBrowse: tabs.showBrowse,
    hasOverflow: tabs.hasOverflow,
    isMoreActive: tabs.isMoreActive,
    items: data.items,
    collections: data.collections,
    heroCollection: data.heroCollection,
    balance: data.balance,
    inventory: data.inventory,
    wishlist: data.wishlist,
    isLoading: data.isLoading,
    activeModalItem,
    setActiveModalItem,
    isPurchasing: purchase.isPurchasing,
    isEquipping: purchase.isEquipping,
    isWishlistDrawerOpen,
    setIsWishlistDrawerOpen,
    isAddProductOpen: admin.isAddProductOpen,
    setIsAddProductOpen: admin.setIsAddProductOpen,
    editingProduct: admin.editingProduct,
    isCreatingProduct: admin.isCreatingProduct,
    productImageFile: admin.productImageFile,
    productImagePreview: admin.productImagePreview,
    extraMediaFiles: admin.extraMediaFiles,
    extraMediaPreviews: admin.extraMediaPreviews,
    productFileInputRef: admin.productFileInputRef,
    newProductForm: admin.newProductForm,
    setNewProductForm: admin.setNewProductForm,
    isAdmin,
    ownedItemIds: data.ownedItemIds,
    wishlistedItemIds: data.wishlistedItemIds,
    isFilterDrawerOpen: filters.isFilterDrawerOpen,
    setIsFilterDrawerOpen: filters.setIsFilterDrawerOpen,
    sortBy: filters.sortBy,
    setSortBy: filters.setSortBy,
    selectedTypes: filters.selectedTypes,
    setSelectedTypes: filters.setSelectedTypes,
    showOnlyDew: filters.showOnlyDew,
    setShowOnlyDew: filters.setShowOnlyDew,
    showOnlyFeatured: filters.showOnlyFeatured,
    setShowOnlyFeatured: filters.setShowOnlyFeatured,
    showOnlyDiscount: filters.showOnlyDiscount,
    setShowOnlyDiscount: filters.setShowOnlyDiscount,
    selectedColor: filters.selectedColor,
    setSelectedColor: filters.setSelectedColor,
    selectedThemes: filters.selectedThemes,
    setSelectedThemes: filters.setSelectedThemes,
    activeFilterCount: filters.activeFilterCount,
    filteredItems: filters.filteredItems,
    toggleType: filters.toggleType,
    toggleTheme: filters.toggleTheme,
    toggleColor: filters.toggleColor,
    handleResetFilters: filters.handleResetFilters,
    handleShowAllCatalog,
    handleOpenCreateProduct: admin.handleOpenCreateProduct,
    handleOpenEditProduct: admin.handleOpenEditProduct,
    handleProductFileChange: admin.handleProductFileChange,
    handleRemoveProductImage: admin.handleRemoveProductImage,
    handleExtraMediaFileChange: admin.handleExtraMediaFileChange,
    handleRemoveExtraMedia: admin.handleRemoveExtraMedia,
    handleToggleWishlist: purchase.handleToggleWishlist,
    handlePurchase: purchase.handlePurchase,
    handleEquip: purchase.handleEquip,
    handleSaveProduct: admin.handleSaveProduct,
    handleDeleteProduct: admin.handleDeleteProduct,
    handleOpenItemDetail,
    appShops: data.appShops,
  };
}

export type ShopViewState = ReturnType<typeof useShopView>;
