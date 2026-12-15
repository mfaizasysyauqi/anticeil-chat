import { AnticeilLogo } from '@/shared/ui/anticeil-logo';
import { CosmeticMedia } from '@/shared/ui/smart-gif-image';
import { AvatarDecorationRenderer } from '@/shared/ui/avatar-decoration-renderer';
import { NameplateRenderer } from '@/shared/ui/nameplate-renderer';
import { NAMEPLATE_LAYOUT } from '@/shared/contracts/profile/profile-layout';
import { AnticeilAvatarMannequin } from '@/shared/ui/anticeil-avatar-mannequin';
import { ProfilePopupSkeleton } from '@/shared/ui/profile-popup-skeleton';
import { BadgeArtwork } from '@/shared/ui/badges/badge-artwork';;
import { PROFILE_EFFECT_BG_MAP } from '@/shared/contracts/profile/profile-constants';
import { DisplayNameText } from '@/shared/ui/display-name-text';
import { useImageContrastTone } from '@/shared/hooks/use-image-contrast-tone';
import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import type { ShopItem } from '@/shared/api/shop/shop-api';

export interface ShopItemCardArtworkProps {
  item: ShopItem;
  currentUser?: any;
  isCardHovered: boolean;
}

export function ShopItemCardArtwork({ item, currentUser, isCardHovered }: ShopItemCardArtworkProps) {
  const { t } = useTranslation();
  const primaryUrl = item.animatedUrl || item.gifUrl || item.previewIcon;
  const webpUrl = item.webpUrl;
  const staticUrl = item.staticFrameSrc || item.staticImageUrl;
  const currentUserAvatar = currentUser?.avatar || currentUser?.imageUrl || null;
  const currentUserName = currentUser?.name || 'Anticeil Official';
  const nameplateTone = useImageContrastTone(
    item.category === 'nameplate' ? staticUrl || webpUrl || primaryUrl : null,
  );
  const nameplateTextClass =
    nameplateTone === 'dark'
      ? 'text-white'
      : nameplateTone === 'light'
        ? 'text-neutral-950'
        : 'text-foreground';
  const nameplateSkeletonClass =
    nameplateTone === 'dark'
      ? 'bg-white/30'
      : nameplateTone === 'light'
        ? 'bg-black/25'
        : 'bg-muted-foreground/25';

  if (item.category === 'avatar_decoration') {
    return (
      <div className="h-32 sm:h-36 p-3 relative flex items-center justify-center bg-muted/40 border-b border-border/40 overflow-hidden">
        <div className="absolute inset-0 bg-radial from-primary/10 via-transparent to-transparent pointer-events-none" />

        {/* Avatar Base Silhouette with Live Avatar Decoration */}
        <div className="relative size-16 sm:size-18 rounded-full bg-muted border-2 border-border/70 flex items-center justify-center shadow-lg group-hover:scale-105 transition-transform duration-300">
          <AnticeilLogo
            useGradient={false}
            className={cn(
              'size-8 sm:size-9 text-muted-foreground/60 transition-opacity duration-300 ease-out motion-reduce:transition-none',
              isCardHovered && currentUserAvatar && 'opacity-0',
            )}
          />
          {currentUserAvatar && (
            <span
              aria-hidden={!isCardHovered}
              className={cn(
                'absolute inset-0 rounded-full overflow-hidden transition-opacity duration-300 ease-out motion-reduce:transition-none',
                isCardHovered ? 'opacity-100' : 'opacity-0',
              )}
            >
              <img src={currentUserAvatar} alt={currentUserName} className="size-full object-cover" />
            </span>
          )}

          {/* Layered Animated Decoration (WebP 60fps preferred in grid, Static PNG for Reduced Motion) */}
          {primaryUrl || webpUrl || staticUrl ? (
            <CosmeticMedia
              src={primaryUrl}
              webpSrc={webpUrl}
              staticSrc={staticUrl}
              preferWebp
              playMode="on-active"
              active={isCardHovered}
              alt={item.name}
              className="absolute -inset-3.5 size-[calc(100%+28px)] object-contain pointer-events-none select-none z-10 drop-shadow-[0_0_12px_rgba(0,0,0,0.8)]"
              loading="lazy"
            />
          ) : (
            <AvatarDecorationRenderer decorationId={item.id} playMode="on-active" active={isCardHovered} />
          )}
        </div>

        <span className="absolute bottom-2 left-2 text-4xs font-bold text-muted-foreground/60 tracking-wider">
          {t('DECORATION')}
        </span>
      </div>
    );
  }

  if (item.category === 'nameplate') {
    return (
      <div className="h-32 sm:h-36 p-3 relative flex items-center justify-center bg-muted/40 border-b border-border/40 overflow-hidden">
        <div className="absolute inset-0 bg-radial from-currency-dew/10 via-transparent to-transparent pointer-events-none" />

        {/* Discord/Anticeil Chat Row Preview */}
        <div
          className="w-[92%] rounded-xl bg-card border border-border/60 p-2 flex items-center gap-2.5 relative overflow-hidden shadow-lg group-hover:border-primary/50 transition-colors"
          style={NAMEPLATE_LAYOUT.ASPECT_STYLE}
        >
          {primaryUrl || webpUrl || staticUrl ? (
            <CosmeticMedia
              src={primaryUrl}
              webpSrc={webpUrl}
              staticSrc={staticUrl}
              preferWebp
              playMode="on-active"
              active={isCardHovered}
              alt={item.name}
              className="absolute -inset-x-[1.6%] -inset-y-[5%] w-[103.2%] h-[110%] object-fill opacity-95 pointer-events-none select-none z-0 group-hover:scale-105 transition-transform duration-500"
              loading="lazy"
            />
          ) : (
            <NameplateRenderer
              nameplateId={item.id}
              imageUrl={item.previewIcon}
              webpUrl={webpUrl}
              staticUrl={staticUrl}
              playMode="on-active"
              active={isCardHovered}
            />
          )}

          <AnticeilAvatarMannequin
            size="sm"
            avatarUrl={currentUserAvatar}
            avatarVisible={isCardHovered}
            statusDot
            statusColor="hsl(var(--status-online))"
          />

          <div className="min-w-0 z-10 grid grid-cols-1">
            <div
              className={cn(
                'col-start-1 row-start-1 space-y-1 transition-opacity duration-300 ease-out motion-reduce:transition-none',
                isCardHovered ? 'opacity-100' : 'opacity-0',
              )}
            >
              <div className={cn('text-2xs font-bold drop-shadow-sm flex items-center gap-1.5 leading-none', nameplateTextClass)}>
                <DisplayNameText name={currentUserName} userId={currentUser?.id} className="truncate" />
                {item.badge && (
                  <span className="text-4xs px-1 py-0.5 rounded bg-primary/40 text-primary-foreground font-bold">
                    {t(item.badge)}
                  </span>
                )}
              </div>
            </div>

            <div
              aria-hidden="true"
              className={cn(
                'col-start-1 row-start-1 transition-opacity duration-300 ease-out motion-reduce:transition-none',
                isCardHovered ? 'opacity-0' : 'opacity-100',
              )}
            >
              <div className={cn('w-20 h-2.5 rounded-full', nameplateSkeletonClass)} />
            </div>
          </div>
        </div>

        <span className="absolute bottom-2 left-2 text-4xs font-bold text-muted-foreground/60 tracking-wider">
          {t('NAMEPLATE')}
        </span>
      </div>
    );
  }

  if (item.category === 'profile_banner') {
    const bannerUrl = (item as any).bannerUrl || primaryUrl;
    return (
      <div className="h-32 sm:h-36 relative overflow-hidden bg-muted/40 border-b border-border/40">
        {bannerUrl || webpUrl || staticUrl ? (
          <CosmeticMedia
            src={bannerUrl}
            webpSrc={webpUrl}
            staticSrc={staticUrl}
            preferWebp
            playMode="on-active"
            active={isCardHovered}
            alt={item.name}
            className="absolute inset-0 size-full object-cover opacity-90 group-hover:scale-105 transition-transform duration-500"
            loading="lazy"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-r from-primary via-accent-indigo to-accent-purple opacity-60" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-background/90 via-background/20 to-transparent pointer-events-none" />
        <span className="absolute bottom-2 left-2 text-4xs font-bold text-foreground/80 bg-background/70 px-1.5 py-0.5 rounded backdrop-blur-xs tracking-wider z-10 border border-border/40">
          {t('BANNER')}
        </span>
      </div>
    );
  }

  if (item.category === 'animated_avatar') {
    return (
      <div className="h-32 sm:h-36 p-3 relative flex items-center justify-center bg-muted/40 border-b border-border/40 overflow-hidden">
        <div className="absolute inset-0 bg-radial from-accent-purple/10 via-transparent to-transparent pointer-events-none" />
        <div className="relative size-16 sm:size-18 rounded-full bg-secondary border-2 border-border/70 overflow-hidden flex items-center justify-center shadow-lg group-hover:scale-105 transition-transform duration-300">
          {primaryUrl || webpUrl || staticUrl ? (
            <CosmeticMedia
              src={primaryUrl}
              webpSrc={webpUrl}
              staticSrc={staticUrl}
              preferWebp
              playMode="on-active"
              active={isCardHovered}
              alt={item.name}
              className="size-full object-cover"
              loading="lazy"
            />
          ) : (
            <AnticeilLogo useGradient={false} className="size-8 sm:size-9 text-muted-foreground/60" />
          )}
        </div>
        <span className="absolute bottom-2 left-2 text-4xs font-bold text-muted-foreground/60 tracking-wider">
          {t('ANIMATED AVATAR')}
        </span>
      </div>
    );
  }

  if (item.category === 'profile_effect' || item.category === 'profile_frame') {
    const isEffect = item.category === 'profile_effect';
    const stageAura = isEffect ? PROFILE_EFFECT_BG_MAP[item.id] : '';

    return (
      <div className="h-32 sm:h-36 relative overflow-hidden bg-muted/40 border-b border-border/40 flex items-center justify-center p-2">
        {stageAura && (
          <div className={cn('absolute inset-0 opacity-45 pointer-events-none', stageAura)} />
        )}

        <div
          className={cn(
            'relative z-10 transition-transform duration-300 group-hover:scale-105',
            !isEffect && 'scale-90 group-hover:scale-95',
          )}
        >
          <ProfilePopupSkeleton
            size="xs"
            effectId={isEffect ? item.id : undefined}
            effectImageUrl={isEffect ? primaryUrl : undefined}
            effectWebpUrl={isEffect ? webpUrl : undefined}
            effectStaticUrl={isEffect ? staticUrl : undefined}
            frameId={!isEffect ? item.id : undefined}
            frameImageUrl={!isEffect ? primaryUrl : undefined}
            frameWebpUrl={!isEffect ? webpUrl : undefined}
            frameStaticUrl={!isEffect ? staticUrl : undefined}
            preferWebp
            playMode="on-active"
            active={isCardHovered}
            revealUser={isCardHovered}
            userName={currentUserName}
            userAvatarUrl={currentUserAvatar}
          />
        </div>

        <span
          className={cn(
            'absolute bottom-2 text-4xs font-bold tracking-wider z-20',
            isEffect
              ? 'right-2.5 text-foreground/80 bg-background/70 px-1.5 py-0.5 rounded backdrop-blur-xs border border-border/40'
              : 'left-2 text-muted-foreground/60',
          )}
        >
          {isEffect ? (primaryUrl ? t('OVERLAY') : t('PROFILE EFFECT')) : t('PROFILE FRAME')}
        </span>
      </div>
    );
  }

  if (item.category === 'profile_badge') {
    return (
      <div className="h-32 sm:h-36 relative overflow-hidden bg-muted/40 border-b border-border/40 flex items-center justify-center p-3">
        <div className="absolute inset-0 bg-radial from-accent-purple/15 via-currency-dew/10 to-transparent pointer-events-none" />
        <div className="relative z-10 flex items-center justify-center group-hover:scale-110 transition-transform duration-300">
          <BadgeArtwork badgeId="dew_apprentice" size="lg" />
        </div>
        <span className="absolute bottom-2 left-2 text-4xs font-bold text-muted-foreground/60 tracking-wider">
          {t('PROFILE BADGE')}
        </span>
      </div>
    );
  }

  // Bundle / Fallback
  return (
    <div className="h-32 sm:h-36 relative overflow-hidden bg-muted/40 border-b border-border/40 flex items-center justify-center p-3">
      {(primaryUrl || webpUrl || staticUrl) && (
        <CosmeticMedia
          src={primaryUrl}
          webpSrc={webpUrl}
          staticSrc={staticUrl}
          preferWebp
          playMode="on-active"
          active={isCardHovered}
          alt={item.name}
          className="absolute inset-0 size-full object-cover opacity-40 mix-blend-screen pointer-events-none select-none"
          loading="lazy"
        />
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-background/90 via-transparent to-transparent pointer-events-none" />

      <div className="relative size-14 rounded-full bg-card border border-border/60 flex items-center justify-center z-10 shadow-lg">
        <span className="text-muted-foreground/50 text-sm font-bold">❄</span>
        {(primaryUrl || webpUrl || staticUrl) && (
          <CosmeticMedia
            src={primaryUrl}
            webpSrc={webpUrl}
            staticSrc={staticUrl}
            preferWebp
            playMode="on-active"
            active={isCardHovered}
            alt={item.name}
            className="absolute -inset-3 size-[calc(100%+24px)] object-contain pointer-events-none select-none z-10 drop-shadow-md group-hover:scale-110 transition-transform duration-300"
            loading="lazy"
          />
        )}
      </div>

      <span className="absolute bottom-2 left-2 text-4xs font-bold text-muted-foreground/60 tracking-wider">
        {t('3PC BUNDLE')}
      </span>
    </div>
  );
}
