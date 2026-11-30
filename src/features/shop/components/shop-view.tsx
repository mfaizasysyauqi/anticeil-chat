import React from 'react';
import {
  Heart,
  Sparkles,
  ChevronRight,
  ChevronDown,
  ShoppingBag,
  Store,
  Coins,
  Gem,
  Droplet,
  Target,
  Droplets,
  Check,
  Flame,
  ArrowRight,
  X,
  Loader2,
  Plus,
  Pencil,
  Trash2,
  Menu,
  SlidersHorizontal,
  RotateCcw,
  UploadCloud,
  Image as ImageIcon,
  Video,
  Crown,
  Gamepad2,
  Palette,
  User,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Separator } from '@/components/ui/separator';
import { ResponsiveSearchBar } from '@/components/ui/responsive-search-bar';
import { FilterToggleButton } from '@/components/ui/filter-toggle-button';
import { TopBarTabButton } from '@/components/ui/top-bar-tab-button';
import { TopBarActionButton, TopBarIconButton } from '@/components/ui/top-bar-action-button';
import { SidebarNavToggle } from '@/components/ui/sidebar-nav-toggle';
import { InboxPopover } from '@/features/inbox';
import { ShopEmptyState } from './shop-empty-state';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { AppFilterDrawer } from '@/components/ui/app-filter-drawer';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  FormDropdown,
} from '@/components/ui/select';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuLabel,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
} from '@/components/ui/dropdown-menu';
import {
  CHANNEL_HORIZONTAL_PADDING,
  CHANNEL_VERTICAL_PADDING,
  LAYOUT_PAGE_SPACING,
  TEXT_STYLES,
  BUTTON_STYLES,
  DIALOG_STYLES,
  SURFACE_STYLES,
  PageSectionHeader,
} from '@/lib/layout-constants';
import { cn } from '@/lib/utils';
import { useTranslation } from '@/core/i18n';
import { toast } from 'sonner';
import { uploadMediaToR2 } from '@/lib/upload';
import { shopApi, type ShopItem, type ShopCollection, type ShopBalance, FALLBACK_SHOP_ITEMS } from '../api/shop-api';
import { api } from '@/lib/api';
import { loadMidtransSnap } from '@/features/billing/api/subscriptions-api';
import {
  ITEM_TYPE_OPTIONS,
  COLOR_OPTIONS,
  THEME_OPTIONS,
  APP_SHOPS_ITEMS,
} from '../data/shop-constants';
import { ShopItemModal } from './shop-item-modal';
import { ShopWishlistModal } from './shop-wishlist-modal';
import { ShopAddProductModal } from './shop-add-product-modal';
import { ShopItemCard } from './shop-item-card';
import { ShopFilterContent } from './shop-filter-content';
import { useShopView } from '../hooks/use-shop-view';

export {
  ITEM_TYPE_OPTIONS,
  COLOR_OPTIONS,
  THEME_OPTIONS,
  APP_SHOPS_ITEMS,
};

export interface ShopViewProps {
  currentUser?: any;
  onOpenSidebar?: () => void;
  horizontalPadding?: string;
  verticalPadding?: string;
  onOpenProfile?: () => void;
  onNavigateSection?: (section: string) => void;
  requireAuth?: (action: () => void, title?: string, desc?: string) => void;
}

