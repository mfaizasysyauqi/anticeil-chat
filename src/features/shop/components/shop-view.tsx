import React from 'react';
import { ShoppingBag, Flame, ArrowRight } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { DewTopupDialog } from '@/shared/ui/dew-topup-dialog';
import { FilterToggleButton } from '@/shared/ui/filter-toggle-button';
import { ShopEmptyState } from './shop-empty-state';
import { ScrollArea } from '@/shared/ui/scroll-area';
import { AppFilterDrawer } from '@/shared/ui/app-filter-drawer';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select';
import { CHANNEL_HORIZONTAL_PADDING, CHANNEL_VERTICAL_PADDING, LAYOUT_PAGE_SPACING, SURFACE_STYLES, PageSectionHeader } from '@/lib/layout-constants';
import { cn } from '@/shared/utils';
import { useTranslation } from '@/core/i18n';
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
import { ShopViewHeader } from './shop-view-header';
import { ShopCollectionHero, ShopDewHero } from './shop-view-hero';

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
  onOpenProfile: _onOpenProfile,
  onNavigateSection,
  requireAuth,
}: ShopViewProps) {
  const { t } = useTranslation();
  const shop = useShopView({ currentUser, requireAuth });
  const {
    activeTab,
    searchQuery,
    setSearchQuery,
    items,
    collections,
    heroCollection,
    balance,
    wishlist,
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
    extraMediaFiles,
    extraMediaPreviews,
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
    handleResetFilters,
    handleShowAllCatalog,
    handleOpenCreateProduct,
    handleOpenEditProduct,
    handleProductFileChange,
    handleRemoveProductImage,
    handleExtraMediaFileChange,
    handleRemoveExtraMedia,
    handleToggleWishlist,
    handlePurchase,
    handleEquip,
    handleSaveProduct,
    handleDeleteProduct,
    handleOpenItemDetail,
    selectedApp,
    browseCategory,
  } = shop;

  const [isDewTopupOpen, setIsDewTopupOpen] = React.useState(false);

  const handleOpenDewTopup = () => {
    if (!currentUser && requireAuth) {
      requireAuth(
        () => setIsDewTopupOpen(true),
        t('Top Up Dew'),
        t('Masuk ke Anticeil untuk mengisi ulang saldo Dew Anda.'),
      );
      return;
    }
    setIsDewTopupOpen(true);
  };

  return (
    <div className="flex-1 flex flex-col h-full min-h-0 bg-background overflow-hidden select-none">
      <ShopViewHeader
        shop={shop}
        currentUser={currentUser}
        onOpenSidebar={onOpenSidebar}
        horizontalPadding={horizontalPadding}
        onNavigateSection={onNavigateSection}
        onOpenDewTopup={handleOpenDewTopup}
      />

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
          onTopup={handleOpenDewTopup}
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
                <Flame className="w-4 h-4 text-primary shrink-0" />
                <h3 className="text-xs font-bold text-foreground uppercase tracking-wider">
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
                  <span className="text-xss font-bold uppercase text-primary tracking-wider">{col.tagline}</span>
                  <h3 className="text-base font-bold text-foreground uppercase">{col.name}</h3>
                  <p className="text-xs text-muted-foreground line-clamp-2">{col.subtitle}</p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleShowAllCatalog}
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
        onNavigateSection={onNavigateSection}
        onOpenDewTopup={handleOpenDewTopup}
      />

      <DewTopupDialog open={isDewTopupOpen} onOpenChange={setIsDewTopupOpen} />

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
        extraMediaFiles={extraMediaFiles}
        extraMediaPreviews={extraMediaPreviews}
        isCreatingProduct={isCreatingProduct}
        onSaveProduct={handleSaveProduct}
        onProductFileChange={handleProductFileChange}
        onRemoveProductImage={handleRemoveProductImage}
        onExtraMediaFileChange={handleExtraMediaFileChange}
        onRemoveExtraMedia={handleRemoveExtraMedia}
        productFileInputRef={productFileInputRef}
      />
    </div>
  );
}
