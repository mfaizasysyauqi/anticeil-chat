import React, { useState } from 'react';
import {
  Heart,
  Pencil,
  Trash2,
  Check,
  Droplet,
} from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import type { ShopItem } from '@/shared/api/shop/shop-api';
import { ShopItemCardArtwork } from '@/features/shop/presentation/components/shop-item-card-artwork';

export interface ShopItemCardProps {
  item: ShopItem;
  currentUser?: any;
  isOwned: boolean;
  isWishlisted: boolean;
  isAdmin: boolean;
  onToggleWishlist: (e: React.MouseEvent, item: ShopItem) => void;
  onOpenItemDetail: (item: ShopItem) => void;
  onOpenEditProduct: (item: ShopItem) => void;
  onDeleteProduct: (e: React.MouseEvent, itemId: string) => void;
}

export function ShopItemCard({
  item,
  currentUser,
  isOwned,
  isWishlisted,
  isAdmin,
  onToggleWishlist,
  onOpenItemDetail,
  onOpenEditProduct,
  onDeleteProduct,
}: ShopItemCardProps) {
  const { t } = useTranslation();
  const [isCardHovered, setIsCardHovered] = useState(false);

  return (
    <div
      onClick={() => onOpenItemDetail(item)}
      onPointerEnter={(e) => {
        if (e.pointerType !== 'touch') setIsCardHovered(true);
      }}
      onPointerLeave={() => setIsCardHovered(false)}
      onFocus={() => setIsCardHovered(true)}
      onBlur={() => setIsCardHovered(false)}
      className="group rounded-xl border border-border/70 bg-card hover:bg-card/90 overflow-hidden flex flex-col justify-between transition-all duration-200 cursor-pointer shadow-xs hover:border-primary/50 relative hover:shadow-md"
    >
      {/* Top Media Area */}
      <div className="relative w-full">
        {/* Wishlist button on top-right */}
        <button
          type="button"
          onClick={(e) => onToggleWishlist(e, item)}
          className="absolute top-2.5 right-2.5 z-20 size-7 rounded-md bg-background/80 hover:bg-background border border-border/60 flex items-center justify-center text-muted-foreground hover:text-accent-pink-text transition-colors cursor-pointer shadow-xs"
          title={isWishlisted ? t('Hapus dari Wishlist') : t('Tambah ke Wishlist')}
        >
          <Heart className={cn('size-3.5', isWishlisted && 'text-accent-pink-text fill-accent-pink')} />
        </button>

        {/* Edit & Delete buttons on card hover (Admin only) */}
        {isAdmin && (
          <div className="absolute bottom-2.5 right-2.5 z-20 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenEditProduct(item);
              }}
              className="size-6 rounded-md bg-background/80 hover:bg-background border border-border/60 text-muted-foreground hover:text-foreground flex items-center justify-center transition-colors cursor-pointer shadow-xs"
              title={t('Edit Item ini')}
            >
              <Pencil className="size-3" />
            </button>
            <button
              type="button"
              onClick={(e) => onDeleteProduct(e, item.id)}
              className="size-6 rounded-md bg-background/90 hover:bg-destructive-solid border border-border/80 hover:border-destructive text-destructive-text hover:text-destructive-foreground flex items-center justify-center transition-all cursor-pointer shadow-xs backdrop-blur-md"
              title={t('Hapus Item ini dari Database Shop')}
            >
              <Trash2 className="size-3" />
            </button>
          </div>
        )}

        {/* Dedicated Cosmetic Artwork Renderer */}
        <ShopItemCardArtwork item={item} currentUser={currentUser} isCardHovered={isCardHovered} />
      </div>

      {/* Card Body */}
      <div className="p-2.5 sm:p-3.5 flex-1 flex flex-col justify-between gap-2.5 sm:gap-3">
        <div>
          <span className="text-3xs sm:text-xss font-semibold text-primary block label-caps truncate mb-0.5">
            {t(item.collection || 'ANTICEIL NATIVE')}
          </span>
          <h4 className="text-xs font-bold text-foreground line-clamp-1 group-hover:text-primary transition-colors">
            {t(item.name)}
          </h4>
          <p className="text-xss sm:text-2xs text-muted-foreground line-clamp-2 mt-0.5 sm:mt-1 leading-relaxed">
            {t(item.description)}
          </p>
        </div>

        {/* Card Footer */}
        <div className="pt-2 border-t border-border/40 flex items-center justify-between gap-1.5 sm:gap-2">
          <div className="min-w-0">
            {item.allowDew !== false && (item.priceDew ?? item.priceOrbs ?? 0) > 0 ? (
              <div
                className={cn(
                  'flex items-center gap-1 text-2xs sm:text-xs font-bold truncate',
                  item.paidOnly ? 'text-currency-dew-paid-text' : 'text-currency-dew-text',
                )}
              >
                <Droplet className="size-3.5 shrink-0" />
                <span>{item.priceDew ?? item.priceOrbs ?? 0} Dew</span>
              </div>
            ) : (
              <div className="text-2xs sm:text-xs font-bold text-foreground truncate">
                IDR {(item.priceIdr ?? 0).toLocaleString('id-ID')}
              </div>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {item.badge && (
              <span className="inline-flex h-7 max-w-24 items-center rounded-full border border-primary/30 bg-primary/20 px-2 text-3xs font-bold text-primary">
                <span className="truncate">{t(item.badge)}</span>
              </span>
            )}

            {isOwned ? (
              <span className="h-7 px-2 sm:px-2.5 rounded-chip bg-success/15 border border-success/30 text-success-text text-3xs sm:text-xss font-bold flex items-center gap-1 shrink-0">
                <Check className="size-3 stroke-[3]" />
                <span>{t('Dimiliki')}</span>
              </span>
            ) : (
              <Button
                size="sm"
                variant="default"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenItemDetail(item);
                }}
                className="h-7 px-2.5 sm:px-3 text-xs font-semibold cursor-pointer shadow-xs shrink-0"
              >
                <span>{t('Buka')}</span>
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
