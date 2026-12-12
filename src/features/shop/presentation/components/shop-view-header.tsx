import { Heart, ChevronDown, Target, Plus } from 'lucide-react';
import { ResponsiveSearchBar } from '@/shared/ui/responsive-search-bar';
import { DewBalancePopover } from '@/shared/ui/dew-balance-popover';
import { TopBarTabButton } from '@/shared/ui/top-bar-tab-button';
import { TopBarActionButton, TopBarIconButton } from '@/shared/ui/top-bar-action-button';
import { SidebarNavToggle } from '@/shared/ui/sidebar-nav-toggle';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuLabel } from '@/shared/ui/dropdown-menu';
import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import { ITEM_TYPE_OPTIONS } from '@/shared/contracts/shop/shop-constants';
import type { ShopViewState } from '@/features/shop/presentation/hooks/use-shop-view';
import { ShopViewHeaderMoreMenu } from '@/features/shop/presentation/components/shop-view-header-more-menu';

export interface ShopViewHeaderProps {
  shop: ShopViewState;
  currentUser?: any;
  onOpenSidebar?: () => void;
  horizontalPadding: string;
  onNavigateSection?: (section: string) => void;
  onOpenDewTopup: () => void;
}

export function ShopViewHeader({
  shop,
  currentUser,
  onOpenSidebar,
  horizontalPadding,
  onNavigateSection,
  onOpenDewTopup,
}: ShopViewHeaderProps) {
  const { t } = useTranslation();
  const {
    activeTab,
    setActiveTab,
    isBrowseOpen,
    setIsBrowseOpen,
    isAppShopsOpen,
    setIsAppShopsOpen,
    setBrowseCategory,
    selectedApp,
    setSelectedApp,
    searchQuery,
    setSearchQuery,
    isMoreOpen,
    setIsMoreOpen,
    setExpandedMoreSubmenu,
    tabsContainerRef,
    showAppShops,
    showDewShop,
    showBrowse,
    hasOverflow,
    isMoreActive,
    balance,
    wishlist,
    appShops,
    isAdmin,
    handleShowAllCatalog,
    handleOpenCreateProduct,
  } = shop;

  return (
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
              {ITEM_TYPE_OPTIONS.map((opt) => (
                <DropdownMenuItem
                  key={opt.id}
                  onClick={() => {
                    setActiveTab('browse');
                    setBrowseCategory(opt.id);
                    shop.setSelectedTypes([opt.id]);
                  }}
                  className="text-xs cursor-pointer py-1.5 px-2.5 font-medium rounded-md hover:bg-muted"
                >
                  {t(opt.label)}
                </DropdownMenuItem>
              ))}
              <DropdownMenuSeparator className="bg-border/60 my-1" />
              <DropdownMenuItem
                onClick={() => {
                  setActiveTab('browse');
                  setBrowseCategory('collabs');
                  shop.setShowOnlyFeatured(true);
                }}
                className="text-xs cursor-pointer py-1.5 px-2.5 font-medium rounded-md hover:bg-muted"
              >
                {t('Featured')}
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={handleShowAllCatalog}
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
            <span className={cn(activeTab === 'dew' && 'text-currency-dew-text')}>{t('Dew Shop')}</span>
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
              <DropdownMenuLabel className="text-xss font-bold text-muted-foreground uppercase tracking-wider px-2 py-1">
                {t('Aplikasi Anticeil')}
              </DropdownMenuLabel>
              {appShops.map((app) => (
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
            <ShopViewHeaderMoreMenu shop={shop} />
          </DropdownMenu>
        )}
      </div>

      {/* Right side: Wishlist, Currency Balance, Search (Far Right) */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        {/* Wishlist Button */}
        <TopBarIconButton
          onClick={() => shop.setIsWishlistDrawerOpen(true)}
          title={t('Wishlist Anda')}
          aria-label={t('Wishlist Anda')}
        >
          <Heart className={cn('w-4 h-4', currentUser && wishlist.length > 0 && 'text-accent-pink-text fill-accent-pink')} />
          {Boolean(currentUser && wishlist.length > 0) && (
            <span className="absolute -top-1 -right-1 size-3.5 rounded-full bg-accent-pink text-accent-pink-foreground text-[8px] font-black flex items-center justify-center">
              {wishlist.length}
            </span>
          )}
        </TopBarIconButton>

        {/* Currency Pill with Dew Popover */}
        <DewBalancePopover
          dewBalance={balance?.dew ?? balance?.orbs ?? 0}
          paidDew={balance?.paidDew}
          seasonalDew={balance?.seasonalDew}
          seasonLabel={balance?.seasonLabel}
          seasonEndsAt={balance?.seasonEndsAt}
          onTopup={onOpenDewTopup}
          actionLabel={t('Dapatkan Dew dari Quests')}
          actionIcon={<Target className="w-3.5 h-3.5 shrink-0" />}
          onAction={() => {
            if (onNavigateSection) {
              onNavigateSection('quests');
            } else {
              window.location.pathname = '/quests';
            }
          }}
        />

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
  );
}
