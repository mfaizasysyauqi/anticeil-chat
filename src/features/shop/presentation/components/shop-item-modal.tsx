import { useState, useEffect } from 'react';
import { Sparkles, ShoppingBag } from 'lucide-react';
import { MediumDialog } from '@/shared/ui/medium-dialog';
import { detectShopMediaFormat } from '@/shared/utils/upload';
import { profileApi, type UserProfileData } from '@/features/profile/data/datasources/profile-api';
import { friendsApi } from '@/features/friends/data/datasources/friends-api';
import type { FriendMember } from '@/features/friends/index';
import { api } from '@/core/network/api';
import { toast } from 'sonner';
import { useUserBadges } from '@/features/badges/index';
import { isOfficialDeveloperUser } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import type { ShopItem, ShopBalance } from '@/features/shop/data/datasources/shop-api';
import { ShopItemPreview } from '@/features/shop/presentation/components/shop-item-preview';
import { ShopItemPricing } from '@/features/shop/presentation/components/shop-item-pricing';
import { ShopItemModalActions } from '@/features/shop/presentation/components/shop-item-modal-actions';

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
  const { t } = useTranslation();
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

        <ShopItemModalActions
          item={item}
          ownedItemIds={ownedItemIds}
          wishlistedItemIds={wishlistedItemIds}
          balance={balance}
          canUseDew={canUseDew}
          isPaidDewOnly={isPaidDewOnly}
          itemCostDew={itemCostDew}
          lacksRequiredDew={lacksRequiredDew}
          blockedBySeasonalOnly={blockedBySeasonalOnly}
          availableDewForItem={availableDewForItem}
          isShopAdmin={isShopAdmin}
          isPurchasing={isPurchasing}
          isEquipping={isEquipping}
          isGiftPanelOpen={isGiftPanelOpen}
          setIsGiftPanelOpen={setIsGiftPanelOpen}
          friendsList={friendsList}
          giftRecipientId={giftRecipientId}
          setGiftRecipientId={setGiftRecipientId}
          giftMessage={giftMessage}
          setGiftMessage={setGiftMessage}
          isSendingGift={isSendingGift}
          onSendGift={handleSendShopGift}
          onPurchase={onPurchase}
          onEquip={onEquip}
          onToggleWishlist={onToggleWishlist}
          onOpenEditProduct={onOpenEditProduct}
          onDeleteProduct={onDeleteProduct}
          onClose={onClose}
          onNavigateSection={onNavigateSection}
          onOpenDewTopup={onOpenDewTopup}
        />
      </div>
    </MediumDialog>
  );
}
