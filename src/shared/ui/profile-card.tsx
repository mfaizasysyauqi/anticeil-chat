import React from 'react';
import { Copy, Check } from 'lucide-react';
import { CommunityAvatar } from '@/shared/ui/chat-avatar';
import { cn, formatUsername } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import { getProfileFrameClassName, resolveCosmeticMediaUrl, resolveProfileThemeSurface, type ProfileThemeSurface, type UserPresenceStatus } from '@/shared/contracts/profile/profile-constants';
import { NAMEPLATE_LAYOUT, PROFILE_CARD_LAYOUT } from '@/shared/contracts/profile/profile-layout';
import { NAMEPLATES_LIST } from '@/shared/contracts/profile/nameplates';
import { DisplayNameText } from '@/shared/ui/display-name-text';
import { NameplateRenderer } from '@/shared/ui/nameplate-renderer';
import { getNameplateTextClassName, useNameplateTextTone } from '@/shared/ui/nameplate-text-tone';
import { ProfileEffectOverlay, ProfileFrameOverlay } from '@/shared/ui/profile-cosmetic-overlay';

export interface ProfileCardSurfaceProps extends React.HTMLAttributes<HTMLDivElement> {
  profileFrame?: string | null;
  profileEffect?: string | null;
  profileTheme?: string | null;
  bannerUrl?: string | null;
  bannerColor?: string | null;
  customCosmeticUrls?: Record<string, string> | null;
  cosmeticPlayTrigger?: number | string | null;
  surface?: ProfileThemeSurface;
  scrollable?: boolean;
  bodyClassName?: string;
  footer?: React.ReactNode;
  children: React.ReactNode;
}

/**
 * Shared 340px rounded-2xl Profile Card wrapper applying Frame, Effect overlay,
 * and Custom Theme uniformly across Preview, Self Profile, and Peer Profile popups.
 */
export function ProfileCardSurface({
  profileFrame,
  profileEffect,
  profileTheme,
  bannerUrl,
  bannerColor,
  customCosmeticUrls,
  cosmeticPlayTrigger,
  surface: externalSurface,
  scrollable = false,
  bodyClassName,
  footer,
  className,
  style,
  children,
  ...rest
}: ProfileCardSurfaceProps) {
  const surface =
    externalSurface || resolveProfileThemeSurface(profileTheme, bannerUrl, bannerColor);
  const effectImgUrl = resolveCosmeticMediaUrl('profileEffect', profileEffect, customCosmeticUrls);
  const frameImgUrl = resolveCosmeticMediaUrl('profileFrame', profileFrame, customCosmeticUrls);

  return (
    <div
      {...rest}
      style={{ ...surface.customCardStyle, ...style }}
      className={cn(
        'relative rounded-2xl text-foreground shadow-2xl overflow-visible transition-all flex flex-col select-none outline-hidden',
        profileFrame && profileFrame !== 'none'
          ? getProfileFrameClassName(profileFrame, 'border')
          : 'border border-border/80',
        !surface.isCustomGradient && 'bg-card',
        className,
      )}
    >
      {/* Full-card Profile Effect Overlay (Preset + Custom GIF/SVG) */}
      {profileEffect && profileEffect !== 'none' && (
        <ProfileEffectOverlay
          effectId={profileEffect}
          imageUrl={effectImgUrl}
          playTrigger={cosmeticPlayTrigger}
        />
      )}

      {/* Custom Frame Media Overlay spanning full card */}
      <ProfileFrameOverlay
        frameId={profileFrame}
        imageUrl={frameImgUrl}
        playTrigger={cosmeticPlayTrigger}
      />

      <div className="relative z-10 flex-1 flex flex-col min-h-0 overflow-hidden rounded-[inherit]">
        {scrollable ? (
          <div className={cn('flex-1 overflow-y-auto custom-scrollbar flex flex-col min-h-0', bodyClassName)}>
            {children}
          </div>
        ) : (
          <div className={cn('flex flex-col', bodyClassName)}>{children}</div>
        )}

        {footer && <div className="shrink-0">{footer}</div>}
      </div>
    </div>
  );
}

