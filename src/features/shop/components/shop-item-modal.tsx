import React, { useState, useEffect } from 'react';
import {
  Heart,
  Sparkles,
  ShoppingBag,
  Loader2,
  Pencil,
  Trash2,
  Droplet,
  Calendar,
  Smile,
  Gift,
  RotateCcw,
} from 'lucide-react';
import dayjs from 'dayjs';
import 'dayjs/locale/id';
import { MediumDialog } from '@/components/ui/medium-dialog';
import { Button } from '@/components/ui/button';
import { CommunityAvatar } from '@/features/chat/components/chat-avatar';
import { AnticeilLogo } from '@/components/ui/anticeil-logo';
import { AnticeilAvatarMannequin } from '@/components/ui/anticeil-avatar-mannequin';
import { CosmeticMedia } from '@/components/ui/smart-gif-image';
import { detectShopMediaFormat } from '@/lib/upload';
import { ProfilePopupSkeleton } from '@/components/ui/profile-popup-skeleton';
import { DisplayNameText } from '@/features/profile/components/display-name-text';
import { NameplateRenderer } from '@/features/profile/components/nameplate-renderer';
import { ProfileEffectOverlay, ProfileFrameOverlay } from '@/features/profile/components/profile-cosmetic-overlay';
import { getProfileFrameClassName } from '@/features/profile/data/profile-constants';
import { profileApi, type UserProfileData } from '@/features/profile/api/profile-api';
import { friendsApi } from '@/features/friends/api/friends-api';
import type { FriendMember } from '@/features/friends';
import { api } from '@/lib/api';
import { toast } from 'sonner';
import { BadgeArtwork, UserBadgeStrip, useUserBadges, openBadgesModal } from '@/features/badges';
import { cn, formatUsername, isOfficialDeveloperUser } from '@/lib/utils';
import { useTranslation } from '@/core/i18n';
import type { ShopItem, ShopBalance } from '../api/shop-api';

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
      {/* Header Preview Banner with Real Animated Cosmetic / Promo Video in Action */}
      {(() => {
        const primaryMedia = item.animatedUrl || item.gifUrl || item.previewIcon;
        const webpMedia = item.webpUrl;
        const staticMedia = item.staticFrameSrc || item.staticImageUrl;
        const playTriggerKey = `${item.id}-${replayCount}`;

        return (
      <div
        className={cn(
          'relative bg-muted/30 flex items-center justify-center p-4 sm:p-5 border-b border-border/60 overflow-hidden shrink-0',
          item.category === 'profile_effect' || item.category === 'profile_frame'
            ? 'min-h-64 sm:min-h-72 py-4 sm:py-5'
            : 'h-36 sm:h-44',
        )}
      >
        {(primaryMedia || webpMedia) && item.category !== 'profile_badge' && (
          <button
            type="button"
            onClick={() => setReplayCount((c) => c + 1)}
            className="absolute top-2.5 left-2.5 z-30 inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-1 rounded-full bg-background/80 hover:bg-background border border-border/70 text-foreground backdrop-blur-xs shadow-xs cursor-pointer transition-colors"
            title={t('Putar ulang efek')}
          >
            <RotateCcw className="w-3 h-3 text-primary" />
            <span>{t('Putar Efek')}</span>
          </button>
        )}

        {item.category === 'avatar_decoration' ? (
          <AnticeilAvatarMannequin
            size="xl"
            avatarUrl={currentUser?.avatar}
            decorationId={item.id}
            decorationImageUrl={primaryMedia}
            decorationWebpUrl={webpMedia}
            decorationStaticUrl={staticMedia}
            preferWebp={false}
            playMode="always-once"
            playTrigger={playTriggerKey}
          />
        ) : item.category === 'animated_avatar' ? (
          <AnticeilAvatarMannequin
            size="xl"
            avatarUrl={primaryMedia || currentUser?.avatar}
            avatarWebpUrl={webpMedia}
            avatarStaticUrl={staticMedia}
            preferWebp={false}
            playMode="always-once"
            playTrigger={playTriggerKey}
          />
        ) : item.category === 'nameplate' ? (
          <div className="relative w-full max-w-[340px] h-14 sm:h-15 rounded-2xl bg-card border border-border/80 flex items-center px-3.5 gap-3 overflow-hidden shadow-2xl z-10 select-none">
            {primaryMedia || webpMedia || staticMedia ? (
              <CosmeticMedia
                src={primaryMedia}
                webpSrc={webpMedia}
                staticSrc={staticMedia}
                preferWebp={false}
                playMode="always-once"
                playTrigger={playTriggerKey}
                alt={item.name}
                className="absolute -inset-x-[1.6%] -inset-y-[5%] w-[103.2%] h-[110%] object-fill opacity-95 pointer-events-none select-none z-0"
                loading="eager"
              />
            ) : (
              <NameplateRenderer
                nameplateId={item.id}
                webpUrl={webpMedia}
                staticUrl={staticMedia}
                preferWebp={false}
                playMode="always-once"
                playTrigger={playTriggerKey}
              />
            )}
            {/* Scrim gradient for contrast */}
            <div className="absolute inset-0 bg-gradient-to-r from-scrim/80 via-scrim/40 to-transparent pointer-events-none z-[1]" />

            {/* Mannequin Avatar with Anticeil Logo and status dot */}
            <AnticeilAvatarMannequin
              size="md"
              avatarUrl={currentUser?.avatar}
              statusDot
              statusColor="hsl(var(--status-online))"
            />

            {/* Username display or Discord-style rounded placeholder pill */}
            {currentUser?.name ? (
              <div className="min-w-0 z-10 space-y-0.5">
                <div className="text-xs font-bold text-scrim-foreground drop-shadow-md flex items-center gap-2 leading-none">
                  <DisplayNameText name={currentUser.name} userId={currentUser.id} className="truncate" />
                  <span className="text-[8px] px-1.5 py-0.5 rounded bg-primary/40 text-primary-foreground font-bold shrink-0">{t('NAMECARD')}</span>
                </div>
                <p className="text-[10px] text-scrim-muted leading-none truncate">{t('Pratinjau tampilan namecard di chat')}</p>
              </div>
            ) : (
              <div className="w-28 sm:w-36 h-4 sm:h-4.5 rounded-full bg-scrim-foreground/20 backdrop-blur-md z-10" />
            )}
          </div>
        ) : item.category === 'profile_effect' || item.category === 'profile_frame' ? (
          (() => {
            const isEffect = item.category === 'profile_effect';
            const mediaSrc = primaryMedia;
            const showSkeleton = useSkeletonPreview || !currentUser?.id;

            const previewToggle = currentUser?.id ? (
              <button
                type="button"
                onClick={() => setUseSkeletonPreview((prev) => !prev)}
                className="absolute top-2.5 right-2.5 z-30 text-[10px] font-semibold px-2 py-1 rounded-full bg-background/80 hover:bg-background border border-border/70 text-foreground backdrop-blur-xs shadow-xs cursor-pointer transition-colors"
              >
                {useSkeletonPreview ? t('Profil Saya') : t('Template')}
              </button>
            ) : null;

            if (showSkeleton) {
              return (
                <>
                  {previewToggle}
                  <ProfilePopupSkeleton
                    size="lg"
                    effectId={isEffect ? item.id : undefined}
                    effectImageUrl={isEffect ? mediaSrc : undefined}
                    effectWebpUrl={isEffect ? webpMedia : undefined}
                    effectStaticUrl={isEffect ? staticMedia : undefined}
                    frameId={!isEffect ? item.id : undefined}
                    frameImageUrl={!isEffect ? mediaSrc : undefined}
                    frameWebpUrl={!isEffect ? webpMedia : undefined}
                    frameStaticUrl={!isEffect ? staticMedia : undefined}
                    preferWebp={false}
                    playMode="always-once"
                    playTrigger={playTriggerKey}
                    className="z-10 shadow-2xl"
                  />
                </>
              );
            }

            const frameClass =
              item.category === 'profile_frame'
                ? getProfileFrameClassName(item.id, 'border')
                : 'border border-border/80 shadow-2xl';
            const resolvedAvatar =
              profileData?.avatarUrl || currentUser?.imageUrl || currentUser?.avatar || null;
            const resolvedName = currentUser?.name || 'Anticeil Official';
            const resolvedHandle =
              currentUser?.username ||
              (currentUser?.email
                ? currentUser.email.split('@')[0].toLowerCase().replace(/[^a-z0-9_]/g, '')
                : 'anticeilofficial');
            const bannerColor = profileData?.bannerColor || 'var(--profile-default-banner)';
            const bannerUrl = profileData?.bannerUrl || currentUser?.bannerUrl || null;
            const pronouns = profileData?.pronouns || '';
            const resolvedThought =
              profileData?.statusThought || currentUser?.customStatus || t('Sedang online di Anticeil');
            const resolvedBio = profileData?.bio || currentUser?.bio || '';
            const memberSinceRaw =
              currentUser?.created || currentUser?.createdAt || profileData?.createdAt;
            const memberSinceFormatted = memberSinceRaw
              ? dayjs(memberSinceRaw).locale('id').format('D MMMM YYYY')
              : 'Anggota Aktif';

            return (
              <>
                {previewToggle}
                <div
                  className={cn(
                    'relative w-full max-w-[290px] sm:max-w-[310px] rounded-2xl bg-card overflow-visible z-10 select-none',
                    frameClass,
                  )}
                >
                {/* Full-card Profile Effect Ambient / Media Overlay (DRY Shared Component) */}
                {isEffect && (
                  <ProfileEffectOverlay
                    effectId={item.id}
                    imageUrl={mediaSrc}
                    webpUrl={webpMedia}
                    staticUrl={staticMedia}
                    preferWebp={false}
                    playMode="always-once"
                    playTrigger={playTriggerKey}
                  />
                )}

                {/* Custom Frame Media Overlay */}
                {item.category === 'profile_frame' && (
                  <ProfileFrameOverlay
                    frameId={item.id}
                    imageUrl={mediaSrc}
                    webpUrl={webpMedia}
                    staticUrl={staticMedia}
                    preferWebp={false}
                    playMode="always-once"
                    playTrigger={playTriggerKey}
                    alt={item.name}
                  />
                )}

                <div className="relative z-10 overflow-hidden rounded-[inherit]">
                {/* 1. Header Banner (Matching UserProfileDialog: Name & @handle Left + Avatar Right) */}
                <div
                  className="h-24 w-full relative bg-cover bg-center overflow-hidden flex flex-col justify-end shrink-0"
                  style={{
                    backgroundColor: bannerUrl ? undefined : bannerColor,
                    backgroundImage: bannerUrl ? `url(${bannerUrl})` : undefined,
                  }}
                >
                  <div className="absolute inset-0 bg-gradient-to-t from-card via-card/75 via-40% to-transparent pointer-events-none z-10" />

                  <div className="relative z-20 px-3 pb-2 flex items-end justify-between gap-2">
                    {/* Left: Display Name & @username */}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1">
                        <DisplayNameText
                          as="h3"
                          name={resolvedName}
                          userId={currentUser?.id}
                          displayNameStyle={
                            profileData?.displayNameStyle ||
                            profileData?.widgets?.displayNameStyle
                          }
                          className="text-sm font-black text-foreground leading-tight truncate tracking-tight"
                        />
                        {pronouns && (
                          <span className="text-[10px] text-muted-foreground font-normal shrink-0">
                            ({pronouns})
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-muted-foreground font-mono truncate mt-0.5">
                        {formatUsername(resolvedHandle)}
                      </div>
                    </div>

                    {/* Right: Circle Avatar inside banner bottom-right */}
                    <div className="relative rounded-full ring-3 ring-card bg-card shrink-0 shadow-xl">
                      <CommunityAvatar
                        name={resolvedName}
                        imageUrl={resolvedAvatar}
                        size={48}
                        showStatus
                        status="online"
                      />
                    </div>
                  </div>
                </div>

                {/* 2. Card Body below banner */}
                <div className="px-3 pt-2 pb-2.5 space-y-2 relative">
                  {/* Real Badges row */}
                  <UserBadgeStrip badges={badgesSummary?.badges || []} size="xs" />

                  {/* Custom Status Thought Pill */}
                  <div className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg bg-card/60 border border-border/50 text-[10px] text-foreground">
                    <Smile className="w-3 h-3 text-primary shrink-0" />
                    <span className="truncate italic">"{resolvedThought}"</span>
                  </div>

                  <div className="h-px bg-border/60" />

                  {/* Tentang Saya */}
                  <div className="space-y-0.5">
                    <div className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">
                      {t('TENTANG SAYA')}
                    </div>
                    {resolvedBio ? (
                      <p className="text-[10px] text-muted-foreground/90 bg-card/40 p-1.5 rounded-md border border-border/40 line-clamp-2">
                        {resolvedBio}
                      </p>
                    ) : (
                      <p className="text-[10px] text-muted-foreground/60 italic">
                        {t('Belum ada bio yang ditulis.')}
                      </p>
                    )}
                  </div>

                  {/* Anggota Sejak */}
                  <div className="space-y-0.5">
                    <div className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">
                      {t('Anggota Sejak')}
                    </div>
                    <div className="flex items-center gap-1.5 text-[10px] text-foreground/90">
                      <Calendar className="w-3 h-3 text-primary shrink-0" />
                      <span>{memberSinceFormatted}</span>
                    </div>
                  </div>
                </div>
                </div>
                </div>
              </>
            );
          })()
        ) : item.category === 'profile_badge' ? (
          <div className="relative flex flex-col items-center justify-center gap-2 z-10">
            <div className="relative flex items-center justify-center">
              <div className="absolute w-24 h-24 rounded-full bg-accent-purple/25 blur-2xl pointer-events-none" />
              <BadgeArtwork badgeId="dew_apprentice" size="hero" />
            </div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              {t('Profile Badge')}
            </span>
          </div>
        ) : (
          <div className="absolute inset-0 size-full overflow-hidden">
            {(primaryMedia || webpMedia || staticMedia || item.videoUrl) && (
              <CosmeticMedia
                src={primaryMedia}
                webpSrc={webpMedia}
                staticSrc={staticMedia}
                videoSrc={item.videoUrl}
                preferWebp={false}
                playMode="always-once"
                playTrigger={playTriggerKey}
                alt={item.name}
                className="absolute inset-0 size-full object-cover opacity-85 pointer-events-none select-none"
                loading="eager"
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-card/45 via-transparent to-transparent" />
            <div className="absolute bottom-3 left-4 flex items-center gap-2.5 z-10">
              <div className="size-8 rounded-full bg-card border border-border/60 backdrop-blur-xs flex items-center justify-center p-1.5 text-muted-foreground shrink-0">
                <AnticeilLogo useGradient={false} className="size-full" />
              </div>
              <div className="space-y-0.5">
                <div className="text-xs font-bold text-scrim-foreground drop-shadow-md truncate">{t(item.name)}</div>
                <div className="text-[10px] text-scrim-muted">{t('Overlay animasi latar profil')}</div>
              </div>
            </div>
          </div>
        )}
      </div>
        );
      })()}

      {/* Content Details */}
      <div className="p-4 sm:p-5 space-y-3.5 sm:space-y-4">
        <div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-bold text-primary uppercase tracking-wider truncate">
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

        {/* Pricing Box (Single Currency: Dew Only or IDR Only) */}
        <div className="p-2.5 sm:p-3 rounded-xl bg-muted/40 border border-border/80 flex items-center justify-between gap-3">
          {canUseDew ? (
            <>
              <div>
                <div className="text-[10px] text-muted-foreground font-semibold uppercase tracking-wider">
                  {isPaidDewOnly ? t('Eksklusif Dew Permanen') : t('Harga Eksklusif Toko Dew')}
                </div>
                {isPaidDewOnly && (
                  <div className="text-[10px] text-currency-dew-paid-text font-medium mt-0.5">
                    {t('Hanya Top Up / Langganan')}
                  </div>
                )}
              </div>
              <div
                className={cn(
                  'text-xs sm:text-sm font-bold flex items-center gap-1.5 shrink-0',
                  isPaidDewOnly ? 'text-currency-dew-paid-text' : 'text-currency-dew-text',
                )}
              >
                <Droplet className="w-4 h-4 shrink-0" />
                <span>{itemCostDew} {isPaidDewOnly ? t('Dew Permanen') : 'Dew'}</span>
              </div>
            </>
          ) : (
            <>
              <div className="text-[10px] text-muted-foreground font-semibold uppercase tracking-wider">
                {t('Harga Resmi')}
              </div>
              <div className="text-xs sm:text-sm font-bold text-foreground">
                IDR {(item?.priceIdr ?? 0).toLocaleString(locale === 'en' ? 'en-US' : 'id-ID')}
              </div>
            </>
          )}
        </div>

        {/* Actions - Responsive Grid: Zero Overflow on Mobile, Tablet & Desktop */}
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
              {/* Purchase Button (Dew Only OR IDR Only) */}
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

              {/* Secondary Actions: Wishlist, Gift, Edit, Delete */}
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
                <div className="p-3 rounded-xl border border-primary/30 bg-muted/30 space-y-2.5">
                  <div className="text-xs font-bold text-foreground flex items-center gap-1.5">
                    <Gift className="w-3.5 h-3.5 text-primary" />
                    <span>{t('Kirim Hadiah ke Teman')}</span>
                  </div>
                  <div className="text-[11px] text-muted-foreground">
                    {t('Menggunakan Dew Permanen ({{paid}} Dew tersedia).', {
                      paid: (balance.paidDew ?? balance.dew ?? 0).toLocaleString(),
                    })}
                  </div>
                  <select
                    value={giftRecipientId}
                    onChange={(e) => setGiftRecipientId(e.target.value)}
                    className="w-full h-8 px-2.5 rounded-lg bg-background border border-border text-xs text-foreground"
                  >
                    <option value="">{t('Pilih teman penerima...')}</option>
                    {friendsList.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name || f.username || f.id}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={giftMessage}
                    onChange={(e) => setGiftMessage(e.target.value)}
                    placeholder={t('Pesan ucapan opsional...')}
                    className="w-full h-8 px-2.5 rounded-lg bg-background border border-border text-xs text-foreground"
                  />
                  <div className="flex items-center justify-end gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => setIsGiftPanelOpen(false)}
                      className="h-7 text-xs cursor-pointer"
                    >
                      {t('Batal')}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      disabled={isSendingGift || !giftRecipientId}
                      onClick={handleSendShopGift}
                      className="h-7 text-xs font-bold bg-primary text-primary-foreground cursor-pointer"
                    >
                      {isSendingGift ? <Loader2 className="w-3 h-3 animate-spin" /> : t('Kirim Hadiah')}
                    </Button>
                  </div>
                </div>
              )}

              {lacksRequiredDew && (
                <div
                  className={cn(
                    'flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-2 text-[11px] text-muted-foreground p-2 sm:p-2.5 rounded-xl border',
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
