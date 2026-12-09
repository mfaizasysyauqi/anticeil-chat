import React from 'react';
import { AnticeilLogo } from '@/components/ui/anticeil-logo';
import { CosmeticMedia, type CosmeticPlayMode } from '@/components/ui/smart-gif-image';
import { ProfileEffectOverlay, ProfileFrameOverlay } from '@/features/profile/components/profile-cosmetic-overlay';
import { getBuiltinBlenderMedia, getProfileFrameClassName } from '@/features/profile/data/profile-constants';
import { cn } from '@/lib/utils';

export type ProfilePopupSkeletonSize = 'xs' | 'sm' | 'md' | 'lg';

interface SizeTokens {
  card: string;
  banner: string;
  topControls: string;
  topBtn: string;
  bannerRow: string;
  nameBar: string;
  handleBar: string;
  avatar: string;
  statusDot: string;
  body: string;
  badgeContainer: string;
  badgeItem: string;
  statusBar: string;
  statusIcon: string;
  statusText: string;
  sectionLabel: string;
  presenceGrid: string;
  presencePill: string;
  presenceDot: string;
  presenceText: string;
  aboutBlock: string;
  colonyChips: string;
  colonyChip: string;
  footer: string;
  cta: string;
  actionSquare: string;
  showExtendedSections: boolean;
}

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

