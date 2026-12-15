import React from 'react';
import { cn } from '@/shared/utils/index';
import { CosmeticMedia, type CosmeticPlayMode } from '@/shared/ui/smart-gif-image';
import { getBuiltinBlenderMedia, hasCustomCosmeticMedia } from '@/shared/contracts/profile/profile-constants';
import { AvatarDecorationArtCyber } from '@/shared/ui/avatar-decoration-art-cyber';
import { AvatarDecorationArtMystic } from '@/shared/ui/avatar-decoration-art-mystic';
import { AVATAR_DECORATION_LAYOUT } from '@/shared/contracts/profile/profile-layout';

const DECORATION_BOX_STYLE = {
  width: `${AVATAR_DECORATION_LAYOUT.SCALE_PERCENT}%`,
  height: `${AVATAR_DECORATION_LAYOUT.SCALE_PERCENT}%`,
  left: `${AVATAR_DECORATION_LAYOUT.INSET_PERCENT}%`,
  top: `${AVATAR_DECORATION_LAYOUT.INSET_PERCENT}%`,
} as const;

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
      <div
        style={DECORATION_BOX_STYLE}
        className={cn('absolute pointer-events-none select-none z-30', className)}
      >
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
      style={DECORATION_BOX_STYLE}
      className={cn(
        'absolute pointer-events-none select-none z-30 flex items-center justify-center',
        className
      )}
    >
      <svg
        viewBox="-2.6667 -2.6667 125.3333 125.3333"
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
