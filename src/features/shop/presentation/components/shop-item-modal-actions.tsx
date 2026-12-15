import React from 'react';
import {
  Heart,
  Sparkles,
  ShoppingBag,
  Loader2,
  Pencil,
  Trash2,
  Droplet,
  Gift,
} from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { openBadgesModal } from '@/shared/api/badges/badges-api';;
import { resolveShopBadgeArtworkId } from '@/shared/ui/badges/badge-artwork';
import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import type { FriendMember } from '@/shared/contracts/friends/index';;
import type { ShopItem, ShopBalance } from '@/shared/api/shop/shop-api';
import { ShopItemGiftPanel } from '@/features/shop/presentation/components/shop-item-gift-panel';
import { ShopItemDewNotice } from '@/features/shop/presentation/components/shop-item-dew-notice';

export interface ShopItemModalActionsProps {
  item: ShopItem;
  ownedItemIds: Set<string>;
  wishlistedItemIds: Set<string>;
  balance: ShopBalance;
  canUseDew: boolean;
  isPaidDewOnly: boolean;
  itemCostDew: number;
  lacksRequiredDew: boolean;
  blockedBySeasonalOnly: boolean;
  availableDewForItem: number;
  isShopAdmin: boolean;
  isPurchasing: boolean;
  isEquipping: boolean;
  isGiftPanelOpen: boolean;
  setIsGiftPanelOpen: React.Dispatch<React.SetStateAction<boolean>>;
  friendsList: FriendMember[];
  giftRecipientId: string;
  setGiftRecipientId: React.Dispatch<React.SetStateAction<string>>;
  giftMessage: string;
  setGiftMessage: React.Dispatch<React.SetStateAction<string>>;
  isSendingGift: boolean;
  onSendGift: () => void;
  onPurchase: (item: ShopItem, currency: 'dew' | 'idr') => void;
  onEquip: (item: ShopItem) => void;
  onToggleWishlist: (e: React.MouseEvent, item: ShopItem) => void;
  onOpenEditProduct: (item: ShopItem) => void;
  onDeleteProduct: (e: React.MouseEvent, itemId: string) => void;
  onClose: () => void;
  onNavigateSection?: (section: string) => void;
  onOpenDewTopup?: () => void;
}

