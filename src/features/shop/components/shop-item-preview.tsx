import React from 'react';
import { RotateCcw, Calendar, Smile } from 'lucide-react';
import dayjs from 'dayjs';
import 'dayjs/locale/id';
import { CommunityAvatar } from '@/features/chat/components/chat-avatar';
import { AnticeilLogo } from '@/shared/ui/anticeil-logo';
import { AnticeilAvatarMannequin } from '@/shared/ui/anticeil-avatar-mannequin';
import { CosmeticMedia } from '@/shared/ui/smart-gif-image';
import { ProfilePopupSkeleton } from '@/shared/ui/profile-popup-skeleton';
import { DisplayNameText } from '@/features/profile/components/display-name-text';
import { NameplateRenderer } from '@/features/profile/components/nameplate-renderer';
import { ProfileEffectOverlay, ProfileFrameOverlay } from '@/features/profile/components/profile-cosmetic-overlay';
import { getProfileFrameClassName } from '@/features/profile/data/profile-constants';
import type { UserProfileData } from '@/features/profile/api/profile-api';
import { BadgeArtwork, UserBadgeStrip } from '@/features/badges';
import { cn, formatUsername } from '@/shared/utils';
import { useTranslation } from '@/core/i18n';
import type { ShopItem } from '../api/shop-api';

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
          onClick={onReplay}
          className="absolute top-2.5 left-2.5 z-30 inline-flex items-center gap-1 text-xss font-semibold px-2 py-1 rounded-full bg-background/80 hover:bg-background border border-border/70 text-foreground backdrop-blur-xs shadow-xs cursor-pointer transition-colors"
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
          <div className="absolute inset-0 bg-gradient-to-r from-scrim/80 via-scrim/40 to-transparent pointer-events-none z-[1]" />

          <AnticeilAvatarMannequin
            size="md"
            avatarUrl={currentUser?.avatar}
            statusDot
            statusColor="hsl(var(--status-online))"
          />

          {currentUser?.name ? (
            <div className="min-w-0 z-10 space-y-0.5">
              <div className="text-xs font-bold text-scrim-foreground drop-shadow-md flex items-center gap-2 leading-none">
                <DisplayNameText name={currentUser.name} userId={currentUser.id} className="truncate" />
                <span className="text-[8px] px-1.5 py-0.5 rounded bg-primary/40 text-primary-foreground font-bold shrink-0">{t('NAMECARD')}</span>
              </div>
              <p className="text-xss text-scrim-muted leading-none truncate">{t('Pratinjau tampilan namecard di chat')}</p>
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

              <div className="relative z-10 overflow-hidden rounded-[inherit]">
              <div
                className="h-24 w-full relative bg-cover bg-center overflow-hidden flex flex-col justify-end shrink-0"
                style={{
                  backgroundColor: bannerUrl ? undefined : bannerColor,
                  backgroundImage: bannerUrl ? `url(${bannerUrl})` : undefined,
                }}
              >
                <div className="absolute inset-0 bg-gradient-to-t from-card via-card/75 via-40% to-transparent pointer-events-none z-10" />

                <div className="relative z-20 px-3 pb-2 flex items-end justify-between gap-2">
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
                        <span className="text-xss text-muted-foreground font-normal shrink-0">
                          ({pronouns})
                        </span>
                      )}
                    </div>
                    <div className="text-xss text-muted-foreground font-mono truncate mt-0.5">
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

              <div className="px-3 pt-2 pb-2.5 space-y-2 relative">
                <UserBadgeStrip badges={badges} size="xs" />

                <div className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg bg-card/60 border border-border/50 text-xss text-foreground">
                  <Smile className="w-3 h-3 text-primary shrink-0" />
                  <span className="truncate italic">"{resolvedThought}"</span>
                </div>

                <div className="h-px bg-border/60" />

                <div className="space-y-0.5">
                  <div className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">
                    {t('TENTANG SAYA')}
                  </div>
                  {resolvedBio ? (
                    <p className="text-xss text-muted-foreground/90 bg-card/40 p-1.5 rounded-md border border-border/40 line-clamp-2">
                      {resolvedBio}
                    </p>
                  ) : (
                    <p className="text-xss text-muted-foreground/60 italic">
                      {t('Belum ada bio yang ditulis.')}
                    </p>
                  )}
                </div>

                <div className="space-y-0.5">
                  <div className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">
                    {t('Anggota Sejak')}
                  </div>
                  <div className="flex items-center gap-1.5 text-xss text-foreground/90">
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
          <span className="text-xss font-bold uppercase tracking-wider text-muted-foreground">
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
