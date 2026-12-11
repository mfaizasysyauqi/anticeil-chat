import React, { useState, useEffect } from 'react';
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
import { MediumDialog } from '@/shared/ui/medium-dialog';
import { Button } from '@/shared/ui/button';
import { detectShopMediaFormat } from '@/shared/utils/upload';
import { profileApi, type UserProfileData } from '@/features/profile/api/profile-api';
import { friendsApi } from '@/features/friends/api/friends-api';
import type { FriendMember } from '@/features/friends';
import { api } from '@/core/network/api';
import { toast } from 'sonner';
import { useUserBadges, openBadgesModal } from '@/features/badges';
import { cn, isOfficialDeveloperUser } from '@/shared/utils';
import { useTranslation } from '@/core/i18n';
import type { ShopItem, ShopBalance } from '../api/shop-api';
import { ShopItemPreview } from './shop-item-preview';
import { ShopItemPricing } from './shop-item-pricing';
import { ShopItemGiftPanel } from './shop-item-gift-panel';

export interface ShopItemModalProps {
  open: boolean;
  item: ShopItem | null;
  onClose: () => void;
  currentUser?: any;
  balance: ShopBalance;
  ownedItemIds: Set<string>;
  wishlistedItemIds: Set<string>;
  isPurchasing: boolean;
  isEquipping: boolean;
  onPurchase: (item: ShopItem, currency: 'dew' | 'idr') => void;
  onEquip: (item: ShopItem) => void;
  onToggleWishlist: (e: React.MouseEvent, item: ShopItem) => void;
  onOpenEditProduct: (item: ShopItem) => void;
  onDeleteProduct: (e: React.MouseEvent, itemId: string) => void;
  onNavigateSection?: (section: string) => void;
  onOpenDewTopup?: () => void;
}

