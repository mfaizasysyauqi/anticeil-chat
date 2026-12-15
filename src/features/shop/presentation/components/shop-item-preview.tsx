import React from 'react';
import { RotateCcw } from 'lucide-react';
import { AnticeilLogo } from '@/shared/ui/anticeil-logo';
import { AnticeilAvatarMannequin } from '@/shared/ui/anticeil-avatar-mannequin';
import { CosmeticMedia } from '@/shared/ui/smart-gif-image';
import { DisplayNameText } from '@/shared/ui/display-name-text';
import { useImageContrastTone } from '@/shared/hooks/use-image-contrast-tone';
import { NameplateRenderer } from '@/shared/ui/nameplate-renderer';
import { NAMEPLATE_LAYOUT } from '@/shared/contracts/profile/profile-layout';
import type { UserProfileData } from '@/shared/api/profile/profile-api';
import { BadgeArtwork } from '@/shared/ui/badges/badge-artwork';
import { UserBadgeStrip } from '@/shared/ui/badges/user-badge-strip';;
import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import type { ShopItem } from '@/shared/api/shop/shop-api';
import { ShopItemProfilePreview } from '@/features/shop/presentation/components/shop-item-profile-preview';
import { PROFILE_CARD_LAYOUT } from '@/shared/contracts/profile/profile-layout';

const PROFILE_PREVIEW_PANE_MIN_HEIGHT_PX =
  PROFILE_CARD_LAYOUT.TEMPLATE_HEIGHT_PX *
    (PROFILE_CARD_LAYOUT.TEMPLATE_WIDTHS_PX.md / PROFILE_CARD_LAYOUT.TEMPLATE_WIDTH_PX) *
    1.2 +
  24;

export interface ShopItemPreviewProps {
  item: ShopItem;
  currentUser?: any;
  replayCount: number;
  onReplay: () => void;
  useSkeletonPreview: boolean;
  onToggleSkeletonPreview: () => void;
  profileData: UserProfileData | null;
  badges: React.ComponentProps<typeof UserBadgeStrip>['badges'];
}

export function ShopItemPreview({
  item,
  currentUser,
  replayCount,
  onReplay,
  useSkeletonPreview,
  onToggleSkeletonPreview,
  profileData,
  badges,
}: ShopItemPreviewProps) {
  const { t } = useTranslation();
  const primaryMedia = item.animatedUrl || item.gifUrl || item.previewIcon;
  const webpMedia = item.webpUrl;
  const staticMedia = item.staticFrameSrc || item.staticImageUrl;
  const playTriggerKey = `${item.id}-${replayCount}`;
  const nameplateTone = useImageContrastTone(
    item.category === 'nameplate' ? staticMedia || webpMedia || primaryMedia : null,
  );
  const nameplateTextClass =
    nameplateTone === 'dark'
      ? 'text-white'
      : nameplateTone === 'light'
        ? 'text-neutral-950'
        : 'text-foreground';
  const isProfilePreview =
    item.category === 'profile_effect' || item.category === 'profile_frame';

  return (
    <div
      className={cn(
        'relative bg-muted/30 flex items-center justify-center p-4 sm:p-5 border-b border-border/60 overflow-hidden shrink-0',
        isProfilePreview ? 'py-4 sm:py-5' : 'h-36 sm:h-44',
      )}
      style={isProfilePreview ? { minHeight: PROFILE_PREVIEW_PANE_MIN_HEIGHT_PX } : undefined}
    >
      {(primaryMedia || webpMedia) && item.category !== 'profile_badge' && (
        <button
          type="button"
          onClick={onReplay}
          className="absolute top-2.5 left-2.5 z-30 inline-flex items-center gap-1 text-xss font-semibold px-2 py-1 rounded-full bg-background/80 hover:bg-background border border-border/70 text-foreground backdrop-blur-xs shadow-xs cursor-pointer transition-colors"
          title={t('Putar ulang efek')}
        >
          <RotateCcw className="size-3 text-primary" />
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
        <div
          className={cn(
            'relative flex items-center bg-card border border-border/80 overflow-hidden shadow-2xl z-10 select-none',
            NAMEPLATE_LAYOUT.SIZES.preview.containerClass,
            NAMEPLATE_LAYOUT.SIZES.preview.paddingClass,
            NAMEPLATE_LAYOUT.SIZES.preview.gapClass,
          )}
          style={{ ...NAMEPLATE_LAYOUT.PREVIEW_WIDTH_STYLE, ...NAMEPLATE_LAYOUT.ASPECT_STYLE }}
        >
          {primaryMedia || webpMedia || staticMedia ? (
            <CosmeticMedia
              src={primaryMedia}
              webpSrc={webpMedia}
              staticSrc={staticMedia}
              preferWebp={false}
              playMode="always-once"
              playTrigger={playTriggerKey}
              alt={item.name}
              className={NAMEPLATE_LAYOUT.MEDIA_OVERSCAN_CLASS}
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

          <AnticeilAvatarMannequin
            size={NAMEPLATE_LAYOUT.SIZES.preview.avatarMannequinSize}
            avatarUrl={currentUser?.avatar}
            statusDot
            statusColor="hsl(var(--status-online))"
          />

          {currentUser?.name ? (
            <DisplayNameText
              name={currentUser.name}
              userId={currentUser.id}
              className={cn(
                'relative z-10 min-w-0 truncate',
                NAMEPLATE_LAYOUT.SIZES.preview.nameClass,
                nameplateTextClass,
              )}
            />
          ) : (
            <div
              className={cn(
                NAMEPLATE_LAYOUT.SIZES.preview.skeletonClass,
                'rounded-full bg-scrim-foreground/20 backdrop-blur-md z-10',
              )}
            />
          )}
        </div>
      ) : item.category === 'profile_effect' || item.category === 'profile_frame' ? (
        <ShopItemProfilePreview
          item={item}
          currentUser={currentUser}
          profileData={profileData}
          badges={badges}
          useSkeletonPreview={useSkeletonPreview}
          onToggleSkeletonPreview={onToggleSkeletonPreview}
          playTriggerKey={playTriggerKey}
          primaryMedia={primaryMedia}
          webpMedia={webpMedia}
          staticMedia={staticMedia}
        />
      ) : item.category === 'profile_badge' ? (
        <div className="relative flex flex-col items-center justify-center gap-2 z-10">
          <div className="relative flex items-center justify-center">
            <div className="absolute size-24 rounded-full bg-accent-purple/25 blur-2xl pointer-events-none" />
            <BadgeArtwork badgeId="dew_apprentice" size="hero" />
          </div>
          <span className="text-xss font-bold label-caps text-muted-foreground">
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
              <div className="text-xss text-scrim-muted">{t('Overlay animasi latar profil')}</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
