import React from 'react';
import { Calendar, Smile } from 'lucide-react';
import dayjs from 'dayjs';
import 'dayjs/locale/id';
import { CommunityAvatar } from '@/shared/ui/chat-avatar';
import { ProfilePopupSkeleton } from '@/shared/ui/profile-popup-skeleton';
import { DisplayNameText } from '@/shared/ui/display-name-text';
import { ProfileEffectOverlay, ProfileFrameOverlay } from '@/shared/ui/profile-cosmetic-overlay';
import { getProfileFrameClassName } from '@/shared/contracts/profile/profile-constants';
import { PROFILE_CARD_LAYOUT } from '@/shared/contracts/profile/profile-layout';
import type { UserProfileData } from '@/shared/api/profile/profile-api';
import { UserBadgeStrip } from '@/shared/ui/badges/user-badge-strip';;
import { cn, formatUsername } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import type { ShopItem } from '@/shared/api/shop/shop-api';

export interface ShopItemProfilePreviewProps {
  item: ShopItem;
  currentUser?: any;
  profileData: UserProfileData | null;
  badges: React.ComponentProps<typeof UserBadgeStrip>['badges'];
  useSkeletonPreview: boolean;
  onToggleSkeletonPreview: () => void;
  playTriggerKey: string;
  primaryMedia: string | undefined;
  webpMedia: string | undefined;
  staticMedia: string | undefined;
}

export function ShopItemProfilePreview({
  item,
  currentUser,
  profileData,
  badges,
  useSkeletonPreview,
  onToggleSkeletonPreview,
  playTriggerKey,
  primaryMedia,
  webpMedia,
  staticMedia,
}: ShopItemProfilePreviewProps) {
  const { t } = useTranslation();

  return (() => {
    const isEffect = item.category === 'profile_effect';
    const mediaSrc = primaryMedia;
    const showSkeleton = useSkeletonPreview || !currentUser?.id;

    const previewToggle = currentUser?.id ? (
      <button
        type="button"
        onClick={onToggleSkeletonPreview}
        className="absolute top-2.5 right-2.5 z-30 text-xss font-semibold px-2 py-1 rounded-full bg-background/80 hover:bg-background border border-border/70 text-foreground backdrop-blur-xs shadow-xs cursor-pointer transition-colors"
      >
        {useSkeletonPreview ? t('Profil Saya') : t('Template')}
      </button>
    ) : null;

    if (showSkeleton) {
      return (
        <>
          {previewToggle}
          <ProfilePopupSkeleton
            size="md"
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
    const previewScale =
      PROFILE_CARD_LAYOUT.TEMPLATE_WIDTHS_PX.md / PROFILE_CARD_LAYOUT.TEMPLATE_WIDTH_PX;
    const previewWidth = PROFILE_CARD_LAYOUT.TEMPLATE_WIDTHS_PX.md;
    const previewHeight = PROFILE_CARD_LAYOUT.TEMPLATE_HEIGHT_PX * previewScale;

    return (
      <>
        {previewToggle}
        <div
          className="relative shrink-0 select-none"
          style={{ width: previewWidth, height: previewHeight }}
        >
          <div
            className="absolute left-0 top-0 origin-top-left"
            style={{
              width: PROFILE_CARD_LAYOUT.TEMPLATE_WIDTH_PX,
              height: PROFILE_CARD_LAYOUT.TEMPLATE_HEIGHT_PX,
              transform: `scale(${previewScale})`,
            }}
          >
            <div
              className={cn(
                'relative flex h-full flex-col rounded-2xl bg-card overflow-visible z-10 select-none',
                frameClass,
              )}
            >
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

        <div className="relative z-10 flex min-h-0 flex-1 flex-col overflow-hidden rounded-[inherit]">
        <div
          className={cn(
            'w-full relative bg-cover bg-center overflow-hidden flex flex-col justify-end shrink-0',
            PROFILE_CARD_LAYOUT.BANNER_HEIGHT_CLASS,
          )}
          style={{
            backgroundColor: bannerUrl ? undefined : bannerColor,
            backgroundImage: bannerUrl ? `url(${bannerUrl})` : undefined,
          }}
        >
          <div className="absolute inset-0 bg-gradient-to-t from-card via-card/75 via-40% to-transparent pointer-events-none z-10" />

          <div className="relative z-20 px-3.5 pb-2.5 flex items-end justify-between gap-2">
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
                  className="text-base font-black text-foreground leading-tight truncate tracking-tight"
                />
                {pronouns && (
                  <span className="text-2xs text-muted-foreground font-normal shrink-0">
                    ({pronouns})
                  </span>
                )}
              </div>
              <div className="text-2xs text-muted-foreground font-mono truncate mt-1">
                {formatUsername(resolvedHandle)}
              </div>
            </div>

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

        <div className="relative flex min-h-0 flex-1 flex-col justify-between px-3.5 pt-3 pb-3.5">
          <div className="space-y-2.5">
            <UserBadgeStrip badges={badges} size="xs" />

            <div className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg bg-card/60 border border-border/50 text-xs text-foreground">
              <Smile className="size-3.5 text-primary shrink-0" />
              <span className="truncate italic">"{resolvedThought}"</span>
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="h-px bg-border/60" />

            <div className="space-y-1">
              <div className="text-xss font-bold label-caps text-muted-foreground">
                {t('TENTANG SAYA')}
              </div>
              {resolvedBio ? (
                <p className="text-xs text-muted-foreground/90 bg-card/40 p-2 rounded-md border border-border/40 line-clamp-3">
                  {resolvedBio}
                </p>
              ) : (
                <p className="text-xs text-muted-foreground/60 italic">
                  {t('Belum ada bio yang ditulis.')}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-1">
            <div className="text-xss font-bold label-caps text-muted-foreground">
              {t('Anggota Sejak')}
            </div>
            <div className="flex items-center gap-1.5 text-xs text-foreground/90">
              <Calendar className="size-3.5 text-primary shrink-0" />
              <span>{memberSinceFormatted}</span>
            </div>
          </div>
        </div>
        </div>
            </div>
          </div>
        </div>
      </>
    );
  })();
}
