import { ShoppingBag, Flame, ArrowRight } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { FilterToggleButton } from '@/shared/ui/filter-toggle-button';
import { ShopEmptyState } from '@/features/shop/presentation/components/shop-empty-state';
import { ScrollArea } from '@/shared/ui/scroll-area';
import { AppFilterDrawer } from '@/shared/ui/app-filter-drawer';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select';
import { LAYOUT_PAGE_SPACING } from '@/core/constants/layout';
import { SURFACE_STYLES } from '@/core/theme/design-tokens';
import { PageSectionHeader } from '@/shared/ui/page-section-header';
import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import { ITEM_TYPE_OPTIONS } from '@/shared/contracts/shop/shop-constants';
import { ShopItemCard } from '@/features/shop/presentation/components/shop-item-card';
import { ShopFilterContent } from '@/features/shop/presentation/components/shop-filter-content';
import type { ShopViewState } from '@/features/shop/presentation/hooks/use-shop-view';
import { ShopCollectionHero, ShopDewHero } from '@/features/shop/presentation/components/shop-view-hero';
import { ShopFeaturedShowcase } from '@/features/shop/presentation/components/shop-featured-showcase';

export interface ShopViewCatalogPaneProps {
  shop: ShopViewState;
  currentUser?: any;
  verticalPadding: string;
  onNavigateSection?: (section: string) => void;
  onOpenDewTopup: () => void;
}

export function ShopViewCatalogPane({
  shop,
  currentUser,
  verticalPadding,
  onNavigateSection,
  onOpenDewTopup,
}: ShopViewCatalogPaneProps) {
  const { t } = useTranslation();
  const {
    activeTab,
    searchQuery,
    setSearchQuery,
    items,
    collections,
    heroCollection,
    sortBy,
    setSortBy,
    ownedItemIds,
    wishlistedItemIds,
    isFilterDrawerOpen,
    setIsFilterDrawerOpen,
    selectedTypes,
    toggleType,
    showOnlyDew,
    setShowOnlyDew,
    showOnlyFeatured,
    setShowOnlyFeatured,
    showOnlyDiscount,
    setShowOnlyDiscount,
    selectedColor,
    toggleColor,
    setSelectedColor,
    selectedThemes,
    toggleTheme,
    setSelectedThemes,
    activeFilterCount,
    filteredItems,
    isAdmin,
    handleResetFilters,
    handleShowAllCatalog,
    handleOpenCreateProduct,
    handleOpenEditProduct,
    handleToggleWishlist,
    handleDeleteProduct,
    handleOpenItemDetail,
    selectedApp,
    browseCategory,
  } = shop;

  const isFeaturedShowcase =
    activeTab === 'featured' && !searchQuery && activeFilterCount === 0 && filteredItems.length > 0;

  return (
    <div className="flex-1 flex min-h-0 overflow-hidden">
      <ScrollArea className="flex-1 min-h-0">
      <div className={cn(LAYOUT_PAGE_SPACING.BODY_HORIZONTAL, LAYOUT_PAGE_SPACING.SECTION_SPACING, verticalPadding)}>
        {isFeaturedShowcase ? (
          <ShopFeaturedShowcase shop={shop} currentUser={currentUser} />
        ) : (
          <>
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

      <ShopCollectionHero
        heroCollection={heroCollection}
        searchQuery={searchQuery}
        activeTab={activeTab}
        itemsLength={items.length}
        onShowAllCatalog={handleShowAllCatalog}
      />

      <ShopDewHero
        searchQuery={searchQuery}
        activeTab={activeTab}
        itemsLength={items.length}
        onTopup={onOpenDewTopup}
        onNavigateSection={onNavigateSection}
      />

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
              <Flame className="size-4 text-primary shrink-0" />
              <h3 className="text-xs font-bold text-foreground label-caps">
                {activeTab === 'featured'
                  ? t('Item Populer & Unggulan')
                  : activeTab === 'dew'
                  ? t('Item Dew Shop')
                  : activeTab === 'app_shops' && selectedApp
                  ? t('Toko {{app}}', { app: selectedApp })
                  : activeTab === 'browse' && browseCategory
                  ? t(
                      ITEM_TYPE_OPTIONS.find((opt) => opt.id === browseCategory)?.label ||
                        'Browse Katalog',
                    )
                  : t('Semua Item Shop')}
              </h3>
              <span className="text-2xs font-semibold text-muted-foreground">
                ({filteredItems.length})
              </span>
            </div>
            <p className="text-2xs text-muted-foreground">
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
 <span className="text-xss font-bold label-caps text-primary ">{col.tagline}</span>
                <h3 className="text-base font-bold text-foreground label-caps">{col.name}</h3>
                <p className="text-xs text-muted-foreground line-clamp-2">{col.subtitle}</p>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={handleShowAllCatalog}
                className="w-fit text-xs font-semibold h-7 px-3 cursor-pointer relative z-10"
              >
                <span>{col.actionLabel || t('Lihat Koleksi')}</span>
                <ArrowRight className="size-3.5 ml-1" />
              </Button>
            </div>
          ))}
        </div>
      )}
          </>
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
  );
}