export interface ProfileCardBannerProps {
  displayName: string;
  username?: string | null;
  userId?: string | null;
  pronouns?: React.ReactNode;
  displayNameStyle?: string | null;
  bannerColor?: string | null;
  bannerUrl?: string | null;
  isLightBannerText?: boolean;
  avatarUrl?: string | null;
  avatarDecoration?: string | null;
  profileFrame?: string | null;
  customCosmeticUrls?: Record<string, string> | null;
  avatarRingColor?: string | null;
  status?: UserPresenceStatus | null;
  showStatus?: boolean;
  avatarSize?: number;
  topRightActions?: React.ReactNode;
  isCopiedUsername?: boolean;
  onCopyUsername?: () => void;
  bannerHeightClassName?: string;
}

/**
 * Shared profile banner header: seamless masked background, action buttons slot,
 * DisplayName + @username left, and CommunityAvatar with cosmetics right.
 */
export function ProfileCardBanner({
  displayName,
  username,
  userId,
  pronouns,
  displayNameStyle,
  bannerColor = 'var(--profile-default-banner)',
  bannerUrl,
  isLightBannerText = false,
  avatarUrl,
  avatarDecoration = 'none',
  profileFrame = 'none',
  customCosmeticUrls,
  avatarRingColor,
  status = 'online',
  showStatus = true,
  avatarSize = PROFILE_CARD_LAYOUT.AVATAR_SIZE_PX,
  topRightActions,
  isCopiedUsername = false,
  onCopyUsername,
  bannerHeightClassName = PROFILE_CARD_LAYOUT.BANNER_HEIGHT_CLASS,
}: ProfileCardBannerProps) {
  const { t } = useTranslation();
  const formattedHandle = username ? formatUsername(username) : null;

  return (
    <div
      className={cn(
        'w-full relative overflow-hidden flex flex-col justify-end shrink-0',
        bannerHeightClassName,
      )}
    >
      {(bannerUrl || bannerColor) && (
        <div
          className="absolute inset-0 bg-cover bg-center transition-all pointer-events-none"
          style={{
            backgroundColor: bannerUrl ? undefined : bannerColor || 'var(--profile-default-banner)',
            backgroundImage: bannerUrl ? `url(${bannerUrl})` : undefined,
            maskImage: 'linear-gradient(to bottom, black 42%, transparent 100%)',
            WebkitMaskImage: 'linear-gradient(to bottom, black 42%, transparent 100%)',
          }}
        />
      )}

      {!isLightBannerText && (
        <div className="absolute inset-0 bg-gradient-to-t from-scrim/60 via-transparent to-transparent pointer-events-none" />
      )}

      {topRightActions && (
        <div className="flex items-center gap-1.5 absolute top-2.5 right-2.5 z-20">
          {topRightActions}
        </div>
      )}

      <div className="relative z-20 px-3.5 sm:px-4 pb-2.5 sm:pb-3 flex items-end justify-between gap-2.5">
        <div className={cn('min-w-0 flex-1', !isLightBannerText && 'drop-shadow-md')}>
          <div className="flex items-baseline gap-1.5 min-w-0">
            <DisplayNameText
              as="h3"
              name={displayName}
              userId={userId}
              displayNameStyle={displayNameStyle}
              isLightBackground={isLightBannerText}
              className={cn(
                'text-base sm:text-lg font-black leading-tight truncate tracking-tight',
                isLightBannerText ? 'text-qr-fg' : 'text-scrim-foreground drop-shadow-xs',
              )}
              title={displayName}
            />
            {typeof pronouns === 'string' && pronouns ? (
              <span
                className={cn(
                  'text-2xs font-medium shrink-0',
                  isLightBannerText ? 'text-qr-fg/75' : 'text-scrim-muted',
                )}
              >
                • {pronouns}
              </span>
            ) : (
              pronouns || null
            )}
          </div>

          {formattedHandle && (
            <div
              onClick={onCopyUsername}
              role={onCopyUsername ? 'button' : undefined}
              tabIndex={onCopyUsername ? 0 : undefined}
              onKeyDown={(e) => {
                if (onCopyUsername && (e.key === 'Enter' || e.key === ' ')) {
                  e.preventDefault();
                  onCopyUsername();
                }
              }}
              className={cn(
                'inline-flex items-center gap-1 text-2xs font-mono mt-0.5 transition-colors group/copy',
                onCopyUsername && 'cursor-pointer',
                isLightBannerText
                  ? 'text-qr-fg/80 hover:text-qr-fg'
                  : 'text-scrim-muted hover:text-scrim-foreground drop-shadow-xs',
              )}
              title={onCopyUsername ? t('Klik untuk menyalin username') : undefined}
            >
              <span className="truncate">{formattedHandle}</span>
              {onCopyUsername &&
                (isCopiedUsername ? (
                  <Check className="size-3 text-success-text shrink-0" />
                ) : (
                  <Copy className="size-3 opacity-0 group-hover/copy:opacity-100 transition-opacity shrink-0" />
                ))}
            </div>
          )}
        </div>

        <div
          className={cn(
            'relative rounded-full shrink-0 shadow-xl flex',
            !avatarRingColor && 'ring-3 ring-card bg-card',
          )}
          style={
            avatarRingColor
              ? { boxShadow: `0 0 0 3px ${avatarRingColor}` }
              : undefined
          }
        >
          <CommunityAvatar
            name={displayName}
            imageUrl={avatarUrl}
            avatarDecoration={avatarDecoration}
            avatarDecorationUrl={resolveCosmeticMediaUrl(
              'avatarDecoration',
              avatarDecoration,
              customCosmeticUrls,
            )}
            decorationPlayMode="always-once"
            profileFrame={profileFrame}
            size={avatarSize}
            showStatus={showStatus}
            status={status || 'online'}
          />
        </div>
      </div>
    </div>
  );
}

