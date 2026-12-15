import React from 'react';
import { AnticeilLogo } from '@/shared/ui/anticeil-logo';
import { type CosmeticPlayMode } from '@/shared/ui/smart-gif-image';
import { ProfileEffectOverlay, ProfileFrameOverlay } from '@/shared/ui/profile-cosmetic-overlay';
import { getBuiltinBlenderMedia, getProfileFrameClassName } from '@/shared/contracts/profile/profile-constants';
import { PROFILE_CARD_LAYOUT, type ProfileTemplateSize } from '@/shared/contracts/profile/profile-layout';
import { cn } from '@/shared/utils';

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

const TEMPLATE_WIDTH = PROFILE_CARD_LAYOUT.TEMPLATE_WIDTH_PX;
const TEMPLATE_HEIGHT = PROFILE_CARD_LAYOUT.TEMPLATE_HEIGHT_PX;
const TEMPLATE_WIDTHS = PROFILE_CARD_LAYOUT.TEMPLATE_WIDTHS_PX;

const TEMPLATE_LAYOUT = {
  banner: 'h-20 px-3.5 pt-2.5 pb-2.5',
  topControls: 'gap-1.5',
  topBtn: 'size-4.5',
  bannerRow: 'gap-3',
  nameBar: 'h-3.5 w-36',
  nameText: 'text-base leading-tight font-black',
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
} as const;

