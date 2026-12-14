import React from 'react';
import { AnticeilLogo } from '@/shared/ui/anticeil-logo';
import { type CosmeticPlayMode } from '@/shared/ui/smart-gif-image';
import { ProfileEffectOverlay, ProfileFrameOverlay } from '@/shared/ui/profile-cosmetic-overlay';
import { getBuiltinBlenderMedia, getProfileFrameClassName } from '@/shared/contracts/profile/profile-constants';
import { cn } from '@/shared/utils';


import { SIZE_TOKENS, type ProfilePopupSkeletonSize } from './profile-popup-skeleton-tokens';
export type { ProfilePopupSkeletonSize } from './profile-popup-skeleton-tokens';

const BADGE_TINT_CLASSES = [
  'bg-warning/55',
  'bg-success/55',
  'bg-primary/55',
] as const;

const PRESENCE_PILL_ITEMS = [
  { dotClass: 'bg-status-online', active: true },
  { dotClass: 'bg-status-idle', active: false },
  { dotClass: 'bg-status-dnd', active: false },
  { dotClass: 'bg-muted-foreground/50', active: false },
] as const;



export interface ProfilePopupSkeletonProps {
  /** Profile effect preset ID or URL rendered across the skeleton container. */
  effectId?: string | null;
  /** Custom uploaded image/APNG/GIF URL for the profile effect overlay. */
  effectImageUrl?: string | null;
  /** Optional Animated WebP variant for high-density grids. */
  effectWebpUrl?: string | null;
  /** Optional static PNG fallback for Reduced Motion. */
  effectStaticUrl?: string | null;
  /** Profile frame preset ID applied to the outer card frame. */
  frameId?: string | null;
  /** Custom uploaded image/APNG/GIF URL overlaid on the card frame. */
  frameImageUrl?: string | null;
  /** Optional Animated WebP variant for the frame overlay. */
  frameWebpUrl?: string | null;
  /** Optional static PNG fallback for the frame overlay. */
  frameStaticUrl?: string | null;
  /** Prefer lightweight WebP animation in grid/list surfaces. */
  preferWebp?: boolean;
  /** Play-once behavior ('on-active' on grid hover, 'always-once' on modal open). */
  playMode?: CosmeticPlayMode;
  active?: boolean;
  playTrigger?: number | string | null;
  /** Responsive scale preset matching shop cards, pickers, or modal previews. */
  size?: ProfilePopupSkeletonSize;
  /** Override outer border classes (useful for empty/placeholder dashed states). */
  frameClassName?: string;
  className?: string;
  /** Swap the name and avatar skeleton bars for the viewer's identity. */
  revealUser?: boolean;
  userName?: string | null;
  userAvatarUrl?: string | null;
}

/**
 * Reusable Anticeil user-profile popover skeleton silhouette (top gradient banner,
 * left display-name + handle bars, right avatar mannequin + status dot, badge strip,
 * status input bar, 2x2 presence pills, bio/colony lines, and bottom CTA bar).
 * Serves as the shared preview container for profile frames and profile effects.
 */
