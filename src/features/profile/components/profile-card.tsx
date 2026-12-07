import React from 'react';
import { Copy, Check } from 'lucide-react';
import { CommunityAvatar } from '@/chat/chat-avatar';
import { CosmeticMedia } from '@/components/ui/smart-gif-image';
import { cn, formatUsername } from '@/lib/utils';
import { useTranslation } from '@/core/i18n';
import {
  getBuiltinBlenderMedia,
  getProfileFrameClassName,
  resolveCosmeticMediaUrl,
  resolveProfileThemeSurface,
  type ProfileThemeSurface,
  type UserPresenceStatus,
} from '../data/profile-constants';
import { NAMEPLATES_LIST } from '../data/nameplates';
import { DisplayNameText } from './display-name-text';
import { NameplateRenderer } from './nameplate-renderer';
import { ProfileEffectOverlay } from './profile-cosmetic-overlay';

export interface ProfileCardSurfaceProps extends React.HTMLAttributes<HTMLDivElement> {
  profileFrame?: string | null;
  profileEffect?: string | null;
  profileTheme?: string | null;
  bannerUrl?: string | null;
  bannerColor?: string | null;
  customCosmeticUrls?: Record<string, string> | null;
  surface?: ProfileThemeSurface;
  scrollable?: boolean;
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
  surface: externalSurface,
  scrollable = false,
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
        'relative rounded-2xl text-foreground shadow-2xl overflow-hidden transition-all flex flex-col select-none outline-hidden',
        profileFrame && profileFrame !== 'none'
          ? getProfileFrameClassName(profileFrame, 'border')
          : 'border border-border/80',
        !surface.isCustomGradient && 'bg-card',
        className,
      )}
    >
      {/* Full-card Profile Effect Overlay (Preset + Custom GIF/SVG) */}
      {profileEffect && profileEffect !== 'none' && (
        <ProfileEffectOverlay effectId={profileEffect} imageUrl={effectImgUrl} />
      )}

      {/* Custom Frame Media Overlay spanning full card */}
      {profileFrame && profileFrame !== 'none' && frameImgUrl && (
        <CosmeticMedia
          src={frameImgUrl}
          webpSrc={getBuiltinBlenderMedia(profileFrame)?.webp}
          staticSrc={getBuiltinBlenderMedia(profileFrame)?.png}
          playMode="always-once"
          alt="Profile Frame"
          className="absolute inset-0 size-full object-cover pointer-events-none z-20"
        />
      )}

      {scrollable ? (
        <div className="relative z-10 flex-1 overflow-y-auto custom-scrollbar flex flex-col min-h-0">
          {children}
        </div>
      ) : (
        <div className="relative z-10 flex flex-col">{children}</div>
      )}

      {footer && <div className="relative z-10 shrink-0">{footer}</div>}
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
  avatarSize = 62,
  topRightActions,
  isCopiedUsername = false,
  onCopyUsername,
  bannerHeightClassName = 'h-32 sm:h-36',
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
                  'text-[11px] font-medium shrink-0',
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
                'inline-flex items-center gap-1 text-[11px] font-mono mt-0.5 transition-colors group/copy',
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
                  <Check className="w-3 h-3 text-success-text shrink-0" />
                ) : (
                  <Copy className="w-3 h-3 opacity-0 group-hover/copy:opacity-100 transition-opacity shrink-0" />
                ))}
            </div>
          )}
        </div>

        <div
          className={cn(
            'relative rounded-full shrink-0 shadow-xl',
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
  customCosmeticUrls?: Record<string, string> | null;
  className?: string;
}

export function ProfileNameplateStrip({
  nameplate,
  displayName,
  customCosmeticUrls,
  className,
}: ProfileNameplateStripProps) {
  const { t } = useTranslation();
  if (!nameplate || nameplate === 'none') return null;

  return (
    <div
      className={cn(
        'relative h-9 rounded-xl border border-border/70 bg-card/60 overflow-hidden flex items-center px-2.5 gap-2',
        className,
      )}
    >
      <NameplateRenderer
        nameplateId={nameplate}
        imageUrl={resolveCosmeticMediaUrl('nameplate', nameplate, customCosmeticUrls)}
        playMode="always-once"
      />
      <span className="text-[11px] font-bold text-foreground relative z-10 truncate drop-shadow-xs">
        {displayName}
      </span>
      <span className="ml-auto text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-background/70 text-foreground/80 border border-border/60 relative z-10 shrink-0">
        {NAMEPLATES_LIST.find((n) => n.id === nameplate)?.name || t('Nameplate')}
      </span>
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
      <div className="flex items-center justify-between text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
        <span>{title}</span>
        {right}
      </div>
      {children}
    </div>
  );
}
