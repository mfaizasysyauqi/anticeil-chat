import React from 'react';
import { Heart, X, Droplet } from 'lucide-react';
import { ShopEmptyState } from '@/features/shop/presentation/components/shop-empty-state';
import { MediumDialog } from '@/shared/ui/medium-dialog';
import { useTranslation } from '@/core/i18n/index';
import type { ShopItem } from '@/shared/api/shop/shop-api';
import { ProfileShopItemVisual } from '@/shared/ui/profile/profile-shop-item-visual';

export interface ShopWishlistModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  wishlist: ShopItem[];
  currentUser?: any;
  onSelectItem: (item: ShopItem) => void;
  onToggleWishlist: (e: React.MouseEvent, item: ShopItem) => void;
  onRequireAuth?: () => void;
}

export function ShopWishlistModal({
  open,
  onOpenChange,
  wishlist,
  currentUser,
  onSelectItem,
  onToggleWishlist,
  onRequireAuth,
}: ShopWishlistModalProps) {
  const { t, locale } = useTranslation();

  return (
    <MediumDialog
      open={open}
      onOpenChange={onOpenChange}
      icon={<Heart className="size-4 text-accent-pink-text fill-accent-pink" />}
      title={`${t('Wishlist Shop')} (${wishlist.length})`}
      className="sm:max-w-md"
      bodyClassName="p-3 sm:p-4 space-y-2 max-h-[420px]"
    >
      {wishlist.length === 0 ? (
        <ShopEmptyState
          variant="wishlist"
          compact
          isGuest={!currentUser}
          onRequireAuth={() => {
            onOpenChange(false);
            onRequireAuth?.();
          }}
        />
      ) : (
        wishlist.map((item) => (
          <div
            key={item.id}
            onClick={() => {
              onOpenChange(false);
              onSelectItem(item);
            }}
            className="flex items-center justify-between p-2.5 rounded-xl bg-muted/40 border border-border/80 hover:border-primary/60 cursor-pointer transition-colors"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <ProfileShopItemVisual item={item} />
              <div className="min-w-0">
                <div className="text-xs font-bold text-foreground truncate">{item.name}</div>
                <div className="text-xss text-muted-foreground truncate">{item.collection}</div>
              </div>
            </div>
            <div className="flex items-center gap-2.5 shrink-0">
              <div className="text-right">
                {item.allowDew !== false && (item.priceDew ?? item.priceOrbs ?? 0) > 0 ? (
                  <div className="text-xs text-currency-dew-text font-bold flex items-center justify-end gap-1">
                    <Droplet className="size-3.5 shrink-0" />
                    <span>{item.priceDew ?? item.priceOrbs ?? 0} Dew</span>
                  </div>
                ) : (
                  <div className="text-xs font-bold text-foreground">
                    IDR {(item.priceIdr ?? 0).toLocaleString(locale === 'en' ? 'en-US' : 'id-ID')}
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleWishlist(e, item);
                }}
                className="p-1 rounded-md text-accent-pink-text hover:text-muted-foreground hover:bg-muted/60 transition-colors cursor-pointer"
                title={t('Hapus dari Wishlist')}
              >
                <X className="size-3.5" />
              </button>
            </div>
          </div>
        ))
      )}
    </MediumDialog>
  );
}
