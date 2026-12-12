import React from 'react';
import { cn } from '@/shared/utils/index';
import { CosmeticMedia, type CosmeticPlayMode } from '@/shared/ui/smart-gif-image';
import { getBuiltinBlenderMedia, hasCustomCosmeticMedia } from '@/shared/contracts/profile/profile-constants';
import { AvatarDecorationArtCyber } from '@/features/profile/presentation/components/avatar-decoration-art-cyber';
import { AvatarDecorationArtMystic } from '@/features/profile/presentation/components/avatar-decoration-art-mystic';

interface AvatarDecorationRendererProps {
  decorationId?: string | null;
  imageUrl?: string | null;
  webpUrl?: string | null;
  staticUrl?: string | null;
  preferWebp?: boolean;
  playMode?: CosmeticPlayMode;
  active?: boolean;
  playTrigger?: number | string | null;
  className?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'custom';
}

export const AvatarDecorationRenderer: React.FC<AvatarDecorationRendererProps> = ({
  decorationId,
  imageUrl,
  webpUrl,
  staticUrl,
  preferWebp = true,
  playMode = 'idle',
  active = false,
  playTrigger,
  className,
}) => {
  if ((!decorationId || decorationId === 'none') && !imageUrl) {
    return null;
  }

  const builtin = getBuiltinBlenderMedia(decorationId);
  const resolvedImg =
    imageUrl ||
    (decorationId &&
    (decorationId.startsWith('http://') ||
      decorationId.startsWith('https://') ||
      decorationId.startsWith('data:image') ||
      decorationId.startsWith('/'))
      ? decorationId
      : null) ||
    builtin?.apng ||
    null;

  if (resolvedImg) {
    return (
      <div className={cn('absolute -inset-[12%] size-[124%] pointer-events-none select-none z-30', className)}>
        <CosmeticMedia
          src={resolvedImg}
          webpSrc={webpUrl || builtin?.webp}
          staticSrc={staticUrl || builtin?.png}
          preferWebp={preferWebp}
          playMode={playMode}
          active={active}
          playTrigger={playTrigger}
          preferAnimatedStill={hasCustomCosmeticMedia(builtin, { imageUrl, webpUrl, staticUrl })}
          alt="Avatar Decoration"
          className="size-full object-contain filter drop-shadow-[0_0_8px_rgba(0,0,0,0.8)]"
        />
      </div>
    );
  }

  // Pure SVG Animated Decorations
  return (
    <div
      className={cn(
        'absolute -inset-[12%] size-[124%] pointer-events-none select-none z-30 flex items-center justify-center',
        className
      )}
    >
      <svg
        viewBox="0 0 120 120"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="size-full overflow-visible"
        style={{ overflow: 'visible' }}
      >
        <AvatarDecorationArtCyber decorationId={decorationId} />
        <AvatarDecorationArtMystic decorationId={decorationId} />
      </svg>
    </div>
  );
};
