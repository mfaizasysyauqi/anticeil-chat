import { useState, useEffect, useMemo } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Heart,
  RotateCcw,
  Share2,
  Sparkles,
  X,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/shared/ui/dialog';
import { AnticeilAvatarMannequin } from '@/shared/ui/anticeil-avatar-mannequin';
import { NameplateRowPreview } from '@/shared/ui/nameplate-renderer';
import { ProfilePopupSkeleton } from '@/shared/ui/profile-popup-skeleton';
import { BadgeArtwork, resolveShopBadgeArtworkId } from '@/shared/ui/badges/badge-artwork';
import { friendsApi } from '@/shared/api/friends/friends-api';
import type { FriendMember } from '@/shared/contracts/friends/index';
import { api } from '@/core/network/api';
import { toast } from 'sonner';
import { cn, isOfficialDeveloperUser } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import { ITEM_TYPE_OPTIONS, SHOP_BUNDLE_CHILDREN } from '@/shared/contracts/shop/shop-constants';
import { getProfileEffectPreviewUrl } from '@/shared/contracts/profile/profile-constants';
import { getBuiltinBlenderMedia } from '@/shared/contracts/profile/profile-constants';
import type { ShopItem, ShopBalance } from '@/shared/api/shop/shop-api';
import { ShopItemPricing } from '@/features/shop/presentation/components/shop-item-pricing';
import { ShopItemModalActions } from '@/features/shop/presentation/components/shop-item-modal-actions';
import { ShopItemContextStage } from '@/features/shop/presentation/components/shop-item-context-stage';

