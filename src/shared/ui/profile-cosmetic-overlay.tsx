import React, { useEffect, useState } from 'react';
import { cn } from '@/shared/utils/index';
import { useReducedMotionPreference } from '@/shared/ui/media-playback-cache';
import { CosmeticMedia, type CosmeticPlayMode } from '@/shared/ui/smart-gif-image';
import { PROFILE_EFFECT_BG_MAP, getBuiltinBlenderMedia, hasCustomCosmeticMedia, isCosmeticMediaUrl } from '@/shared/contracts/profile/profile-constants';

export interface ProfileEffectOverlayProps {
  effectId?: string | null;
  imageUrl?: string | null;
  webpUrl?: string | null;
  staticUrl?: string | null;
  preferWebp?: boolean;
  playMode?: CosmeticPlayMode;
  active?: boolean;
  playTrigger?: number | string | null;
  durationMs?: number;
  className?: string;
}

const EFFECT_FADE_MS = 700;
const DEFAULT_EFFECT_DURATION_MS = 2480;

// Profile effects are transient overlays: in 'always-once' mode the animation
// plays a single run, fades out, and unmounts. Nothing may rest permanently on
// the card (no static frame, no parked shapes over buttons/text). See the
// authoring rule in public/shop/blender/README.md before exporting new effects.
export const ProfileEffectOverlay: React.FC<ProfileEffectOverlayProps> = ({
  effectId,
  imageUrl,
  webpUrl,
  staticUrl,
  preferWebp = true,
  playMode = 'always-once',
  active = false,
  playTrigger,
  durationMs = DEFAULT_EFFECT_DURATION_MS,
  className,
}) => {
  const isReducedMotion = useReducedMotionPreference();
  const isTransient = playMode === 'always-once';
  const [isFadingOut, setIsFadingOut] = useState(false);
  const [isExited, setIsExited] = useState(false);

  useEffect(() => {
    setIsFadingOut(false);
    setIsExited(false);
    if (!isTransient || isReducedMotion) return;

    const fadeTimer = window.setTimeout(() => setIsFadingOut(true), durationMs);
    const exitTimer = window.setTimeout(() => setIsExited(true), durationMs + EFFECT_FADE_MS);
    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(exitTimer);
    };
  }, [isTransient, isReducedMotion, effectId, imageUrl, playTrigger, durationMs]);

  if (isTransient && isReducedMotion) return null;
  if (isExited) return null;
  if (!effectId || effectId === 'none') {
    if (!imageUrl) return null;
  }

  const builtin = getBuiltinBlenderMedia(effectId);
  const mediaSrc = imageUrl || (isCosmeticMediaUrl(effectId) ? effectId! : null) || builtin?.apng || null;
  const bgClass = (effectId && PROFILE_EFFECT_BG_MAP[effectId]) || '';

  return (
    <div
      className={cn(
        'absolute inset-0 pointer-events-none select-none z-30 overflow-hidden rounded-[inherit] transition-opacity duration-700',
        bgClass,
        className,
        isFadingOut && 'opacity-0',
      )}
    >
      {!mediaSrc && effectId === 'teal_sparkles' && (
        <>
          <span className="absolute top-[12%] left-[16%] size-1.5 rounded-full bg-accent-cyan shadow-[0_0_8px_hsl(var(--accent-cyan))] " />
          <span className="absolute top-[26%] right-[22%] size-2 rounded-full bg-accent-teal shadow-[0_0_10px_hsl(var(--accent-teal))] animate-ping" />
          <span className="absolute top-[52%] left-[34%] size-1.5 rounded-full bg-accent-cyan-text shadow-[0_0_8px_hsl(var(--accent-cyan))] " />
          <span className="absolute bottom-[24%] left-[18%] size-1.5 rounded-full bg-accent-teal shadow-[0_0_8px_hsl(var(--accent-teal))] " />
          <span className="absolute bottom-[12%] right-[16%] size-2 rounded-full bg-accent-cyan shadow-[0_0_10px_hsl(var(--accent-cyan))] " />
        </>
      )}
      {!mediaSrc && effectId === 'fireflies' && (
        <>
          <span className="absolute top-[14%] left-[22%] size-2 rounded-full bg-warning shadow-[0_0_10px_hsl(var(--warning))] " />
          <span className="absolute top-[28%] right-[18%] size-1.5 rounded-full bg-tier-pollen shadow-[0_0_8px_hsl(var(--tier-pollen))] animate-ping" />
          <span className="absolute top-1/2 left-1/2 size-2 rounded-full bg-warning-text shadow-[0_0_10px_hsl(var(--warning))] " />
          <span className="absolute bottom-[22%] left-[20%] size-1.5 rounded-full bg-tier-pollen shadow-[0_0_8px_hsl(var(--tier-pollen))] " />
          <span className="absolute bottom-[12%] right-[20%] size-2 rounded-full bg-warning shadow-[0_0_10px_hsl(var(--warning))] " />
        </>
      )}
      {!mediaSrc && effectId === 'aurora_glow' && (
        <div className="absolute inset-0 bg-gradient-to-tr from-success/20 via-accent-purple/25 to-accent-pink/25 " />
      )}
      {mediaSrc && (
        <CosmeticMedia
          src={mediaSrc}
          webpSrc={webpUrl || builtin?.webp}
          staticSrc={isTransient ? undefined : staticUrl || builtin?.png}
          preferWebp={preferWebp}
          playMode={playMode}
          active={active}
          playTrigger={playTrigger}
          durationMs={durationMs}
          alt="Profile Effect"
          className="absolute inset-0 size-full object-fill pointer-events-none select-none animate-in fade-in duration-300"
        />
      )}
    </div>
  );
};

