import React from 'react';
import { cn } from '@/shared/utils';
import { AnticeilLogo } from '@/shared/ui/anticeil-logo';
import { CosmeticMedia, type CosmeticPlayMode } from '@/shared/ui/smart-gif-image';
import { AvatarDecorationRenderer } from '@/shared/ui/avatar-decoration-renderer';

export interface AnticeilAvatarMannequinProps {
  className?: string;
  style?: React.CSSProperties;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'card' | 'xl';
  avatarUrl?: string | null;
  avatarWebpUrl?: string | null;
  avatarStaticUrl?: string | null;
  avatarVisible?: boolean;
  statusDot?: boolean;
  statusColor?: string;
  decorationId?: string | null;
  decorationImageUrl?: string | null;
  decorationWebpUrl?: string | null;
  decorationStaticUrl?: string | null;
  preferWebp?: boolean;
  playMode?: CosmeticPlayMode;
  active?: boolean;
  playTrigger?: number | string | null;
  useGradientLogo?: boolean;
  alt?: string;
}

const SIZE_CONFIGS = {
  xs: {
    container: 'size-6',
    logo: 'size-3.5',
    dot: 'size-2 -bottom-0.5 -right-0.5 border',
  },
  sm: {
    container: 'size-7',
    logo: 'size-4',
    dot: 'size-2.5 -bottom-0.5 -right-0.5 border-[1.5px]',
  },
  md: {
    container: 'size-9 sm:size-10',
    logo: 'size-5 sm:size-5.5',
    dot: 'size-3 -bottom-0.5 -right-0.5 border-2',
  },
  lg: {
    container: 'size-12 sm:size-14',
    logo: 'size-6.5 sm:size-7',
    dot: 'size-3.5 -bottom-0.5 -right-0.5 border-2',
  },
  card: {
    container: 'size-16 sm:size-18',
    logo: 'size-8 sm:size-9',
    dot: 'size-3.5 -bottom-0.5 -right-0.5 border-2',
  },
  xl: {
    container: 'size-20 sm:size-24',
    logo: 'size-10 sm:size-12',
    dot: 'size-5 -bottom-1 -right-1 border-2',
  },
};

/**
 * Reusable Anticeil Mannequin Avatar
 * Mirrors Discord Clyde mannequin avatar with Anticeil Geometric Logo.
 * Provides consistent styling across Shop, Profile Dialogs, Nameplates, and Upload modals.
 */
export const AnticeilAvatarMannequin: React.FC<AnticeilAvatarMannequinProps> = ({
  className,
  style,
  size = 'md',
  avatarUrl,
  avatarWebpUrl,
  avatarStaticUrl,
  avatarVisible = true,
  statusDot = false,
  statusColor = 'hsl(var(--status-online))',
  decorationId,
  decorationImageUrl,
  decorationWebpUrl,
  decorationStaticUrl,
  preferWebp = true,
  playMode = 'idle',
  active = false,
  playTrigger,
  useGradientLogo = false,
  alt = 'Anticeil Mannequin',
}) => {
  const config = SIZE_CONFIGS[size] || SIZE_CONFIGS.md;

  return (
    <div
      style={style}
      className={cn(
        'relative rounded-full flex items-center justify-center shrink-0 z-10 shadow-xs select-none',
        config.container,
        className
      )}
    >
      {/* Inner avatar circular clipping with themed surface */}
      <div className="size-full rounded-full overflow-hidden bg-muted border border-border/60 flex items-center justify-center relative">
        <div
          className={cn(
            'text-muted-foreground/60 flex items-center justify-center pointer-events-none select-none transition-opacity duration-300 ease-out motion-reduce:transition-none',
            config.logo,
            avatarUrl && avatarVisible && 'opacity-0'
          )}        >
          <AnticeilLogo className="size-full fill-current" useGradient={useGradientLogo} />
        </div>
        {avatarUrl && (
          <CosmeticMedia
            src={avatarUrl}
            webpSrc={avatarWebpUrl}
            staticSrc={avatarStaticUrl}
            preferWebp={preferWebp}
            playMode={playMode}
            active={active}
            playTrigger={playTrigger}
            alt={alt}
            className={cn(
              'absolute inset-0 size-full object-cover transition-opacity duration-300 ease-out motion-reduce:transition-none',
              avatarVisible ? 'opacity-100' : 'opacity-0'
            )}
          />
        )}
      </div>

      {/* Online Status Dot */}
      {statusDot && (
        <div
          style={{ backgroundColor: statusColor }}
          className={cn(
            'absolute rounded-full border-card z-20 pointer-events-none',
            config.dot
          )}
        />
      )}

      {/* Optional Overlaid Avatar Decoration */}
      {((decorationId && decorationId !== 'none') || decorationImageUrl) && (
        <AvatarDecorationRenderer
          decorationId={decorationId}
          imageUrl={decorationImageUrl}
          webpUrl={decorationWebpUrl}
          staticUrl={decorationStaticUrl}
          preferWebp={preferWebp}
          playMode={playMode}
          active={active}
          playTrigger={playTrigger}
        />
      )}
    </div>
  );
};