export interface ProfilePopupSkeletonProps {
  effectId?: string | null;
  effectImageUrl?: string | null;
  effectWebpUrl?: string | null;
  effectStaticUrl?: string | null;
  frameId?: string | null;
  frameImageUrl?: string | null;
  frameWebpUrl?: string | null;
  frameStaticUrl?: string | null;
  preferWebp?: boolean;
  playMode?: CosmeticPlayMode;
  active?: boolean;
  playTrigger?: number | string | null;
  size?: ProfilePopupSkeletonSize;
  frameClassName?: string;
  className?: string;
  revealUser?: boolean;
  userName?: string | null;
  userAvatarUrl?: string | null;
}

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
  const width = TEMPLATE_WIDTHS[size];
  const scale = width / TEMPLATE_WIDTH;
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
      className={cn('relative shrink-0 select-none', className)}
      style={{ width, height: TEMPLATE_HEIGHT * scale }}
    >
      <div
        className="absolute left-0 top-0 origin-top-left"
        style={{
          width: TEMPLATE_WIDTH,
          height: TEMPLATE_HEIGHT,
          transform: `scale(${scale})`,
        }}
      >
        <div
          className={cn(
            'relative h-full flex flex-col overflow-visible rounded-2xl bg-card text-left',
            resolvedFrameClass,
          )}
        >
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

          <div className="relative z-10 flex min-h-0 flex-1 flex-col overflow-hidden rounded-[inherit]">
            <div
              className={cn(
                'relative flex w-full shrink-0 flex-col justify-between overflow-hidden bg-gradient-to-br from-muted-foreground/25 via-muted/40 to-card',
                TEMPLATE_LAYOUT.banner,
              )}
            >
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-card via-card/70 via-40% to-transparent" />

              <div className={cn('relative z-10 flex justify-end', TEMPLATE_LAYOUT.topControls)}>
                <span className={cn('rounded-full border border-border/60 bg-background/55', TEMPLATE_LAYOUT.topBtn)} />
                <span className={cn('rounded-full border border-border/60 bg-background/55', TEMPLATE_LAYOUT.topBtn)} />
              </div>

              <div className={cn('relative z-10 flex items-end justify-between', TEMPLATE_LAYOUT.bannerRow)}>
                <div className="min-w-0 flex-1">
                  <div className="relative">
                    <div
                      className={cn(
                        'rounded-full bg-foreground/30 transition-opacity duration-300 ease-out motion-reduce:transition-none',
                        TEMPLATE_LAYOUT.nameBar,
                        showUserIdentity && userName ? 'opacity-0' : 'opacity-100',
                      )}
                    />
                    {userName && (
                      <div
                        aria-hidden={!showUserIdentity}
                        className={cn(
                          'absolute inset-x-0 top-1/2 -translate-y-1/2 truncate text-foreground transition-opacity duration-300 ease-out motion-reduce:transition-none',
                          TEMPLATE_LAYOUT.nameText,
                          showUserIdentity ? 'opacity-100' : 'opacity-0',
                        )}
                      >
                        {userName}
                      </div>
                    )}
                  </div>
                  <div className={cn('rounded-full bg-muted-foreground/35', TEMPLATE_LAYOUT.handleBar)} />
                </div>

                <div
                  className={cn(
                    'relative flex shrink-0 items-center justify-center rounded-full bg-muted ring-card',
                    TEMPLATE_LAYOUT.avatar,
                  )}
                >
                  <span className="relative flex size-full items-center justify-center overflow-hidden rounded-full">
                    <AnticeilLogo
                      useGradient={false}
                      className={cn(
                        'pointer-events-none size-[55%] text-muted-foreground/60 transition-opacity duration-300 ease-out motion-reduce:transition-none',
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
                  <span className={cn('absolute rounded-full bg-status-online ring-card', TEMPLATE_LAYOUT.statusDot)} />
                </div>
              </div>
            </div>

            <div
              className={cn(
                'relative z-10 flex flex-1 flex-col justify-between',
                TEMPLATE_LAYOUT.body,
              )}
            >
              <div
                className={cn(
                  'inline-flex items-center border border-border/60 bg-background/40',
                  TEMPLATE_LAYOUT.badgeContainer,
                )}
              >
                {BADGE_TINT_CLASSES.map((tintClass) => (
                  <span key={tintClass} className={cn(tintClass, TEMPLATE_LAYOUT.badgeItem)} />
                ))}
              </div>

              <div
                className={cn(
                  'flex w-full items-center border border-border/50 bg-background/35',
                  TEMPLATE_LAYOUT.statusBar,
                )}
              >
                <span className={cn('shrink-0 rounded-full bg-muted-foreground/45', TEMPLATE_LAYOUT.statusIcon)} />
                <span className={cn('rounded-full bg-muted-foreground/25', TEMPLATE_LAYOUT.statusText)} />
              </div>

              <div className="space-y-1.5">
                <div className={cn('rounded-full bg-muted-foreground/35', TEMPLATE_LAYOUT.sectionLabel)} />
                <div className={cn('grid grid-cols-2', TEMPLATE_LAYOUT.presenceGrid)}>
                  {PRESENCE_PILL_ITEMS.map(({ dotClass, active: isActive }) => (
                    <div
                      key={dotClass}
                      className={cn(
                        'flex items-center border',
                        isActive ? 'border-primary/70 bg-primary/15' : 'border-border/50 bg-background/30',
                        TEMPLATE_LAYOUT.presencePill,
                      )}
                    >
                      <span className={cn('shrink-0 rounded-full', dotClass, TEMPLATE_LAYOUT.presenceDot)} />
                      <span
                        className={cn(
                          'rounded-full',
                          isActive ? 'bg-foreground/30' : 'bg-muted-foreground/25',
                          TEMPLATE_LAYOUT.presenceText,
                        )}
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className={TEMPLATE_LAYOUT.aboutBlock}>
                <div className={cn('rounded-full bg-muted-foreground/35', TEMPLATE_LAYOUT.sectionLabel)} />
                <div className="h-2 w-4/5 rounded-full bg-muted-foreground/20" />
              </div>

              <div className={TEMPLATE_LAYOUT.aboutBlock}>
                <div className={cn('rounded-full bg-muted-foreground/35', TEMPLATE_LAYOUT.sectionLabel)} />
                <div className={cn('flex items-center', TEMPLATE_LAYOUT.colonyChips)}>
                  <span className={cn('border border-border/50 bg-background/40', TEMPLATE_LAYOUT.colonyChip)} />
                  <span className={cn('border border-border/50 bg-background/40', TEMPLATE_LAYOUT.colonyChip)} />
                </div>
              </div>

              <div className={cn('flex items-center', TEMPLATE_LAYOUT.footer)}>
                <div className={cn('flex-1 bg-primary/85', TEMPLATE_LAYOUT.cta)} />
                <div className={cn('shrink-0 border border-border/50 bg-muted/60', TEMPLATE_LAYOUT.actionSquare)} />
                <div className={cn('shrink-0 border border-border/50 bg-muted/60', TEMPLATE_LAYOUT.actionSquare)} />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export type ProfilePopupSkeletonSize = ProfileTemplateSize;