export function ShopItemModalActions({
  item,
  ownedItemIds,
  wishlistedItemIds,
  balance,
  canUseDew,
  isPaidDewOnly,
  itemCostDew,
  lacksRequiredDew,
  blockedBySeasonalOnly,
  availableDewForItem,
  isShopAdmin,
  isPurchasing,
  isEquipping,
  isGiftPanelOpen,
  setIsGiftPanelOpen,
  friendsList,
  giftRecipientId,
  setGiftRecipientId,
  giftMessage,
  setGiftMessage,
  isSendingGift,
  onSendGift,
  onPurchase,
  onEquip,
  onToggleWishlist,
  onOpenEditProduct,
  onDeleteProduct,
  onClose,
  onNavigateSection,
  onOpenDewTopup,
}: ShopItemModalActionsProps) {
  const { t, locale } = useTranslation();

  return (
    <div className="space-y-2.5">
      {ownedItemIds.has(item.id) ? (
        item.category === 'profile_badge' ? (
          <Button
            size="sm"
            variant="default"
            onClick={() => {
              onClose();
              openBadgesModal({ initialBadgeId: resolveShopBadgeArtworkId(item.id) });
            }}
            className="w-full h-9 font-bold text-xs cursor-pointer flex items-center justify-center gap-2 shadow-xs bg-primary hover:bg-primary/90 text-primary-foreground"
          >
            <Sparkles className="size-3.5" />
            <span>{t('Lihat di Lencana Anda')}</span>
          </Button>
        ) : (
          <Button
            size="sm"
            variant="default"
            disabled={isEquipping}
            onClick={() => onEquip(item)}
            className="w-full h-9 font-bold text-xs cursor-pointer flex items-center justify-center gap-2 shadow-xs bg-primary hover:bg-primary/90 text-primary-foreground"
          >
            {isEquipping ? <Loader2 className="size-3.5 animate-spin" /> : <Sparkles className="size-3.5" />}
            <span>{t('Pasang ke Profil Anda')}</span>
          </Button>
        )
      ) : (
        <div className="space-y-2">
          <div className="grid grid-cols-1 gap-2">
            {canUseDew ? (
              <>
                <Button
                  size="sm"
                  variant="default"
                  disabled={isPurchasing || lacksRequiredDew}
                  onClick={() => onPurchase(item, 'dew')}
                  className="w-full h-9 font-bold text-xs cursor-pointer flex items-center justify-center gap-1.5 shadow-xs bg-primary hover:bg-primary/90 text-primary-foreground"
                >
                  {isPurchasing ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <>
                      <Droplet className="size-3.5 shrink-0" />
                      <span className="truncate">
                        {t('Beli')} ({itemCostDew} {isPaidDewOnly ? t('Dew Permanen') : 'Dew'})
                      </span>
                    </>
                  )}
                </Button>
                {lacksRequiredDew && onOpenDewTopup && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={onOpenDewTopup}
                    className={cn(
                      'w-full h-8 font-bold text-xs cursor-pointer flex items-center justify-center gap-1.5',
                      isPaidDewOnly
                        ? 'border-currency-dew-paid/50 text-currency-dew-paid-text hover:bg-currency-dew-paid/10'
                        : 'border-currency-dew/50 text-currency-dew-text hover:bg-currency-dew/10',
                    )}
                  >
                    <Droplet className="size-3.5 shrink-0" />
                    <span>{isPaidDewOnly ? t('Dew Permanen kurang — Top Up Dew') : t('Saldo Dew kurang — Top Up Dew')}</span>
                  </Button>
                )}
              </>
            ) : (
              <Button
                size="sm"
                variant="default"
                disabled={isPurchasing}
                onClick={() => onPurchase(item, 'idr')}
                className="w-full h-9 font-bold text-xs cursor-pointer flex items-center justify-center gap-1.5 shadow-xs bg-primary hover:bg-primary/90 text-primary-foreground"
              >
                <ShoppingBag className="size-3.5" />
                <span className="truncate">{t('Beli')} IDR {(item?.priceIdr ?? 0).toLocaleString(locale === 'en' ? 'en-US' : 'id-ID')}</span>
              </Button>
            )}
          </div>

          <div className="flex items-center justify-between gap-2 pt-1 border-t border-border/50">
            <div className="flex items-center gap-1">
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={(e) => onToggleWishlist(e, item)}
                className={cn(
                  "h-8 px-2.5 text-xs font-medium cursor-pointer gap-1.5",
                  wishlistedItemIds.has(item.id) ? "text-accent-pink-text hover:text-accent-pink-text bg-accent-pink/10" : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Heart
                  className={cn(
                    'size-3.5',
                    wishlistedItemIds.has(item.id) && 'text-accent-pink-text fill-accent-pink'
                  )}
                />
                <span>{wishlistedItemIds.has(item.id) ? t('Dalam Wishlist') : t('Wishlist')}</span>
              </Button>

              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => setIsGiftPanelOpen((v) => !v)}
                className={cn(
                  "h-8 px-2.5 text-xs font-medium cursor-pointer gap-1.5",
                  isGiftPanelOpen ? "text-primary bg-primary/10" : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Gift className="size-3.5" />
                <span>{t('Hadiahkan')}</span>
              </Button>
            </div>

            {isShopAdmin && (
              <div className="flex items-center gap-1.5 shrink-0">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenEditProduct(item);
                  }}
                  className="h-8 px-2.5 text-xs font-semibold cursor-pointer text-muted-foreground hover:text-foreground gap-1"
                  title={t('Edit Item')}
                >
                  <Pencil className="size-3.5" />
                  <span className="hidden sm:inline">{t('Edit')}</span>
                </Button>

                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteProduct(e, item.id);
                    onClose();
                  }}
                  className="h-8 px-2.5 text-xs font-semibold cursor-pointer text-destructive-text hover:text-destructive-foreground hover:bg-destructive-solid hover:border-destructive border border-border/80 bg-background/80 shrink-0 transition-colors gap-1"
                  title={t('Hapus Item')}
                >
                  <Trash2 className="size-3.5" />
                  <span className="hidden sm:inline">{t('Hapus')}</span>
                </Button>
              </div>
            )}
          </div>

          {isGiftPanelOpen && (
            <ShopItemGiftPanel
              balance={balance}
              friendsList={friendsList}
              giftRecipientId={giftRecipientId}
              setGiftRecipientId={setGiftRecipientId}
              giftMessage={giftMessage}
              setGiftMessage={setGiftMessage}
              isSendingGift={isSendingGift}
              onSend={onSendGift}
              onCancel={() => setIsGiftPanelOpen(false)}
            />
          )}

          {lacksRequiredDew && (
            <ShopItemDewNotice
              isPaidDewOnly={isPaidDewOnly}
              blockedBySeasonalOnly={blockedBySeasonalOnly}
              availableDewForItem={availableDewForItem}
              itemCostDew={itemCostDew}
              onOpenDewTopup={onOpenDewTopup}
              onNavigateSection={onNavigateSection}
              onClose={onClose}
            />
          )}
        </div>
      )}
    </div>
  );
}