const SIZE_TOKENS: Record<ProfilePopupSkeletonSize, SizeTokens> = {
  xs: {
    card: 'w-[68px] rounded-lg',
    banner: 'h-[19px] px-1 pt-0.5 pb-1',
    topControls: 'gap-0.5',
    topBtn: 'size-[4px]',
    bannerRow: 'gap-1',
    nameBar: 'h-[3px] w-7',
    handleBar: 'h-[2px] w-5 mt-[1.5px]',
    avatar: 'size-[12px] ring-[1.5px]',
    statusDot: 'size-[3.5px] -bottom-[0.5px] -right-[0.5px] ring-[1px]',
    body: 'px-1 pt-1 pb-1 space-y-[2.5px]',
    badgeContainer: 'px-0.5 py-[1.5px] gap-[2px] rounded',
    badgeItem: 'size-[3px] rounded-[1px]',
    statusBar: 'h-[6px] px-1 gap-1 rounded-[3px]',
    statusIcon: 'size-[3px]',
    statusText: 'h-[2px] w-7',
    sectionLabel: 'h-[2px] w-5',
    presenceGrid: 'gap-[2px]',
    presencePill: 'h-[6px] px-1 gap-[2px] rounded-[3px]',
    presenceDot: 'size-[2.5px]',
    presenceText: 'h-[1.5px] w-3',
    aboutBlock: 'hidden',
    colonyChips: 'gap-[2px]',
    colonyChip: 'h-[5px] w-4 rounded-[2px]',
    footer: 'pt-[1.5px] gap-[2px]',
    cta: 'h-[7px] rounded-[3px]',
    actionSquare: 'size-[7px] rounded-[3px]',
    showExtendedSections: false,
  },
  sm: {
    card: 'w-[94px] sm:w-[100px] rounded-xl',
    banner: 'h-[27px] px-1.5 pt-1 pb-1',
    topControls: 'gap-0.5',
    topBtn: 'size-[5px]',
    bannerRow: 'gap-1.5',
    nameBar: 'h-[4px] w-11',
    handleBar: 'h-[2.5px] w-7 mt-[2px]',
    avatar: 'size-[17px] ring-2',
    statusDot: 'size-[4.5px] bottom-0 right-0 ring-[1.5px]',
    body: 'px-1.5 pt-1 pb-1.5 space-y-[3.5px]',
    badgeContainer: 'px-1 py-[2px] gap-[2.5px] rounded-[4px]',
    badgeItem: 'size-[4px] rounded-[1.5px]',
    statusBar: 'h-[7.5px] px-1.5 gap-1 rounded-[4px]',
    statusIcon: 'size-[3.5px]',
    statusText: 'h-[2px] w-9',
    sectionLabel: 'h-[2px] w-7',
    presenceGrid: 'gap-[2.5px]',
    presencePill: 'h-[8px] px-1 gap-1 rounded-[4px]',
    presenceDot: 'size-[3px]',
    presenceText: 'h-[2px] w-4',
    aboutBlock: 'space-y-[2.5px]',
    colonyChips: 'gap-[2.5px]',
    colonyChip: 'h-[6.5px] w-6 rounded-[3px]',
    footer: 'pt-[1px] gap-[3px]',
    cta: 'h-[10px] rounded-[4px]',
    actionSquare: 'size-[10px] rounded-[4px]',
    showExtendedSections: false,
  },
  md: {
    card: 'w-full max-w-[232px] rounded-2xl',
    banner: 'h-14 px-3 pt-2 pb-2',
    topControls: 'gap-1.5',
    topBtn: 'size-3.5',
    bannerRow: 'gap-2.5',
    nameBar: 'h-3 w-28',
    handleBar: 'h-2 w-20 mt-1',
    avatar: 'size-10 ring-[3px]',
    statusDot: 'size-2.5 bottom-0 right-0 ring-2',
    body: 'px-3 pt-2 pb-3 space-y-2',
    badgeContainer: 'px-1.5 py-1 gap-1 rounded-md',
    badgeItem: 'size-2.5 rounded-[3px]',
    statusBar: 'h-6 px-2 gap-1.5 rounded-lg',
    statusIcon: 'size-2.5',
    statusText: 'h-2 w-24',
    sectionLabel: 'h-2 w-16',
    presenceGrid: 'gap-1.5',
    presencePill: 'h-6 px-2 gap-1.5 rounded-lg',
    presenceDot: 'size-1.5',
    presenceText: 'h-2 w-10',
    aboutBlock: 'space-y-1',
    colonyChips: 'gap-1.5',
    colonyChip: 'h-4 w-12 rounded-md',
    footer: 'pt-1 gap-1.5',
    cta: 'h-7 rounded-lg',
    actionSquare: 'size-7 rounded-lg',
    showExtendedSections: true,
  },
  lg: {
    card: 'w-full max-w-[280px] sm:max-w-[300px] rounded-2xl',
    banner: 'h-20 px-3.5 pt-2.5 pb-2.5',
    topControls: 'gap-1.5',
    topBtn: 'size-4.5',
    bannerRow: 'gap-3',
    nameBar: 'h-3.5 w-36',
    handleBar: 'h-2 w-24 mt-1.5',
    avatar: 'size-12 ring-[3px]',
    statusDot: 'size-3 bottom-0 right-0 ring-2',
    body: 'px-3.5 pt-2.5 pb-3.5 space-y-2.5',
    badgeContainer: 'px-2 py-1 gap-1.5 rounded-lg',
    badgeItem: 'size-3.5 rounded',
    statusBar: 'h-7 px-2.5 gap-2 rounded-lg',
    statusIcon: 'size-3',
    statusText: 'h-2 w-28',
    sectionLabel: 'h-2 w-20',
    presenceGrid: 'gap-1.5',
    presencePill: 'h-7 px-2.5 gap-2 rounded-lg',
    presenceDot: 'size-2',
    presenceText: 'h-2 w-12',
    aboutBlock: 'space-y-1.5',
    colonyChips: 'gap-2',
    colonyChip: 'h-5 w-16 rounded-md',
    footer: 'pt-1 gap-2',
    cta: 'h-8 rounded-lg',
    actionSquare: 'size-8 rounded-lg',
    showExtendedSections: true,
  },
};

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
}) => {
  const s = SIZE_TOKENS[size];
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
            <div className={cn('rounded-full bg-foreground/30', s.nameBar)} />
            <div className={cn('rounded-full bg-muted-foreground/35', s.handleBar)} />
          </div>

          <div
            className={cn(
              'relative rounded-full bg-muted ring-card shrink-0 flex items-center justify-center',
              s.avatar,
            )}
          >
            <AnticeilLogo useGradient={false} className="size-[55%] text-muted-foreground/60 pointer-events-none" />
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