export const ProfilePopupSkeleton: React.FC<ProfilePopupSkeletonProps> = ({
  effectId,
  effectImageUrl,
  effectWebpUrl,
  effectStaticUrl,
  frameId,
  frameImageUrl,
  frameWebpUrl,
  frameStaticUrl,
  preferWebp = true,
  playMode = 'always-once',
  active = false,
  playTrigger,
  size = 'sm',
  frameClassName,
  className,
  revealUser = false,
  userName,
  userAvatarUrl,
}) => {
  const s = SIZE_TOKENS[size];
  const showUserIdentity = revealUser && Boolean(userName || userAvatarUrl);
  const hasEffect = Boolean((effectId && effectId !== 'none') || effectImageUrl);
  const builtinFrame = getBuiltinBlenderMedia(frameId);
  const resolvedFrameImg = frameImageUrl || builtinFrame?.apng || null;
  const resolvedFrameWebp = frameWebpUrl || builtinFrame?.webp;
  const resolvedFrameStatic = frameStaticUrl || builtinFrame?.png;
  const resolvedFrameClass =
    frameClassName ||
    (frameId && frameId !== 'none'
      ? getProfileFrameClassName(frameId, 'border')
      : 'border border-border/80 shadow-lg');

  return (
    <div
      aria-hidden="true"
      className={cn(
        'relative bg-card overflow-visible select-none text-left',
        s.card,
        resolvedFrameClass,
        className,
      )}
    >
      {/* Profile Effect Overlay */}
      {hasEffect && (
        <ProfileEffectOverlay
          effectId={effectId}
          imageUrl={effectImageUrl}
          webpUrl={effectWebpUrl}
          staticUrl={effectStaticUrl}
          preferWebp={preferWebp}
          playMode={playMode}
          active={active}
          playTrigger={playTrigger}
        />
      )}

      {/* Custom Frame Media Overlay */}
      <ProfileFrameOverlay
        frameId={frameId}
        imageUrl={resolvedFrameImg}
        webpUrl={resolvedFrameWebp}
        staticUrl={resolvedFrameStatic}
        preferWebp={preferWebp}
        playMode={playMode}
        active={active}
        playTrigger={playTrigger}
      />

      {/* Clipped inner card surface (keeps rounded corners while outer frame ears stay uncropped) */}
      <div className="relative z-10 overflow-hidden rounded-[inherit]">
      {/* 1. Top Banner + Bottom Fade + Left Title/Handle + Right Avatar */}
      <div
        className={cn(
          'relative w-full bg-gradient-to-br from-muted-foreground/25 via-muted/40 to-card flex flex-col justify-between overflow-hidden',
          s.banner,
        )}
      >
        <div className="absolute inset-0 bg-gradient-to-t from-card via-card/70 via-40% to-transparent pointer-events-none" />

        {/* Top-right header action circle skeletons (Edit + Close) */}
        <div className={cn('relative z-10 flex justify-end', s.topControls)}>
          <span className={cn('rounded-full bg-background/55 border border-border/60', s.topBtn)} />
          <span className={cn('rounded-full bg-background/55 border border-border/60', s.topBtn)} />
        </div>

        {/* Left Name/@handle + Right Avatar Mannequin */}
        <div className={cn('relative z-10 flex items-end justify-between', s.bannerRow)}>
          <div className="min-w-0 flex-1">
            <div className="relative">
              <div
                className={cn(
                  'rounded-full bg-foreground/30 transition-opacity duration-300 ease-out motion-reduce:transition-none',
                  s.nameBar,
                  showUserIdentity && userName ? 'opacity-0' : 'opacity-100',
                )}
              />
              {userName && (
                <div
                  aria-hidden={!showUserIdentity}
                  className={cn(
                    'absolute inset-x-0 top-1/2 -translate-y-1/2 truncate text-foreground transition-opacity duration-300 ease-out motion-reduce:transition-none',
                    s.nameText,
                    showUserIdentity ? 'opacity-100' : 'opacity-0',
                  )}
                >
                  {userName}
                </div>
              )}
            </div>
            <div className={cn('rounded-full bg-muted-foreground/35', s.handleBar)} />
          </div>

          <div
            className={cn(
              'relative rounded-full bg-muted ring-card shrink-0 flex items-center justify-center',
              s.avatar,
            )}
          >
            <span className="size-full rounded-full overflow-hidden flex items-center justify-center relative">
              <AnticeilLogo
                useGradient={false}
                className={cn(
                  'size-[55%] text-muted-foreground/60 pointer-events-none transition-opacity duration-300 ease-out motion-reduce:transition-none',
                  showUserIdentity && userAvatarUrl && 'opacity-0',
                )}
              />
              {userAvatarUrl && (
                <img
                  src={userAvatarUrl}
                  alt=""
                  aria-hidden={!showUserIdentity}
                  className={cn(
                    'absolute inset-0 size-full object-cover transition-opacity duration-300 ease-out motion-reduce:transition-none',
                    showUserIdentity ? 'opacity-100' : 'opacity-0',
                  )}
                />
              )}
            </span>
            <span className={cn('absolute rounded-full bg-status-online ring-card', s.statusDot)} />
          </div>
        </div>
      </div>

      {/* 2. Popover Body Skeleton */}
      <div className={cn('relative z-10', s.body)}>
        {/* Badges pill */}
        <div
          className={cn(
            'inline-flex items-center border border-border/60 bg-background/40',
            s.badgeContainer,
          )}
        >
          {BADGE_TINT_CLASSES.map((tintClass) => (
            <span key={tintClass} className={cn(tintClass, s.badgeItem)} />
          ))}
        </div>

        {/* Custom status input pill */}
        <div
          className={cn(
            'w-full flex items-center border border-border/50 bg-background/35',
            s.statusBar,
          )}
        >
          <span className={cn('rounded-full bg-muted-foreground/45 shrink-0', s.statusIcon)} />
          <span className={cn('rounded-full bg-muted-foreground/25', s.statusText)} />
        </div>

        {/* Presence section (STATUS KEHADIRAN 2x2 grid) */}
        <div className="space-y-[2.5px]">
          <div className={cn('rounded-full bg-muted-foreground/35', s.sectionLabel)} />
          <div className={cn('grid grid-cols-2', s.presenceGrid)}>
            {PRESENCE_PILL_ITEMS.map(({ dotClass, active }) => (
              <div
                key={dotClass}
                className={cn(
                  'flex items-center border',
                  active ? 'border-primary/70 bg-primary/15' : 'border-border/50 bg-background/30',
                  s.presencePill,
                )}
              >
                <span className={cn('rounded-full shrink-0', dotClass, s.presenceDot)} />
                <span
                  className={cn(
                    'rounded-full',
                    active ? 'bg-foreground/30' : 'bg-muted-foreground/25',
                    s.presenceText,
                  )}
                />
              </div>
            ))}
          </div>
        </div>

        {/* Bio / Member Since / Colony pills */}
        {s.showExtendedSections ? (
          <>
            <div className={s.aboutBlock}>
              <div className={cn('rounded-full bg-muted-foreground/35', s.sectionLabel)} />
              <div className="h-2 w-4/5 rounded-full bg-muted-foreground/20" />
            </div>
            <div className={s.aboutBlock}>
              <div className={cn('rounded-full bg-muted-foreground/35', s.sectionLabel)} />
              <div className={cn('flex items-center', s.colonyChips)}>
                <span className={cn('bg-background/40 border border-border/50', s.colonyChip)} />
                <span className={cn('bg-background/40 border border-border/50', s.colonyChip)} />
              </div>
            </div>
          </>
        ) : (
          size !== 'xs' && (
            <div className={cn('flex items-center', s.colonyChips)}>
              <span className={cn('bg-background/40 border border-border/50', s.colonyChip)} />
              <span className={cn('bg-background/40 border border-border/50', s.colonyChip)} />
            </div>
          )
        )}

        {/* 3. Footer Action Row: Wide Primary Button + 2 Square Icon Buttons */}
        <div className={cn('flex items-center', s.footer)}>
          <div className={cn('flex-1 bg-primary/85', s.cta)} />
          <div className={cn('bg-muted/60 border border-border/50 shrink-0', s.actionSquare)} />
          <div className={cn('bg-muted/60 border border-border/50 shrink-0', s.actionSquare)} />
        </div>
      </div>
      </div>
    </div>
  );
};
