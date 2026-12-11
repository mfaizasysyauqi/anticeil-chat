import React from 'react';
import { Heart, X, Droplet } from 'lucide-react';
import { ShopEmptyState } from '@/features/shop/presentation/components/shop-empty-state';
import { MediumDialog } from '@/shared/ui/medium-dialog';
import { useTranslation } from '@/core/i18n/index';
import type { ShopItem } from '@/features/shop/data/datasources/shop-api';
import { AnticeilAvatarMannequin } from '@/shared/ui/anticeil-avatar-mannequin';
import { NameplateRenderer } from '@/features/profile/index';

export interface ShopWishlistModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  wishlist: ShopItem[];
  currentUser?: any;
  onSelectItem: (item: ShopItem) => void;
  onToggleWishlist: (e: React.MouseEvent, item: ShopItem) => void;
  onRequireAuth?: () => void;
}

function renderModalItemVisual(item: ShopItem) {
  const isDeco = item.category === 'avatar_decoration' || item.itemTypes?.includes('avatar_decoration');
  const isNameplate = item.category === 'nameplate' || item.itemTypes?.includes('nameplate');
  const mediaUrl = item.gifUrl || (item.previewIcon && item.previewIcon.startsWith('http') ? item.previewIcon : null);

  if (isDeco) {
    return <AnticeilAvatarMannequin size="xs" decorationId={item.id} statusDot={false} />;
  }
  if (isNameplate) {
    return (
      <div className="w-12 h-6 flex items-center justify-center overflow-hidden rounded bg-scrim/55 border border-border/50 shrink-0">
        <NameplateRenderer nameplateId={item.id} imageUrl={mediaUrl} className="scale-60 origin-center" />
      </div>
    );
  }
  if (mediaUrl) {
    return (
      <div className="size-9 rounded-lg bg-card border border-border flex items-center justify-center overflow-hidden shrink-0">
        <img src={mediaUrl} alt={item.name} className="size-full object-cover" />
      </div>
    );
  }
  return <AnticeilAvatarMannequin size="xs" statusDot={false} />;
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
      icon={<Heart className="w-4 h-4 text-accent-pink-text fill-accent-pink" />}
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
              {renderModalItemVisual(item)}
              <div className="min-w-0">
                <div className="text-xs font-bold text-foreground truncate">{item.name}</div>
                <div className="text-xss text-muted-foreground truncate">{item.collection}</div>
              </div>
            </div>
            <div className="flex items-center gap-2.5 shrink-0">
              <div className="text-right">
                {item.allowDew !== false && (item.priceDew ?? item.priceOrbs ?? 0) > 0 ? (
                  <div className="text-xs text-currency-dew-text font-bold flex items-center justify-end gap-1">
                    <Droplet className="w-3.5 h-3.5 shrink-0" />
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
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))
      )}
    </MediumDialog>
  );
}