export interface ShopItemModalProps {
  open: boolean;
  item: ShopItem | null;
  allItems?: ShopItem[];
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

function resolveBundleChildren(item: ShopItem | null, allItems: ShopItem[]): ShopItem[] {
  if (!item || item.category !== 'bundle') return [];
  const ids = SHOP_BUNDLE_CHILDREN[item.id] || [];
  return ids
    .map((childId) => {
      const found = allItems.find((entry) => entry.id === childId);
      if (found) return found;
      const media = getBuiltinBlenderMedia(childId);
      if (!media) return null;
      const category = childId.endsWith('_frame')
        ? 'profile_frame'
        : childId.endsWith('_plate')
          ? 'nameplate'
          : childId.endsWith('_fx')
            ? 'profile_effect'
            : 'avatar_decoration';
      return {
        id: childId,
        name: childId,
        category,
        description: item.description,
        animatedUrl: media.apng,
        webpUrl: media.webp,
        staticFrameSrc: media.png,
        previewIcon: media.png,
        collection: item.collection,
        priceDew: 0,
      } as ShopItem;
    })
    .filter(Boolean) as ShopItem[];
}

export function ShopItemModal({
  open,
  item,
  allItems = [],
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
  const [replayCount, setReplayCount] = useState(0);
  const [bundleIndex, setBundleIndex] = useState(0);
  const [isGiftPanelOpen, setIsGiftPanelOpen] = useState(false);
  const [friendsList, setFriendsList] = useState<FriendMember[]>([]);
  const [giftRecipientId, setGiftRecipientId] = useState('');
  const [giftMessage, setGiftMessage] = useState('');
  const [isSendingGift, setIsSendingGift] = useState(false);

  useEffect(() => {
    setBundleIndex(0);
    setReplayCount(0);
  }, [item?.id]);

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

  const bundleChildren = useMemo(
    () => resolveBundleChildren(item, allItems),
    [item, allItems],
  );

  if (!item) return null;

  const isBundle = item.category === 'bundle' && bundleChildren.length > 0;
  const activePreviewItem = isBundle
    ? bundleChildren[bundleIndex % bundleChildren.length]
    : item;

  const primaryMedia = activePreviewItem.animatedUrl || activePreviewItem.gifUrl || activePreviewItem.previewIcon;
  const webpMedia = activePreviewItem.webpUrl;
  const playTriggerKey = `${activePreviewItem.id}-${replayCount}`;

  const canUseDew = item.allowDew !== false && (item.priceDew ?? item.priceOrbs ?? 0) > 0;
  const itemCostDew = item.priceDew ?? item.priceOrbs ?? 0;
  const isPaidDewOnly = Boolean(item.paidOnly);
  const availableDewForItem = isPaidDewOnly
    ? (balance.paidDew ?? 0)
    : (balance.dew ?? balance.orbs ?? 0);
  const lacksRequiredDew = canUseDew && availableDewForItem < itemCostDew;
  const blockedBySeasonalOnly =
    isPaidDewOnly && lacksRequiredDew && (balance.seasonalDew ?? 0) >= itemCostDew;
  const isShopAdmin = isOfficialDeveloperUser(currentUser);
  const isWishlisted = wishlistedItemIds.has(item.id);
  const activeCategoryLabel =
    ITEM_TYPE_OPTIONS.find((opt) => opt.id === activePreviewItem.category)?.label ||
    activePreviewItem.category;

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
        window.dispatchEvent(
          new CustomEvent('anticeil_balance_changed', { detail: giftRes.newBalance }),
        );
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

  const handleShareItem = async () => {
    const shareUrl = `${window.location.origin}/shop?item=${encodeURIComponent(item.id)}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      toast.success(t('Tautan produk disalin!'));
    } catch {
      toast.error(t('Gagal menyalin tautan.'));
    }
  };

  const renderLeftStandaloneHero = () => {
    const target = activePreviewItem;
    const targetMedia = target.animatedUrl || target.gifUrl || target.previewIcon;
    if (target.category === 'avatar_decoration' || target.category === 'animated_avatar') {
      const isAnim = target.category === 'animated_avatar';
      return (
        <AnticeilAvatarMannequin
          size="xl"
          avatarUrl={isAnim ? targetMedia || currentUser?.avatar : currentUser?.avatar}
          avatarWebpUrl={isAnim ? target.webpUrl : undefined}
          avatarStaticUrl={isAnim ? target.staticFrameSrc || target.staticImageUrl : undefined}
          decorationId={!isAnim ? target.id : undefined}
          decorationImageUrl={!isAnim ? targetMedia : undefined}
          decorationWebpUrl={!isAnim ? target.webpUrl : undefined}
          decorationStaticUrl={!isAnim ? target.staticFrameSrc || target.staticImageUrl : undefined}
          preferWebp={false}
          playMode="loop"
          playTrigger={playTriggerKey}
        />
      );
    }
    if (target.category === 'nameplate') {
      return (
        <div className="w-full max-w-[260px]">
          <NameplateRowPreview
            nameplateId={target.id}
            imageUrl={targetMedia}
            webpUrl={target.webpUrl}
            staticUrl={target.staticFrameSrc || target.staticImageUrl}
            preferWebp={false}
            playMode="always-once"
            playTrigger={playTriggerKey}
            displayName={currentUser?.name}
            userId={currentUser?.id}
            avatarUrl={currentUser?.avatar}
            className="border border-border/70 bg-card shadow-lg"
          />
        </div>
      );
    }
    if (target.category === 'profile_frame' || target.category === 'profile_effect') {
      return (
        <div className="scale-90">
          <ProfilePopupSkeleton
            size="sm"
            frameId={target.category === 'profile_frame' ? target.id : undefined}
            frameImageUrl={target.category === 'profile_frame' ? targetMedia : undefined}
            frameWebpUrl={target.category === 'profile_frame' ? target.webpUrl : undefined}
            frameStaticUrl={
              target.category === 'profile_frame'
                ? target.staticFrameSrc || target.staticImageUrl
                : undefined
            }
            effectId={target.category === 'profile_effect' ? target.id : undefined}
            effectImageUrl={target.category === 'profile_effect' ? targetMedia : undefined}
            effectWebpUrl={target.category === 'profile_effect' ? target.webpUrl : undefined}
            effectStaticUrl={
              target.category === 'profile_effect'
                ? getProfileEffectPreviewUrl(target.id, target.staticFrameSrc || target.staticImageUrl)
                : undefined
            }
            preferWebp={false}
            playMode={target.category === 'profile_frame' ? 'loop' : 'always-once'}
            playTrigger={playTriggerKey}
          />
        </div>
      );
    }
    if (target.category === 'profile_badge') {
      return <BadgeArtwork badgeId={resolveShopBadgeArtworkId(target.id)} size="lg" />;
    }
    return (
      <AnticeilAvatarMannequin
        size="lg"
        avatarUrl={currentUser?.avatar}
        decorationImageUrl={targetMedia}
        preferWebp={false}
      />
    );
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent
        showCloseButton={false}
        className="w-[94vw] max-w-[94vw] sm:max-w-4xl p-0 overflow-hidden bg-card border-border gap-0 rounded-2xl shadow-2xl max-h-[90vh] flex flex-col md:flex-row"
      >
        <DialogTitle className="sr-only">{item.name}</DialogTitle>
        <DialogDescription className="sr-only">{t(item.description)}</DialogDescription>

        {/* LEFT COLUMN: Standalone Hero + Bundle Switcher + Pricing & Actions */}
        <div className="w-full md:w-[328px] lg:w-[356px] shrink-0 bg-card border-b md:border-b-0 md:border-r border-border p-5 sm:p-6 flex flex-col justify-between gap-5 overflow-y-auto custom-scrollbar">
          {/* Top standalone item preview */}
          <div className="min-h-[120px] flex items-center justify-center py-2">
            {renderLeftStandaloneHero()}
          </div>

          <div className="space-y-4">
            {/* Title & Description / Bundle Picker */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-lg font-black text-foreground tracking-tight leading-snug">
                  {item.name}
                </h2>
                {item.badge && (
                  <span className="px-2 py-0.5 rounded-full bg-primary/15 text-primary text-3xs font-bold label-caps border border-primary/30 shrink-0">
                    {t(item.badge)}
                  </span>
                )}
              </div>

              {isBundle ? (
                <div className="space-y-2.5 pt-0.5">
                  <p className="text-xs font-medium text-muted-foreground">
                    {t('Paket berisi {{count}} item', { count: bundleChildren.length })}
                  </p>

                  {/* Bundle child thumbnail switcher */}
                  <div className="grid grid-cols-4 gap-2">
                    {bundleChildren.map((child, idx) => {
                      const thumbSrc =
                        child.staticFrameSrc || child.staticImageUrl || child.previewIcon;
                      const isSelected = idx === bundleIndex;
                      return (
                        <button
                          key={child.id}
                          type="button"
                          onClick={() => setBundleIndex(idx)}
                          title={child.name}
                          className={cn(
                            'aspect-square rounded-xl border bg-muted/40 p-1.5 flex items-center justify-center overflow-hidden cursor-pointer transition-all',
                            isSelected
                              ? 'border-primary ring-2 ring-primary/30 bg-primary/10'
                              : 'border-border hover:border-foreground/40',
                          )}
                        >
                          {thumbSrc ? (
                            <img
                              src={thumbSrc}
                              alt={child.name}
                              className="size-full object-contain"
                            />
                          ) : (
                            <Sparkles className="size-4 text-primary" />
                          )}
                        </button>
                      );
                    })}
                  </div>

                  <p className="text-xs text-muted-foreground">
                    <span className="font-semibold text-foreground">{activePreviewItem.name}</span>
                    {' · '}
                    <span>{t(activeCategoryLabel)}</span>
                  </p>
                </div>
              ) : (
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {t(item.description)}
                </p>
              )}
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
              onEquip={(target) => onEquip(isBundle && ownedItemIds.has(activePreviewItem.id) ? activePreviewItem : target)}
              onToggleWishlist={onToggleWishlist}
              onOpenEditProduct={onOpenEditProduct}
              onDeleteProduct={onDeleteProduct}
              onClose={onClose}
              onNavigateSection={onNavigateSection}
              onOpenDewTopup={onOpenDewTopup}
            />
          </div>
        </div>

        {/* RIGHT COLUMN: Discord-style Context Preview Stage */}
        <div className="flex-1 min-h-[340px] md:min-h-[480px] relative bg-muted/35 flex flex-col items-center justify-center p-5 sm:p-8 overflow-hidden">
          <div className="absolute inset-0 bg-radial from-primary/20 via-primary/5 to-transparent pointer-events-none" />

          {/* Top-left: Collection pill + Replay trigger */}
          <div className="absolute top-3.5 left-3.5 z-30 flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-background/80 backdrop-blur-md border border-border/70 text-xs font-bold text-foreground shadow-xs">
              <Sparkles className="size-3 text-primary" />
              <span>{t(item.collection || 'Anticeil Originals')}</span>
            </span>

            {(primaryMedia || webpMedia) && activePreviewItem.category !== 'profile_badge' && (
              <button
                type="button"
                onClick={() => setReplayCount((c) => c + 1)}
                className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-lg bg-background/80 hover:bg-background border border-border/70 text-foreground backdrop-blur-md shadow-xs cursor-pointer transition-colors"
                title={t('Putar ulang efek')}
              >
                <RotateCcw className="size-3 text-primary" />
                <span className="hidden sm:inline">{t('Putar Efek')}</span>
              </button>
            )}
          </div>

          {/* Top-right: Wishlist, Share, Close */}
          <div className="absolute top-3.5 right-3.5 z-30 flex items-center gap-1.5">
            <button
              type="button"
              onClick={(e) => onToggleWishlist(e, item)}
              className={cn(
                'size-8 rounded-lg border backdrop-blur-md flex items-center justify-center cursor-pointer transition-colors shadow-xs',
                isWishlisted
                  ? 'bg-destructive/15 border-destructive/40 text-destructive-text'
                  : 'bg-background/80 hover:bg-background border-border/70 text-foreground',
              )}
              title={isWishlisted ? t('Hapus dari Wishlist') : t('Tambah ke Wishlist')}
              aria-label={t('Wishlist')}
            >
              <Heart className={cn('size-4', isWishlisted && 'fill-current')} />
            </button>

            <button
              type="button"
              onClick={handleShareItem}
              className="size-8 rounded-lg bg-background/80 hover:bg-background border border-border/70 text-foreground backdrop-blur-md flex items-center justify-center cursor-pointer transition-colors shadow-xs"
              title={t('Salin tautan')}
              aria-label={t('Salin tautan')}
            >
              <Share2 className="size-4" />
            </button>

            <button
              type="button"
              onClick={onClose}
              className="size-8 rounded-lg bg-background/80 hover:bg-background border border-border/70 text-foreground backdrop-blur-md flex items-center justify-center cursor-pointer transition-colors shadow-xs"
              title={t('Tutup')}
              aria-label={t('Tutup')}
            >
              <X className="size-4" />
            </button>
          </div>

          {/* Bundle left/right carousel arrows */}
          {isBundle && bundleChildren.length > 1 && (
            <>
              <button
                type="button"
                onClick={() =>
                  setBundleIndex((i) => (i - 1 + bundleChildren.length) % bundleChildren.length)
                }
                className="absolute left-3 top-1/2 -translate-y-1/2 z-30 size-9 rounded-lg bg-background/80 hover:bg-background border border-border/70 text-foreground backdrop-blur-md flex items-center justify-center cursor-pointer transition-colors shadow-md"
                aria-label={t('Sebelumnya')}
              >
                <ChevronLeft className="size-4" />
              </button>
              <button
                type="button"
                onClick={() => setBundleIndex((i) => (i + 1) % bundleChildren.length)}
                className="absolute right-3 top-1/2 -translate-y-1/2 z-30 size-9 rounded-lg bg-background/80 hover:bg-background border border-border/70 text-foreground backdrop-blur-md flex items-center justify-center cursor-pointer transition-colors shadow-md"
                aria-label={t('Berikutnya')}
              >
                <ChevronRight className="size-4" />
              </button>
            </>
          )}

          {/* Context-aware live preview */}
          <div className="relative z-10 w-full flex items-center justify-center pt-8">
            <ShopItemContextStage
              item={activePreviewItem}
              currentUser={currentUser}
              playTriggerKey={playTriggerKey}
            />
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