export interface ProfileNameplateStripProps {
  nameplate?: string | null;
  displayName: string;
  userId?: string | null;
  displayNameStyle?: string | null;
  customCosmeticUrls?: Record<string, string> | null;
  className?: string;
  showLabel?: boolean;
}

export function ProfileNameplateStrip({
  nameplate,
  displayName,
  userId,
  displayNameStyle,
  customCosmeticUrls,
  className,
  showLabel = true,
}: ProfileNameplateStripProps) {
  const { t } = useTranslation();
  const hasNameplate = Boolean(nameplate && nameplate !== 'none');
  const nameplateMediaUrl = hasNameplate
    ? resolveCosmeticMediaUrl('nameplate', nameplate, customCosmeticUrls)
    : null;
  const textTone = useNameplateTextTone({ nameplateId: nameplate, imageUrl: nameplateMediaUrl });
  if (!hasNameplate) return null;

  return (
    <div
      className={cn(
        'relative border border-border/70 bg-card/60 overflow-hidden flex items-center',
        NAMEPLATE_LAYOUT.SIZES.strip.containerClass,
        NAMEPLATE_LAYOUT.SIZES.strip.paddingClass,
        NAMEPLATE_LAYOUT.SIZES.strip.gapClass,
        className,
      )}
      style={NAMEPLATE_LAYOUT.ASPECT_STYLE}
    >
      <NameplateRenderer
        nameplateId={nameplate}
        imageUrl={nameplateMediaUrl}
        playMode="always-once"
      />
      <DisplayNameText
        name={displayName}
        userId={userId}
        displayNameStyle={displayNameStyle}
        className={cn(
          'relative z-10 truncate',
          NAMEPLATE_LAYOUT.SIZES.strip.nameClass,
          getNameplateTextClassName(textTone),
        )}
      />
      {showLabel && (
        <span
          className={cn(
            'ml-auto relative z-10 shrink-0',
            NAMEPLATE_LAYOUT.SIZES.strip.labelClass,
          )}
        >
          {NAMEPLATES_LIST.find((n) => n.id === nameplate)?.name || t('Nameplate')}
        </span>
      )}
    </div>
  );
}

export interface ProfileSectionBoxProps {
  title: string;
  right?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
}

export function ProfileSectionBox({
  title,
  right,
  children,
  className,
  style,
}: ProfileSectionBoxProps) {
  return (
    <div
      style={style}
      className={cn(
        'bg-card/45 border border-border/50 rounded-xl p-2.5 space-y-1.5 shadow-2xs',
        className,
      )}
    >
      <div className="flex items-center justify-between text-xss font-bold text-muted-foreground label-caps">
        <span>{title}</span>
        {right}
      </div>
      {children}
    </div>
  );
}
