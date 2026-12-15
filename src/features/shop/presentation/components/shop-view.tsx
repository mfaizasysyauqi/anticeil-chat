import React from 'react';
import { DewTopupDialog } from '@/shared/ui/dew-topup-dialog';
import { CHANNEL_HORIZONTAL_PADDING, CHANNEL_VERTICAL_PADDING } from '@/core/constants/layout';
import { useTranslation } from '@/core/i18n/index';
import {
  ITEM_TYPE_OPTIONS,
  COLOR_OPTIONS,
  THEME_OPTIONS,
  APP_SHOPS_ITEMS,
} from '@/shared/contracts/shop/shop-constants';
import { ShopItemModal } from '@/features/shop/presentation/components/shop-item-modal';
import { ShopWishlistModal } from '@/features/shop/presentation/components/shop-wishlist-modal';
import { ShopAddProductModal } from '@/features/shop/presentation/components/shop-add-product-modal';
import { useShopView } from '@/features/shop/presentation/hooks/use-shop-view';
import { ShopViewHeader } from '@/features/shop/presentation/components/shop-view-header';
import { ShopViewCatalogPane } from '@/features/shop/presentation/components/shop-view-catalog-pane';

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
    ownedItemIds,
    wishlistedItemIds,
    handleOpenItemDetail,
    handleToggleWishlist,
    handlePurchase,
    handleEquip,
    handleSaveProduct,
    handleDeleteProduct,
    handleOpenEditProduct,
    handleProductFileChange,
    handleRemoveProductImage,
    handleExtraMediaFileChange,
    handleRemoveExtraMedia,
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
      <ShopViewCatalogPane
        shop={shop}
        currentUser={currentUser}
        verticalPadding={verticalPadding}
        onNavigateSection={onNavigateSection}
        onOpenDewTopup={handleOpenDewTopup}
      />

      {/* ── 3. Reusable Dialog: Item Detail & Purchase Modal ── */}
      <ShopItemModal
        open={Boolean(activeModalItem)}
        item={activeModalItem}
        allItems={shop.items}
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