export function ShopView({
  currentUser,
  onOpenSidebar,
  horizontalPadding = CHANNEL_HORIZONTAL_PADDING,
  verticalPadding = CHANNEL_VERTICAL_PADDING,
  onOpenProfile,
  onNavigateSection,
  requireAuth,
}: ShopViewProps) {
  const { t } = useTranslation();
  const {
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
    items,
    collections,
    heroCollection,
    balance,
    wishlist,
    isLoading,
    activeModalItem,
    setActiveModalItem,
    isPurchasing,
    isEquipping,
    isWishlistDrawerOpen,
    setIsWishlistDrawerOpen,
    isAddProductOpen,
    setIsAddProductOpen,
    editingProduct,
    isCreatingProduct,
    productImageFile,
    productImagePreview,
    productFileInputRef,
    newProductForm,
    setNewProductForm,
    isAdmin,
    ownedItemIds,
    wishlistedItemIds,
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
    handleOpenCreateProduct,
    handleOpenEditProduct,
    handleProductFileChange,
    handleRemoveProductImage,
    handleTopupDew,
    handleToggleWishlist,
    handlePurchase,
    handleEquip,
    handleSaveProduct,
    handleDeleteProduct,
    handleOpenItemDetail,
  } = useShopView({ currentUser, requireAuth });

  return (
    <div className="flex-1 flex flex-col h-full min-h-0 bg-background overflow-hidden select-none">
      {/* ── 1. Reusable Top App Bar (h-12) 100% Consistent with Apps & Colonies ── */}
      <div
        className={cn(
          'sticky top-0 z-20 h-12 border-b border-sidebar-border flex items-center justify-between shrink-0 bg-background gap-2 overflow-hidden',
          horizontalPadding
        )}
      >
        <SidebarNavToggle onClick={onOpenSidebar} />

        {/* Tab Filter Pills: Responsive dynamic tabs container (overflowing tabs move to 'More' like Discord) */}
        <div ref={tabsContainerRef} className="flex-1 min-w-0 flex items-center gap-1 overflow-hidden touch-pan-x">
          {/* 1. Featured Tab */}
          <TopBarTabButton
            data-tab-id="featured"
            active={activeTab === 'featured'}
            onClick={() => {
              setActiveTab('featured');
              setBrowseCategory(null);
              setSelectedApp(null);
            }}
          >
            {t('Featured')}
          </TopBarTabButton>

          {/* 2. Browse Tab with Dropdown (Visible if width permits) */}
          {showBrowse && (
            <DropdownMenu open={isBrowseOpen} onOpenChange={setIsBrowseOpen}>
              <DropdownMenuTrigger asChild>
                <TopBarTabButton data-tab-id="browse" active={activeTab === 'browse' || activeTab === 'all'}>
                  <span>{t('Browse')}</span>
                  <ChevronDown
                    className={cn(
                      'w-3 h-3 transition-transform duration-200 opacity-70',
                      isBrowseOpen && 'rotate-180'
                    )}
                  />
                </TopBarTabButton>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-52 bg-card/95 backdrop-blur-md border-border text-foreground z-[160] p-1.5 space-y-0.5 shadow-2xl">
                <DropdownMenuItem
                  onClick={() => {
                    setActiveTab('browse');
                    setBrowseCategory('avatar_decoration');
                    setSelectedTypes(['avatar_decoration']);
                  }}
                  className="text-xs cursor-pointer py-1.5 px-2.5 font-medium rounded-md hover:bg-muted"
                >
                  {t('Avatar Decorations')}
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => {
                    setActiveTab('browse');
                    setBrowseCategory('nameplate');
                    setSelectedTypes(['nameplate']);
                  }}
                  className="text-xs cursor-pointer py-1.5 px-2.5 font-medium rounded-md hover:bg-muted"
                >
                  {t('Nameplates')}
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => {
                    setActiveTab('browse');
                    setBrowseCategory('profile_effect');
                    setSelectedTypes(['profile_effect']);
                  }}
                  className="text-xs cursor-pointer py-1.5 px-2.5 font-medium rounded-md hover:bg-muted"
                >
                  {t('Profile Effects')}
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => {
                    setActiveTab('browse');
                    setBrowseCategory('profile_frame');
                    setSelectedTypes(['profile_frame']);
                  }}
                  className="text-xs cursor-pointer py-1.5 px-2.5 font-medium rounded-md hover:bg-muted"
                >
                  {t('Profile Frames')}
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => {
                    setActiveTab('browse');
                    setBrowseCategory('bundle');
                    setSelectedTypes(['bundle']);
                  }}
                  className="text-xs cursor-pointer py-1.5 px-2.5 font-medium rounded-md hover:bg-muted"
                >
                  {t('Bundles')}
                </DropdownMenuItem>
                <DropdownMenuSeparator className="bg-border/60 my-1" />
                <DropdownMenuItem
                  onClick={() => {
                    setActiveTab('browse');
                    setBrowseCategory('collabs');
                    setShowOnlyFeatured(true);
                  }}
                  className="text-xs cursor-pointer py-1.5 px-2.5 font-medium rounded-md hover:bg-muted"
                >
                  {t('Collabs')}
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => {
                    setActiveTab('all');
                    setBrowseCategory(null);
                    setSelectedTypes([]);
                  }}
                  className="text-xs cursor-pointer py-1.5 px-2.5 font-semibold text-primary rounded-md hover:bg-primary/10"
                >
                  {t('Shop All')}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}

          {/* 3. Dew Shop Tab (Visible if width permits) */}
          {showDewShop && (
            <TopBarTabButton
              data-tab-id="dew"
              active={activeTab === 'dew'}
              onClick={() => {
                setActiveTab('dew');
                setBrowseCategory(null);
                setSelectedApp(null);
              }}
            >
              <span className={cn(activeTab === 'dew' && 'text-cyan-400')}>{t('Dew Shop')}</span>
            </TopBarTabButton>
          )}

          {/* 4. App Shops Tab with Dropdown (Visible if width permits) */}
          {showAppShops && (
            <DropdownMenu open={isAppShopsOpen} onOpenChange={setIsAppShopsOpen}>
              <DropdownMenuTrigger asChild>
                <TopBarTabButton data-tab-id="app_shops" active={activeTab === 'app_shops'}>
                  <span>{selectedApp ? `${selectedApp}` : t('App Shops')}</span>
                  <ChevronDown
                    className={cn(
                      'w-3 h-3 transition-transform duration-200 opacity-70',
                      isAppShopsOpen && 'rotate-180'
                    )}
                  />
                </TopBarTabButton>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-72 sm:w-80 bg-card/95 backdrop-blur-md border-border text-foreground z-[160] p-1.5 space-y-1 shadow-2xl">
                <DropdownMenuLabel className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider px-2 py-1">
                  {t('Aplikasi & Aktivitas Anticeil')}
                </DropdownMenuLabel>
                {APP_SHOPS_ITEMS.map((app) => (
                  <DropdownMenuItem
                    key={app.id}
                    onClick={() => {
                      setActiveTab('app_shops');
                      setSelectedApp(app.name);
                      setSearchQuery(app.query);
                    }}
                    className="flex items-center gap-2.5 px-2 py-1.5 text-xs rounded-md cursor-pointer hover:bg-muted font-medium transition-colors"
                  >
                    <div className={cn('size-6 rounded-md border flex items-center justify-center text-xs shrink-0 shadow-xs p-1', app.iconBg)}>
                      <app.icon className="w-3.5 h-3.5 shrink-0" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="truncate text-xs font-semibold text-foreground">{app.name}</div>
                    </div>
                    <span className={cn('text-[9px] font-bold px-1.5 py-0.5 rounded border shrink-0', app.tagColor)}>
                      {app.tag}
                    </span>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          )}

          {/* 5. More Tab with Dropdown (Discord-style: displayed when tabs overflow) */}
          {hasOverflow && (
            <DropdownMenu
              open={isMoreOpen}
              onOpenChange={(open) => {
                setIsMoreOpen(open);
                if (!open) setExpandedMoreSubmenu(null);
              }}
            >
              <DropdownMenuTrigger asChild>
                <TopBarTabButton data-tab-id="more" active={isMoreActive}>
                  <span>{t('More')}</span>
                  <ChevronDown
                    className={cn(
                      'w-3 h-3 transition-transform duration-200 opacity-70',
                      isMoreOpen && 'rotate-180'
                    )}
                  />
                </TopBarTabButton>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="start"
                className="w-64 max-w-[calc(100vw-24px)] max-h-[80vh] overflow-y-auto custom-scrollbar bg-card/95 backdrop-blur-md border border-border text-foreground z-[160] p-1.5 space-y-1 shadow-2xl rounded-xl"
              >
                {/* A. Collapsed Browse Submenu (Accordion to prevent mobile flyout horizontal overflow) */}
                {!showBrowse && (
                  <div className="space-y-0.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setExpandedMoreSubmenu((prev) => (prev === 'browse' ? null : 'browse'));
                      }}
                      className={cn(
                        'w-full flex items-center justify-between text-xs cursor-pointer py-1.5 px-2.5 font-medium rounded-md hover:bg-muted transition-colors text-left',
                        (activeTab === 'browse' || activeTab === 'all') && 'text-primary font-bold bg-primary/10'
                      )}
                    >
                      <span>{t('Browse')}</span>
                      <ChevronDown
                        className={cn(
                          'w-3.5 h-3.5 transition-transform duration-200 opacity-70',
                          expandedMoreSubmenu === 'browse' && 'rotate-180'
                        )}
                      />
                    </button>
                    {expandedMoreSubmenu === 'browse' && (
                      <div className="pl-2 pr-1 py-1 space-y-0.5 border-l-2 border-primary/30 ml-2 my-0.5">
                        <DropdownMenuItem
                          onClick={() => {
                            setActiveTab('browse');
                            setBrowseCategory('avatar_decoration');
                            setSelectedTypes(['avatar_decoration']);
                            setIsMoreOpen(false);
                          }}
                          className="text-xs cursor-pointer py-1.5 px-2.5 font-medium rounded-md hover:bg-muted"
                        >
                          {t('Avatar Decorations')}
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => {
                            setActiveTab('browse');
                            setBrowseCategory('nameplate');
                            setSelectedTypes(['nameplate']);
                            setIsMoreOpen(false);
                          }}
                          className="text-xs cursor-pointer py-1.5 px-2.5 font-medium rounded-md hover:bg-muted"
                        >
                          {t('Nameplates')}
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => {
                            setActiveTab('browse');
                            setBrowseCategory('profile_effect');
                            setSelectedTypes(['profile_effect']);
                            setIsMoreOpen(false);
                          }}
                          className="text-xs cursor-pointer py-1.5 px-2.5 font-medium rounded-md hover:bg-muted"
                        >
                          {t('Profile Effects')}
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => {
                            setActiveTab('browse');
                            setBrowseCategory('profile_frame');
                            setSelectedTypes(['profile_frame']);
                            setIsMoreOpen(false);
                          }}
                          className="text-xs cursor-pointer py-1.5 px-2.5 font-medium rounded-md hover:bg-muted"
                        >
                          {t('Profile Frames')}
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => {
                            setActiveTab('browse');
                            setBrowseCategory('bundle');
                            setSelectedTypes(['bundle']);
                            setIsMoreOpen(false);
                          }}
                          className="text-xs cursor-pointer py-1.5 px-2.5 font-medium rounded-md hover:bg-muted"
                        >
                          {t('Bundles')}
                        </DropdownMenuItem>
                        <DropdownMenuSeparator className="bg-border/60 my-1" />
                        <DropdownMenuItem
                          onClick={() => {
                            setActiveTab('browse');
                            setBrowseCategory('collabs');
                            setShowOnlyFeatured(true);
                            setIsMoreOpen(false);
                          }}
                          className="text-xs cursor-pointer py-1.5 px-2.5 font-medium rounded-md hover:bg-muted"
                        >
                          {t('Collabs')}
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => {
                            setActiveTab('all');
                            setBrowseCategory(null);
                            setSelectedTypes([]);
                            setIsMoreOpen(false);
                          }}
                          className="text-xs cursor-pointer py-1.5 px-2.5 font-semibold text-primary rounded-md hover:bg-primary/10"
                        >
                          {t('Shop All')}
                        </DropdownMenuItem>
                      </div>
                    )}
                  </div>
                )}

                {/* B. Collapsed Dew Shop */}
                {!showDewShop && (
                  <DropdownMenuItem
                    onClick={() => {
                      setActiveTab('dew');
                      setBrowseCategory(null);
                      setSelectedApp(null);
                      setIsMoreOpen(false);
                    }}
                    className={cn(
                      'text-xs cursor-pointer py-1.5 px-2.5 font-medium rounded-md hover:bg-muted flex items-center justify-between',
                      activeTab === 'dew' && 'text-cyan-400 font-bold bg-cyan-500/10'
                    )}
                  >
                    <div className="flex items-center gap-1.5">
                      <Droplet className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                      <span>{t('Dew Shop')}</span>
                    </div>
                  </DropdownMenuItem>
                )}

                {/* C. Collapsed App Shops Submenu (Accordion to prevent mobile flyout horizontal overflow) */}
                {!showAppShops && (
                  <div className="space-y-0.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setExpandedMoreSubmenu((prev) => (prev === 'app_shops' ? null : 'app_shops'));
                      }}
                      className={cn(
                        'w-full flex items-center justify-between text-xs cursor-pointer py-1.5 px-2.5 font-medium rounded-md hover:bg-muted transition-colors text-left',
                        activeTab === 'app_shops' && 'text-primary font-bold bg-primary/10'
                      )}
                    >
                      <span>{selectedApp ? `${selectedApp}` : t('App Shops')}</span>
                      <ChevronDown
                        className={cn(
                          'w-3.5 h-3.5 transition-transform duration-200 opacity-70',
                          expandedMoreSubmenu === 'app_shops' && 'rotate-180'
                        )}
                      />
                    </button>
                    {expandedMoreSubmenu === 'app_shops' && (
                      <div className="pl-2 pr-1 py-1 space-y-0.5 border-l-2 border-primary/30 ml-2 my-0.5">
                        <div className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider px-2 py-1">
                          {t('Aplikasi & Aktivitas Anticeil')}
                        </div>
                        {APP_SHOPS_ITEMS.map((app) => (
                          <DropdownMenuItem
                            key={app.id}
                            onClick={() => {
                              setActiveTab('app_shops');
                              setSelectedApp(app.name);
                              setSearchQuery(app.query);
                              setIsMoreOpen(false);
                            }}
                            className="flex items-center gap-2.5 px-2 py-1.5 text-xs rounded-md cursor-pointer hover:bg-muted font-medium transition-colors"
                          >
                            <div className={cn('size-6 rounded-md border flex items-center justify-center text-xs shrink-0 shadow-xs p-1', app.iconBg)}>
                              <app.icon className="w-3.5 h-3.5 shrink-0" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="truncate text-xs font-semibold text-foreground">{app.name}</div>
                            </div>
                            <span className={cn('text-[9px] font-bold px-1.5 py-0.5 rounded border shrink-0', app.tagColor)}>
                              {app.tag}
                            </span>
                          </DropdownMenuItem>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>

        {/* Right side: Wishlist, Currency Balance, Search (Far Right) */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Wishlist Button */}
          <TopBarIconButton
            onClick={() => setIsWishlistDrawerOpen(true)}
            title={t('Wishlist Anda')}
            aria-label={t('Wishlist Anda')}
          >
            <Heart className={cn('w-4 h-4', currentUser && wishlist.length > 0 && 'text-pink-500 fill-pink-500')} />
            {Boolean(currentUser && wishlist.length > 0) && (
              <span className="absolute -top-1 -right-1 size-3.5 rounded-full bg-pink-500 text-white text-[8px] font-black flex items-center justify-center">
                {wishlist.length}
              </span>
            )}
          </TopBarIconButton>

          {/* Currency Pill with quick Top Up (Single Dew Currency) */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="h-7 px-2.5 rounded-md bg-muted/40 hover:bg-muted border border-border flex items-center gap-1.5 text-xs font-bold cursor-pointer transition-colors"
                title={t('Lihat & Tambah Saldo Dew')}
              >
                <div className="flex items-center gap-1.5 text-cyan-400">
                  <Droplet className="w-3.5 h-3.5 shrink-0" />
                  <span>{(balance?.dew ?? balance?.orbs ?? 0).toLocaleString()}</span>
                </div>
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56 bg-card border-border text-foreground z-[160] p-2 space-y-1 shadow-xl">
              <DropdownMenuLabel className="text-[11px] font-bold text-muted-foreground">
                {t('Saldo Dew Anda')}
              </DropdownMenuLabel>
              <div className="p-2.5 rounded-lg bg-muted/40 border border-border text-xs">
                <div className="flex justify-between items-center font-bold">
                  <span className="text-cyan-400 flex items-center gap-1.5">
                    <Droplet className="w-3.5 h-3.5 shrink-0" />
                    <span>{t('Saldo Dew:')}</span>
                  </span>
                  <span>{(balance?.dew ?? balance?.orbs ?? 0).toLocaleString()}</span>
                </div>
              </div>
              <div className="px-2.5 py-1 text-[11px] text-muted-foreground leading-relaxed">
                {t('Dew adalah mata uang F2P eksklusif yang hanya bisa didapatkan dari menyelesaikan Quests.')}
              </div>
              <DropdownMenuSeparator className="bg-border" />
              <DropdownMenuItem
                onClick={() => {
                  if (onNavigateSection) {
                    onNavigateSection('quests');
                  } else {
                    window.location.pathname = '/quests';
                  }
                }}
                className="text-xs cursor-pointer text-cyan-400 font-bold flex items-center justify-between"
              >
                <span>{t('Dapatkan Dew dari Quests')}</span>
                <Target className="w-3.5 h-3.5 shrink-0" />
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          {isAdmin && (
            <TopBarActionButton
              onClick={handleOpenCreateProduct}
              icon={<Plus className="w-3.5 h-3.5 stroke-[2.5]" />}
              label={t('Tambah Item')}
              iconOnlyTablet={true}
              title={t('Tambah Produk Baru ke Database Shop')}
              aria-label={t('Tambah Item')}
            />
          )}

          <ResponsiveSearchBar
            value={searchQuery}
            onChange={setSearchQuery}
            placeholder={t('Cari di shop...')}
            inputWidth="w-36 sm:w-44 md:w-48"
          />
        </div>
      </div>

      {/* ── 2. Main Scrollable Body + Desktop Filter Sidebar ── */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        <ScrollArea className="flex-1 min-h-0">
        <div className={cn(LAYOUT_PAGE_SPACING.BODY_HORIZONTAL, LAYOUT_PAGE_SPACING.SECTION_SPACING, verticalPadding)}>
          {/* Top Catalog Toolbar: PageSectionHeader */}
          <PageSectionHeader
            icon={ShoppingBag}
            title={t('Katalog')}
            count={filteredItems.length}
            countLabel={t('item')}
          >
            {/* Sort dropdown */}
            <Select value={sortBy} onValueChange={(val: any) => setSortBy(val)}>
              <SelectTrigger size="xs" className="w-auto min-w-[7.5rem] px-2.5 sm:px-3 h-7 rounded-md text-xs bg-muted/40 border-border gap-1.5 whitespace-nowrap shrink-0">
                <SelectValue placeholder={t('Recently Added')} />
              </SelectTrigger>
              <SelectContent align="end" className="w-auto min-w-[var(--radix-select-trigger-width)] bg-card border-border z-[160]">
                <SelectItem value="recent">{t('Recently Added')}</SelectItem>
                <SelectItem value="price_asc">{t('Price: Low to High')}</SelectItem>
                <SelectItem value="price_desc">{t('Price: High to Low')}</SelectItem>
                <SelectItem value="name_asc">{t('Name (A-Z)')}</SelectItem>
              </SelectContent>
            </Select>

            {/* Filter Sheet / Sidebar Trigger */}
            <FilterToggleButton
              isOpen={isFilterDrawerOpen}
              label={t('Filter')}
              activeCount={activeFilterCount}
              onClick={() => setIsFilterDrawerOpen((prev) => !prev)}
            />
          </PageSectionHeader>
        {/* ── Reusable Hero Banner (Matches AppsView YouTube Watch Together layout) ── */}
        {!searchQuery && (activeTab === 'all' || activeTab === 'featured') && heroCollection && items.length > 0 && (
          <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-primary/20 via-card to-background border border-primary/20 p-4 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 sm:gap-6 shadow-xl">
            <div className="space-y-2 max-w-xl z-10">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-primary/20 text-primary border border-primary/30">
                <Sparkles className="w-3 h-3" /> {heroCollection.tagline || t('KOLEKSI UNGGULAN')}
              </span>
              <h2 className="text-xl sm:text-2xl font-black text-foreground tracking-tight">
                {heroCollection.name}
              </h2>
              <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                {heroCollection.subtitle}
              </p>
            </div>

            <Button
              size="lg"
              onClick={() => setActiveTab('featured')}
              className="w-full sm:w-auto font-bold h-10 px-6 gap-2 cursor-pointer z-10 shadow-lg shrink-0 justify-center"
            >
              <span>{heroCollection.actionLabel || t('Lihat Koleksi')}</span>
              <ArrowRight className="w-4 h-4" />
            </Button>

            {/* Subtle radial backdrop */}
            <div className="absolute right-0 top-0 bottom-0 w-1/3 bg-radial from-primary/10 to-transparent pointer-events-none" />
          </div>
        )}

        {/* ── Dew Shop Dedicated Hero Banner ── */}
        {!searchQuery && activeTab === 'dew' && items.length > 0 && (
          <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-cyan-500/20 via-card to-background border border-cyan-500/30 p-4 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 sm:gap-6 shadow-xl">
            <div className="space-y-2 max-w-xl z-10">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-cyan-500/20 text-cyan-400 border border-cyan-500/30">
                <Droplets className="w-3 h-3" /> {t('DEW & SALDO POIN')}
              </span>
              <h2 className="text-xl sm:text-2xl font-black text-foreground tracking-tight">
                {t('Tukarkan Dew dengan Item Eksklusif')}
              </h2>
              <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                {t('Dew adalah mata uang F2P eksklusif. Selesaikan tantangan dan misi di Quests untuk mengumpulkan Dew gratis!')}
              </p>
            </div>

            <div className="flex items-center gap-2.5 z-10 shrink-0 w-full sm:w-auto">
              <Button
                size="sm"
                onClick={() => {
                  if (onNavigateSection) {
                    onNavigateSection('quests');
                  } else {
                    window.location.pathname = '/quests';
                  }
                }}
                className="w-full sm:w-auto font-bold h-9 px-4 gap-1.5 cursor-pointer shadow-md bg-cyan-600 hover:bg-cyan-500 text-white justify-center"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{t('Dapatkan Dew dari Quests')}</span>
              </Button>
            </div>

            <div className="absolute right-0 top-0 bottom-0 w-1/3 bg-radial from-cyan-500/10 to-transparent pointer-events-none" />
          </div>
        )}

        {/* ── Content by Section: Consistent Header & Cards ── */}
        {filteredItems.length === 0 ? (
          <ShopEmptyState
            variant={
              searchQuery
                ? 'search'
                : activeFilterCount > 0
                ? 'filter'
                : (activeTab as any)
            }
            searchQuery={searchQuery}
            selectedApp={selectedApp || undefined}
            hasActiveFilters={activeFilterCount > 0}
            isAdmin={isAdmin}
            onResetSearch={() => setSearchQuery('')}
            onResetFilters={handleResetFilters}
            onOpenAddProduct={handleOpenCreateProduct}
          />
        ) : (
          <div className="space-y-4">
            {/* Section Header: Matching AppsView Section Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 pb-2 border-b border-border/50">
              <div className="flex items-center gap-2">
                <Flame className="w-4 h-4 text-primary shrink-0" />
                <h3 className="text-xs font-bold text-foreground uppercase tracking-wider">
                  {activeTab === 'featured'
                    ? t('Item Populer & Unggulan')
                    : activeTab === 'dew'
                    ? t('Item Dew Shop')
                    : activeTab === 'app_shops' && selectedApp
                    ? `${selectedApp} Shop`
                    : activeTab === 'browse' && browseCategory
                    ? browseCategory === 'avatar_decoration'
                      ? t('Avatar Decorations')
                      : browseCategory === 'nameplate'
                      ? t('Nameplates')
                      : browseCategory === 'profile_effect'
                      ? t('Profile Effects')
                      : browseCategory === 'profile_frame'
                      ? t('Profile Frames')
                      : browseCategory === 'bundle'
                      ? t('Bundles')
                      : t('Browse Katalog')
                    : t('Semua Item Shop')}
                </h3>
                <span className="text-[11px] font-semibold text-muted-foreground">
                  ({filteredItems.length})
                </span>
              </div>
              <p className="text-[11px] text-muted-foreground">
                {t('Dekorasi avatar, efek kartu profil, dan nameplate eksklusif Anticeil.')}
              </p>
            </div>

            {/* Reusable Cards Grid: Matching ActivityCard Layout (4 desktop, 3 tablet, 2 mobile) */}
            <div className={SURFACE_STYLES.CARD_GRID}>
              {filteredItems.map((item) => (
                <ShopItemCard
                  key={item.id}
                  item={item}
                  currentUser={currentUser}
                  isOwned={ownedItemIds.has(item.id)}
                  isWishlisted={wishlistedItemIds.has(item.id)}
                  isAdmin={isAdmin}
                  onToggleWishlist={handleToggleWishlist}
                  onOpenItemDetail={handleOpenItemDetail}
                  onOpenEditProduct={handleOpenEditProduct}
                  onDeleteProduct={handleDeleteProduct}
                />
              ))}
            </div>
          </div>
        )}

        {/* ── Reusable Secondary Collection Banners ── */}
        {!searchQuery && (activeTab === 'all' || activeTab === 'featured') && collections.length > 1 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {collections.slice(1).map((col) => (
              <div
                key={col.id}
                className="rounded-xl border border-border bg-card p-5 flex flex-col justify-between gap-4 shadow-xs relative overflow-hidden group hover:border-primary/50 transition-all"
              >
                <div
                  className="absolute inset-0 bg-cover bg-center opacity-15 mix-blend-luminosity pointer-events-none group-hover:scale-105 transition-transform duration-500"
                  style={{ backgroundImage: `url('${col.bannerUrl}')` }}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-card via-card/85 to-transparent pointer-events-none" />
                <div className="space-y-1 relative z-10">
                  <span className="text-[10px] font-bold uppercase text-primary tracking-wider">{col.tagline}</span>
                  <h3 className="text-base font-bold text-foreground uppercase">{col.name}</h3>
                  <p className="text-xs text-muted-foreground line-clamp-2">{col.subtitle}</p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setActiveTab('all')}
                  className="w-fit text-xs font-semibold h-7 px-3 cursor-pointer relative z-10"
                >
                  <span>{col.actionLabel || t('Lihat Koleksi')}</span>
                  <ArrowRight className="w-3.5 h-3.5 ml-1" />
                </Button>
              </div>
            ))}
          </div>
        )}
        </div>
      </ScrollArea>

      {/* Reusable Filter Sheet Drawer (Tightened width, eliminating empty right gap) */}
      <AppFilterDrawer
        open={isFilterDrawerOpen}
        onOpenChange={setIsFilterDrawerOpen}
        title={t('Filter Shop')}
        activeFilterCount={activeFilterCount}
        onReset={handleResetFilters}
      >
        <ShopFilterContent
          selectedTypes={selectedTypes}
          toggleType={toggleType}
          showOnlyDew={showOnlyDew}
          setShowOnlyDew={setShowOnlyDew}
          showOnlyFeatured={showOnlyFeatured}
          setShowOnlyFeatured={setShowOnlyFeatured}
          showOnlyDiscount={showOnlyDiscount}
          setShowOnlyDiscount={setShowOnlyDiscount}
          selectedColor={selectedColor}
          toggleColor={toggleColor}
          setSelectedColor={setSelectedColor}
          selectedThemes={selectedThemes}
          toggleTheme={toggleTheme}
          setSelectedThemes={setSelectedThemes}
        />
      </AppFilterDrawer>
      </div>

      {/* ── 3. Reusable Dialog: Item Detail & Purchase Modal ── */}
      <ShopItemModal
        open={Boolean(activeModalItem)}
        item={activeModalItem}
        onClose={() => setActiveModalItem(null)}
        currentUser={currentUser}
        balance={balance}
        ownedItemIds={ownedItemIds}
        wishlistedItemIds={wishlistedItemIds}
        isPurchasing={isPurchasing}
        isEquipping={isEquipping}
        onPurchase={handlePurchase}
        onEquip={handleEquip}
        onToggleWishlist={handleToggleWishlist}
        onOpenEditProduct={handleOpenEditProduct}
        onDeleteProduct={handleDeleteProduct}
        onTopupDew={handleTopupDew}
      />

      {/* ── 4. Reusable Dialog: Wishlist Modal ── */}
      <ShopWishlistModal
        open={isWishlistDrawerOpen}
        onOpenChange={setIsWishlistDrawerOpen}
        wishlist={wishlist}
        currentUser={currentUser}
        onSelectItem={(item) => handleOpenItemDetail(item)}
        onToggleWishlist={handleToggleWishlist}
        onRequireAuth={() => {
          if (requireAuth) {
            requireAuth(
              () => setIsWishlistDrawerOpen(true),
              t('Wishlist Shop'),
              t('Masuk ke Anticeil untuk melihat wishlist Anda.'),
            );
          }
        }}
      />

      {/* ── 5. Reusable Dialog: Add or Edit Product (Fullstack CRUD) ── */}
      <ShopAddProductModal
        open={isAddProductOpen}
        onOpenChange={setIsAddProductOpen}
        editingProduct={editingProduct}
        newProductForm={newProductForm}
        setNewProductForm={setNewProductForm}
        productImagePreview={productImagePreview}
        productImageFile={productImageFile}
        isCreatingProduct={isCreatingProduct}
        onSaveProduct={handleSaveProduct}
        onProductFileChange={handleProductFileChange}
        onRemoveProductImage={handleRemoveProductImage}
        productFileInputRef={productFileInputRef}
      />
    </div>
  );
}