export function ShopItemModal({
  open,
  item,
  onClose,
  currentUser,
  balance,
  ownedItemIds,
  wishlistedItemIds,
  isPurchasing,
  isEquipping,
  onPurchase,
  onEquip,
  onToggleWishlist,
  onOpenEditProduct,
  onDeleteProduct,
  onNavigateSection,
  onOpenDewTopup,
}: ShopItemModalProps) {
  const { t, locale } = useTranslation();
  const [profileData, setProfileData] = useState<UserProfileData | null>(null);
  const [useSkeletonPreview, setUseSkeletonPreview] = useState(false);
  const [replayCount, setReplayCount] = useState(0);
  const [isGiftPanelOpen, setIsGiftPanelOpen] = useState(false);
  const [friendsList, setFriendsList] = useState<FriendMember[]>([]);
  const [giftRecipientId, setGiftRecipientId] = useState('');
  const [giftMessage, setGiftMessage] = useState('');
  const [isSendingGift, setIsSendingGift] = useState(false);
  const { summary: badgesSummary } = useUserBadges(
    open ? currentUser?.id : undefined,
    true,
  );

  useEffect(() => {
    if (
      !open ||
      !currentUser?.id ||
      (item?.category !== 'profile_effect' && item?.category !== 'profile_frame')
    ) {
      return;
    }
    let active = true;
    profileApi
      .getProfile(currentUser.id)
      .then((data) => {
        if (active && data) setProfileData(data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [open, currentUser?.id, item?.category]);

  useEffect(() => {
    if (!open) {
      setReplayCount(0);
      setIsGiftPanelOpen(false);
      setGiftRecipientId('');
      setGiftMessage('');
      return;
    }
    if (isGiftPanelOpen && friendsList.length === 0) {
      friendsApi.getFriends().then(setFriendsList).catch(() => {});
    }
  }, [open, isGiftPanelOpen, friendsList.length]);

  if (!item) return null;

  const canUseDew = item.allowDew !== false && (item.priceDew ?? item.priceOrbs ?? 0) > 0;
  const itemCostDew = item.priceDew ?? item.priceOrbs ?? 0;
  const isPaidDewOnly = Boolean(item.paidOnly);
  const availableDewForItem = isPaidDewOnly
    ? (balance.paidDew ?? 0)
    : (balance.dew ?? balance.orbs ?? 0);
  const lacksRequiredDew = canUseDew && availableDewForItem < itemCostDew;
  const blockedBySeasonalOnly = isPaidDewOnly && lacksRequiredDew && (balance.seasonalDew ?? 0) >= itemCostDew;
  const isShopAdmin = isOfficialDeveloperUser(currentUser);

  const handleSendShopGift = async () => {
    if (!giftRecipientId) {
      toast.error(t('Pilih teman penerima hadiah terlebih dahulu.'));
      return;
    }
    setIsSendingGift(true);
    try {
      const giftRes = await api.post<{ newBalance?: ShopBalance }>('/v1/community/shop/gift', {
        itemId: item.id,
        recipientId: giftRecipientId,
        note: giftMessage.trim(),
      });
      if (giftRes?.newBalance) {
        window.dispatchEvent(new CustomEvent('anticeil_balance_changed', { detail: giftRes.newBalance }));
      }
      toast.success(t('Hadiah "{{name}}" berhasil dikirim!', { name: item.name }));
      setIsGiftPanelOpen(false);
      setGiftMessage('');
    } catch (err: any) {
      toast.error(err?.message || t('Gagal mengirim hadiah shop.'));
    } finally {
      setIsSendingGift(false);
    }
  };

  return (
    <MediumDialog
      open={open}
      onOpenChange={(isOpen) => !isOpen && onClose()}
      icon={<ShoppingBag className="w-4 h-4 text-primary" />}
      title={item.name}
      bodyClassName="p-0 space-y-0"
      className="sm:max-w-md"
    >
      <ShopItemPreview
        item={item}
        currentUser={currentUser}
        replayCount={replayCount}
        onReplay={() => setReplayCount((c) => c + 1)}
        useSkeletonPreview={useSkeletonPreview}
        onToggleSkeletonPreview={() => setUseSkeletonPreview((prev) => !prev)}
        profileData={profileData}
        badges={badgesSummary?.badges || []}
      />

      <div className="p-4 sm:p-5 space-y-3.5 sm:space-y-4">
        <div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-xss font-bold text-primary uppercase tracking-wider truncate">
              {t(item.collection || 'ANTICEIL NATIVE')}
            </span>
            {item.badge && (
              <span className="px-2 py-0.5 rounded-full bg-primary/20 text-primary text-[9px] font-bold uppercase border border-primary/30 shrink-0">
                {t(item.badge)}
              </span>
            )}
          </div>
          <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
            {t(item.description)}
          </p>
          {(() => {
            const badges = [
              detectShopMediaFormat(item.animatedUrl || item.gifUrl || item.previewIcon, null, 'primary'),
              item.webpUrl ? 'WebP 60fps' : null,
              item.staticFrameSrc || item.staticImageUrl ? 'PNG Reduced Motion' : null,
              item.videoUrl ? `${detectShopMediaFormat(item.videoUrl, null, 'video') || 'VIDEO'} Promo` : null,
            ].filter(Boolean) as string[];
            if (badges.length === 0) return null;
            return (
              <div className="flex flex-wrap items-center gap-1.5 mt-2">
                {badges.map((fmt) => (
                  <span
                    key={fmt}
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-muted/70 border border-border/60 text-[9px] font-bold text-muted-foreground tracking-wider uppercase"
                  >
                    {fmt.includes('Promo') && <Sparkles className="w-2.5 h-2.5 text-primary" />}
                    {fmt}
                  </span>
                ))}
              </div>
            );
          })()}
        </div>

        <ShopItemPricing
          item={item}
          canUseDew={canUseDew}
          isPaidDewOnly={isPaidDewOnly}
          itemCostDew={itemCostDew}
        />

        <div className="space-y-2.5">
          {ownedItemIds.has(item.id) ? (
            item.category === 'profile_badge' ? (
              <Button
                size="sm"
                variant="default"
                onClick={() => {
                  onClose();
                  openBadgesModal({ initialBadgeId: 'dew_apprentice' });
                }}
                className="w-full h-9 font-bold text-xs cursor-pointer flex items-center justify-center gap-2 shadow-xs bg-primary hover:bg-primary/90 text-primary-foreground"
              >
                <Sparkles className="w-3.5 h-3.5" />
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
                {isEquipping ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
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
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <>
                          <Droplet className="w-3.5 h-3.5 shrink-0" />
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
                        <Droplet className="w-3.5 h-3.5 shrink-0" />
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
                    <ShoppingBag className="w-3.5 h-3.5" />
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
                        'w-3.5 h-3.5',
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
                    <Gift className="w-3.5 h-3.5" />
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
                      <Pencil className="w-3.5 h-3.5" />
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
                      <Trash2 className="w-3.5 h-3.5" />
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
                  onSend={handleSendShopGift}
                  onCancel={() => setIsGiftPanelOpen(false)}
                />
              )}

              {lacksRequiredDew && (
                <div
                  className={cn(
                    'flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-2 text-2xs text-muted-foreground p-2 sm:p-2.5 rounded-xl border',
                    isPaidDewOnly
                      ? 'bg-currency-dew-paid/10 border-currency-dew-paid/30'
                      : 'bg-currency-dew/10 border-currency-dew/30',
                  )}
                >
                  <span className="leading-snug">
                    {isPaidDewOnly
                      ? blockedBySeasonalOnly
                        ? t('Item Kolektor hanya menerima Dew Permanen ({{paid}} / {{cost}}). Dew Musiman dari Misi Anda hanya berlaku untuk item reguler.', {
                            paid: availableDewForItem,
                            cost: itemCostDew,
                          })
                        : t('Saldo Dew Permanen belum cukup ({{paid}} / {{cost}}). Isi via Top Up Dew atau langganan Pollen/Nectar/Royal.', {
                            paid: availableDewForItem,
                            cost: itemCostDew,
                          })
                      : `${t('Saldo Dew belum cukup')} (${availableDewForItem} / ${itemCostDew}). ${t('Kumpulkan lewat Misi atau langganan Pollen/Nectar/Royal.')}`}
                  </span>
                  {isPaidDewOnly ? (
                    onOpenDewTopup && (
                      <button
                        type="button"
                        onClick={onOpenDewTopup}
                        className="text-currency-dew-paid-text hover:underline font-bold cursor-pointer shrink-0 self-start sm:self-auto"
                      >
                        {t('Top Up Dew')}
                      </button>
                    )
                  ) : (
                    onNavigateSection && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onNavigateSection('quests');
                        }}
                        className="text-currency-dew-text hover:underline font-bold cursor-pointer shrink-0 self-start sm:self-auto"
                      >
                        {t('Buka Misi')}
                      </button>
                    )
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </MediumDialog>
  );
}
