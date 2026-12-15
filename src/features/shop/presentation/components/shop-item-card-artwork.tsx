import { CosmeticMedia } from '@/shared/ui/smart-gif-image';
import { AvatarDecorationRenderer } from '@/shared/ui/avatar-decoration-renderer';
import { AnticeilAvatarMannequin } from '@/shared/ui/anticeil-avatar-mannequin';
import { NameplateRowPreview } from '@/shared/ui/nameplate-renderer';
import { ProfilePopupSkeleton } from '@/shared/ui/profile-popup-skeleton';
import { BadgeArtwork, resolveShopBadgeArtworkId } from '@/shared/ui/badges/badge-artwork';
import { ShopItemCoverPreview } from '@/features/shop/presentation/components/shop-item-cover-preview';
import { SHOP_BUNDLE_CHILDREN } from '@/shared/contracts/shop/shop-constants';
import { getBuiltinBlenderMedia, PROFILE_EFFECT_BG_MAP } from '@/shared/contracts/profile/profile-constants';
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
        <AnticeilAvatarMannequin
          size="card"
          avatarUrl={currentUserAvatar}
          avatarVisible={isCardHovered}
          decorationId={item.id}
          decorationImageUrl={primaryUrl}
          decorationWebpUrl={webpUrl}
          decorationStaticUrl={staticUrl}
          playMode="on-active"
          active={isCardHovered}
          alt={currentUserName}
          className="border-2 border-border/70 shadow-lg group-hover:scale-105 transition-transform duration-300"
        />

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
        <NameplateRowPreview
          nameplateId={item.id}
          imageUrl={primaryUrl}
          webpUrl={webpUrl}
          staticUrl={staticUrl}
          playMode="on-active"
          active={isCardHovered}
          mediaClassName="group-hover:scale-105 transition-transform duration-500"
          displayName={currentUserName}
          userId={currentUser?.id}
          avatarUrl={currentUserAvatar}
          textClassName={nameplateTextClass}
          revealOnHover
          skeletonClassName={nameplateSkeletonClass}
          className="bg-card border border-border/60 shadow-lg group-hover:border-primary/50 transition-colors"
        />

        <span className="absolute bottom-2 left-2 text-4xs font-bold text-muted-foreground/60 tracking-wider">
          {t('NAMEPLATE')}
        </span>
      </div>
    );
  }

  if (item.category === 'profile_banner') {
    const bannerUrl = (item as any).bannerUrl || primaryUrl;
    return (
      <ShopItemCoverPreview
        imageUrl={bannerUrl}
        webpUrl={webpUrl}
        staticUrl={staticUrl}
        alt={item.name}
        playMode="on-active"
        active={isCardHovered}
        label={t('BANNER')}
        mediaClassName="opacity-90 group-hover:scale-105 transition-transform duration-500"
        className="h-32 sm:h-36 border-b border-border/40"
      />
    );
  }

  if (item.category === 'animated_avatar') {
    return (
      <div className="h-32 sm:h-36 p-3 relative flex items-center justify-center bg-muted/40 border-b border-border/40 overflow-hidden">
        <div className="absolute inset-0 bg-radial from-accent-purple/10 via-transparent to-transparent pointer-events-none" />
        <AnticeilAvatarMannequin
          size="card"
          avatarUrl={primaryUrl}
          avatarWebpUrl={webpUrl}
          avatarStaticUrl={staticUrl}
          playMode="on-active"
          active={isCardHovered}
          alt={item.name}
          className="border-2 border-border/70 shadow-lg group-hover:scale-105 transition-transform duration-300"
        />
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
          <BadgeArtwork badgeId={resolveShopBadgeArtworkId(item.id)} size="lg" />
        </div>
        <span className="absolute bottom-2 left-2 text-4xs font-bold text-muted-foreground/60 tracking-wider">
          {t('PROFILE BADGE')}
        </span>
      </div>
    );
  }

  // Bundle / Fallback
  const bundleChildren = SHOP_BUNDLE_CHILDREN[item.id];
  if (item.category === 'bundle' && bundleChildren?.length) {
    const [decoId, frameId, plateId, effectId] = bundleChildren;
    const decoMedia = getBuiltinBlenderMedia(decoId);
    const frameMedia = getBuiltinBlenderMedia(frameId);
    const plateMedia = getBuiltinBlenderMedia(plateId);
    const effectMedia = getBuiltinBlenderMedia(effectId);

    return (
      <div className="h-32 sm:h-36 relative overflow-hidden bg-muted/40 border-b border-border/40 flex items-center justify-center p-2">
        <div className="absolute inset-0 bg-radial from-primary/20 via-transparent to-transparent pointer-events-none" />

        {/* Left: Avatar Decoration */}
        {decoMedia && (
          <div className="absolute left-3 top-3 z-10 -rotate-6 transition-transform duration-300 group-hover:scale-105">
            <AnticeilAvatarMannequin
              size="md"
              avatarUrl={currentUserAvatar}
              decorationId={decoId}
              decorationImageUrl={decoMedia.apng}
              decorationWebpUrl={decoMedia.webp}
              decorationStaticUrl={decoMedia.png}
              preferWebp
              playMode="on-active"
              active={isCardHovered}
              className="border border-border/70 shadow-md"
            />
          </div>
        )}

        {/* Right: Profile Effect */}
        {effectMedia && (
          <div className="absolute right-2.5 top-2 z-10 rotate-6 opacity-90 transition-transform duration-300 group-hover:scale-105">
            <ProfilePopupSkeleton
              size="xs"
              effectId={effectId}
              effectImageUrl={effectMedia.apng}
              effectWebpUrl={effectMedia.webp}
              effectStaticUrl={effectMedia.png}
              preferWebp
              playMode="on-active"
              active={isCardHovered}
            />
          </div>
        )}

        {/* Bottom-left: Nameplate strip */}
        {plateMedia && (
          <div className="absolute left-2 bottom-6 z-20 -rotate-3 w-32 sm:w-36 shadow-lg rounded-md overflow-hidden border border-border/70 bg-card transition-transform duration-300 group-hover:scale-105">
            <NameplateRowPreview
              nameplateId={plateId}
              imageUrl={plateMedia.apng}
              webpUrl={plateMedia.webp}
              staticUrl={plateMedia.png}
              preferWebp
              playMode="on-active"
              active={isCardHovered}
              displayName={currentUserName}
              userId={currentUser?.id}
              avatarUrl={currentUserAvatar}
              revealOnHover
            />
          </div>
        )}

        {/* Center Hero: Profile Frame */}
        {frameMedia && (
          <div className="relative z-30 -rotate-3 scale-95 transition-transform duration-300 group-hover:scale-105">
            <ProfilePopupSkeleton
              size="xs"
              frameId={frameId}
              frameImageUrl={frameMedia.apng}
              frameWebpUrl={frameMedia.webp}
              frameStaticUrl={frameMedia.png}
              preferWebp
              playMode="on-active"
              active={isCardHovered}
              revealUser={isCardHovered}
              userName={currentUserName}
              userAvatarUrl={currentUserAvatar}
            />
          </div>
        )}

        <div className="absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-card/90 to-transparent pointer-events-none z-30" />
        <span className="absolute bottom-2 left-2 text-4xs font-bold text-foreground/80 tracking-wider z-40">
          {t('{{count}}PC BUNDLE', { count: bundleChildren.length })}
        </span>
      </div>
    );
  }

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
        {(primaryUrl || webpUrl || staticUrl) && (
          <AvatarDecorationRenderer
            imageUrl={primaryUrl}
            webpUrl={webpUrl}
            staticUrl={staticUrl}
            preferWebp
            playMode="on-active"
            active={isCardHovered}
            className="transition-transform duration-300 group-hover:scale-110"
          />
        )}
      </div>

      <span className="absolute bottom-2 left-2 text-4xs font-bold text-muted-foreground/60 tracking-wider">
        {t('4PC BUNDLE')}
      </span>
    </div>
  );
}