const DEFAULT_FRAME_INSET_CLASS = '-inset-[10%] w-[120%] h-[120%]';

export interface ProfileFrameOverlayProps {
  frameId?: string | null;
  imageUrl?: string | null;
  webpUrl?: string | null;
  staticUrl?: string | null;
  preferWebp?: boolean;
  playMode?: CosmeticPlayMode;
  active?: boolean;
  playTrigger?: number | string | null;
  alt?: string;
  className?: string;
}

export const ProfileFrameOverlay: React.FC<ProfileFrameOverlayProps> = ({
  frameId,
  imageUrl,
  webpUrl,
  staticUrl,
  preferWebp = true,
  playMode = 'always-once',
  active = false,
  playTrigger,
  alt = 'Profile Frame',
  className,
}) => {
  if (!frameId || frameId === 'none') {
    if (!imageUrl) return null;
  }

  const builtin = getBuiltinBlenderMedia(frameId);

  // Keep the resting state on the same artwork as the hover animation. The animated
  // file wins for playback (database media stays authoritative), the resting image is
  // frame 0 of that same file via CosmeticMedia's `preferAnimatedStill`, and a stale
  // database still is only the pre-capture fallback - the builtin PNG wins there
  // because it is pixel-identical to frame 0 of the bundled animation.
  const mediaSrc = imageUrl || builtin?.apng || (isCosmeticMediaUrl(frameId) ? frameId! : null);
  const resolvedWebp = webpUrl || builtin?.webp;
  const resolvedStatic = builtin?.png || staticUrl;

  if (!mediaSrc && !resolvedWebp && !resolvedStatic) return null;

  const insetClass = DEFAULT_FRAME_INSET_CLASS;

  // Bundled artwork already rests on a still that is pixel-identical to frame 0, so the
  // capture only pays for itself when a database upload replaced part of the set.
  const restOnAnimatedFrameZero = hasCustomCosmeticMedia(builtin, { imageUrl, webpUrl, staticUrl });

  return (
    <div className={cn('absolute pointer-events-none select-none z-40', insetClass, className)}>
      <CosmeticMedia
        src={mediaSrc}
        webpSrc={resolvedWebp}
        staticSrc={resolvedStatic}
        preferWebp={preferWebp}
        playMode={playMode}
        active={active}
        playTrigger={playTrigger}
        alt={alt}
        loading="eager"
        preferAnimatedStill={restOnAnimatedFrameZero}
        className="size-full object-fill pointer-events-none select-none"
      />
    </div>
  );
};
