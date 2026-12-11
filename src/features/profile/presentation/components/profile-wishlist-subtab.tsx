import React from 'react';
import { Heart, Sparkles, Trash2 } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Badge } from '@/shared/ui/badge';
import { Input } from '@/shared/ui/input';
import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import type { ShopItem } from '@/features/shop/data/datasources/shop-api';
import { AnticeilAvatarMannequin } from '@/shared/ui/anticeil-avatar-mannequin';
import { NameplateRenderer } from '@/features/profile/presentation/components/nameplate-renderer';

export interface ProfileWishlistSubtabProps {
  wishlistItems: ShopItem[];
  catalogItems: ShopItem[];
  newCustomWishlistInput: string;
  setNewCustomWishlistInput: (val: string) => void;
  onPreviewShopItem: (item: any) => void;
  onRemoveFromWishlist: (itemId: string) => void;
  onToggleWishlist: (itemId: string, itemName: string) => void;
  onAddCustomWishlist: (e: React.FormEvent) => void;
  onOpenShop: () => void;
}

function renderWishlistItemVisual(item: ShopItem) {
  const isDeco = item.category === 'avatar_decoration' || item.itemTypes?.includes('avatar_decoration');
  const isNameplate = item.category === 'nameplate' || item.itemTypes?.includes('nameplate');
  const mediaUrl = item.gifUrl || (item.previewIcon && item.previewIcon.startsWith('http') ? item.previewIcon : null);

  if (isDeco) {
    return (
      <div className="shrink-0 flex items-center justify-center">
        <AnticeilAvatarMannequin size="xs" decorationId={item.id} statusDot={false} />
      </div>
    );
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
      <img
        src={mediaUrl}
        alt={item.name}
        className="size-8 rounded-lg object-cover border border-border/60 shrink-0"
      />
    );
  }
  return (
    <div className="shrink-0 flex items-center justify-center">
      <AnticeilAvatarMannequin size="xs" statusDot={false} />
    </div>
  );
}

export function ProfileWishlistSubtab({
  wishlistItems,
  catalogItems,
  newCustomWishlistInput,
  setNewCustomWishlistInput,
  onPreviewShopItem,
  onRemoveFromWishlist,
  onToggleWishlist,
  onAddCustomWishlist,
  onOpenShop,
}: ProfileWishlistSubtabProps) {
  const { t } = useTranslation();

  return (
    <div className="space-y-4 animate-in fade-in duration-150">
      {/* User's Wishlist Items */}
      {wishlistItems && wishlistItems.length > 0 ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
              <Heart className="w-3.5 h-3.5 text-accent-pink-text fill-current" />
              {t('Item Favorit Anda')}
            </span>
            <Badge variant="secondary" className="text-xss px-1.5 py-0 h-4 font-semibold">
              {wishlistItems.length} {t('Item')}
            </Badge>
          </div>

          <div className="space-y-2">
            {wishlistItems.map((item) => (
              <div
                key={item.id}
                className="p-3 rounded-xl border border-border/70 bg-card flex items-center justify-between hover:border-sidebar-primary/40 transition-colors shadow-2xs"
              >
                <div className="flex items-center gap-3 min-w-0">
                  {renderWishlistItemVisual(item)}
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-foreground truncate">
                      {item.name}
                    </div>
                    <div className="text-xss text-muted-foreground flex items-center gap-2">
                      <span className="font-medium text-sidebar-primary">{item.collection || item.category}</span>
                      {(item.priceDew || item.priceOrbs) && (
                        <span>• 💧 {(item.priceDew || item.priceOrbs || 0).toLocaleString()} Dew</span>
                      )}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <Button
                    size="sm"
                    variant="tealGhost"
                    onClick={() => onPreviewShopItem(item)}
                    className="h-7 px-2.5 text-2xs font-semibold cursor-pointer"
                  >
                    {t('Preview')}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => onRemoveFromWishlist(item.id)}
                    className="h-7 px-2 text-destructive hover:bg-destructive/10 cursor-pointer"
                    title={t('Hapus dari Wishlist')}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        /* Empty Wishlist Card */
        <div className="p-8 rounded-2xl border border-border/70 bg-card text-center space-y-4 shadow-xs">
          <div className="size-11 rounded-2xl bg-secondary/80 flex items-center justify-center text-xl mx-auto text-accent-pink-text">
            <Heart className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-foreground">
              {t('Belum ada item di Wishlist')}
            </h3>
            <p className="text-xs text-muted-foreground max-w-sm mx-auto leading-relaxed">
              {t('Jelajahi katalog Shop dan tandai item favorit dengan ikon hati untuk menyimpannya di sini.')}
            </p>
          </div>

          <Button
            size="sm"
            variant="teal"
            onClick={onOpenShop}
            className="text-xs h-8 px-4 font-bold cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 mr-1.5" />
            {t('Jelajahi Toko')}
          </Button>
        </div>
      )}

      {/* Suggested Items for You (Loaded from real catalog) */}
      <div className="space-y-3 pt-2">
        <span className="text-xs font-bold text-foreground">
          {t('Disarankan untuk Anda')}
        </span>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {catalogItems.slice(0, 6).map((item) => {
            const isHearted = wishlistItems.some((w) => w.id === item.id);
            return (
              <div
                key={item.id}
                className="p-3 rounded-xl border border-border/80 bg-card flex flex-col justify-between hover:border-sidebar-primary/60 transition-colors shadow-2xs group"
              >
                <div className="flex items-start justify-between">
                  {renderWishlistItemVisual(item)}
                  <button
                    type="button"
                    onClick={() => onToggleWishlist(item.id, item.name)}
                    className={cn(
                      'p-1 rounded-full transition-colors cursor-pointer',
                      isHearted
                        ? 'text-accent-pink-text hover:text-accent-pink'
                        : 'text-muted-foreground hover:text-accent-pink-text',
                    )}
                    title={isHearted ? t('Hapus dari Wishlist') : t('Tambah ke Wishlist')}
                  >
                    <Heart
                      className={cn('w-4 h-4', isHearted && 'fill-current')}
                    />
                  </button>
                </div>
                <div className="mt-2 space-y-0.5">
                  <div className="text-xs font-bold text-foreground truncate" title={item.name}>
                    {item.name}
                  </div>
                  <div className="text-xss text-muted-foreground truncate font-medium">
                    💧 {item.priceDew || item.priceOrbs || 160} Dew
                  </div>
                </div>
                <Button
                  size="sm"
                  variant="tealGhost"
                  onClick={() => onPreviewShopItem(item)}
                  className="mt-2 h-6 text-xss w-full font-semibold cursor-pointer"
                >
                  {t('Preview')}
                </Button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Add Custom Wishlist Item */}
      <form onSubmit={onAddCustomWishlist} className="flex items-center gap-2 pt-2 border-t border-border/50">
        <Input
          type="text"
          value={newCustomWishlistInput}
          onChange={(e) => setNewCustomWishlistInput(e.target.value)}
          placeholder={t('Tambah item kustom ke Wishlist...')}
          className="flex-1 text-xs h-8"
        />
        <Button type="submit" size="sm" variant="teal" className="h-8 text-xs font-bold">
          + {t('Tambah')}
        </Button>
      </form>
    </div>
  );
}
