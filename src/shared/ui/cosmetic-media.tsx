import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { isVideoMediaUrl } from '@/shared/utils/upload';
import { cn } from '@/shared/utils';
import {
  cosmeticBlobCache,
  fetchCosmeticBlob,
  frameZeroCache,
  useReducedMotionPreference,
} from './media-playback-cache';

export type CosmeticPlayMode = 'idle' | 'on-active' | 'always-once' | 'loop';

function canCaptureFrame(src: string): boolean {
  if (src.startsWith('data:') || src.startsWith('blob:')) return true;
  if (typeof window === 'undefined') return false;
  try {
    return new URL(src, window.location.href).origin === window.location.origin;
  } catch {
    return false;
  }
}

export interface CosmeticMediaProps {
  src?: string | null;
  webpSrc?: string | null;
  staticSrc?: string | null;
  videoSrc?: string | null;
  preferWebp?: boolean;
  preferVideo?: boolean;
  /** Playback control aligned with Discord cosmetic rules:
   * - 'idle': calm static resting frame only
   * - 'on-active': loops continuously while `active` is true (e.g. hover in member list/chat/grid), then settles on static frame
   * - 'always-once': plays once on mount / `playTrigger` change, then settles on static frame (used for Profile Effects)
   * - 'loop': loops continuously while mounted (used for open Profile Card frames/decorations)
   */
  playMode?: CosmeticPlayMode;
  active?: boolean;
  playTrigger?: number | string | null;
  durationMs?: number;
  alt?: string;
  className?: string;
  loading?: 'lazy' | 'eager';
  /**
   * Rest the idle image on frame 0 of the animated file instead of `staticSrc`.
   * Keeps the resting state pixel-identical to the first animated frame (same crop,
   * same corner radius) when the separate static export is stale or differently framed.
   * `staticSrc` stays as the pre-capture fallback, so a blocked canvas capture (CORS)
   * degrades to the old behaviour instead of a blank frame.
   */
  preferAnimatedStill?: boolean;
}

const DEFAULT_COSMETIC_DURATION_MS = 3200;

/**
 * Renders Discord-style non-looping cosmetic media:
 * - Shows crisp static resting PNG when idle so avatar/card visibility stays uncluttered
 * - Replays WebP/APNG once from Frame 0 via cached Blob object URLs without extra network fetches
 * - Automatically settles back onto staticSrc after `durationMs` (no endless AI-slop loops)
 */
export const CosmeticMedia: React.FC<CosmeticMediaProps> = ({
  src,
  webpSrc,
  staticSrc,
  videoSrc,
  preferWebp = false,
  preferVideo = false,
  playMode = 'idle',
  active = false,
  playTrigger,
  durationMs = DEFAULT_COSMETIC_DURATION_MS,
  alt: _alt = '',
  className,
  loading = 'lazy',
  preferAnimatedStill = false,
}) => {
  const imgRef = useRef<HTMLImageElement | null>(null);
  const isReducedMotion = useReducedMotionPreference();
  const [capturedFrame, setCapturedFrame] = useState<{ key: string; frame0: string } | null>(null);
  const [playingRunUrl, setPlayingRunUrl] = useState<string | null>(null);
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);

  const animatedImgSrc = preferWebp
    ? webpSrc || src || staticSrc || null
    : src || webpSrc || staticSrc || null;

  const explicitVideo = isVideoMediaUrl(videoSrc) ? videoSrc : isVideoMediaUrl(animatedImgSrc) ? animatedImgSrc : null;
  const shouldPlayOnce = !isReducedMotion && playMode === 'always-once';
  const shouldLoop =
    !isReducedMotion &&
    (playMode === 'loop' || (playMode === 'on-active' && Boolean(active)));
  const shouldPlay = shouldPlayOnce || shouldLoop;

  const shouldRenderVideo = Boolean(
    explicitVideo && shouldPlay && (preferVideo || isVideoMediaUrl(animatedImgSrc)),
  );

  const stillCandidate = staticSrc || null;
  // Frame 0 is captured from the lossless source when one exists (APNG), not from the
  // lossy WebP used for playback, so the resting image keeps the PNG's fidelity.
  const captureSrc =
    animatedImgSrc && !isVideoMediaUrl(animatedImgSrc)
      ? src && !isVideoMediaUrl(src)
        ? src
        : animatedImgSrc
      : null;
  const cachedStill = captureSrc ? frameZeroCache.get(captureSrc) : undefined;
  const capturedStill = capturedFrame?.key === captureSrc ? capturedFrame.frame0 : undefined;

  useEffect(() => {
    if (!captureSrc) return;
    if (!canCaptureFrame(captureSrc)) return;
    if (stillCandidate && !preferAnimatedStill) return;
    if (frameZeroCache.has(captureSrc)) return;

    let cancelled = false;
    const probe = new Image();
    if (!captureSrc.startsWith('data:') && !captureSrc.startsWith('blob:')) {
      probe.crossOrigin = 'anonymous';
    }
    probe.referrerPolicy = 'no-referrer';
    probe.onload = () => {
      if (cancelled || !probe.naturalWidth || !probe.naturalHeight) return;
      try {
        const canvas = document.createElement('canvas');
        canvas.width = probe.naturalWidth;
        canvas.height = probe.naturalHeight;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(probe, 0, 0);
        const frame0 = canvas.toDataURL('image/png');
        frameZeroCache.set(captureSrc, frame0);
        if (!cancelled) setCapturedFrame({ key: captureSrc, frame0 });
      } catch {}
    };
    probe.src = captureSrc;
    return () => {
      cancelled = true;
    };
  }, [stillCandidate, captureSrc, preferAnimatedStill]);

  useEffect(() => {
    if (!shouldPlay || !animatedImgSrc || isVideoMediaUrl(animatedImgSrc)) {
      setPlayingRunUrl(null);
      return;
    }

    let cancelled = false;
    let objectUrl: string | null = null;
    let timerId: number | null = null;

    const startPlayback = (blob: Blob | null) => {
      if (cancelled) return;
      if (blob) {
        objectUrl = URL.createObjectURL(blob);
        setPlayingRunUrl(objectUrl);
      } else {
        // Fallback for data:/cross-origin assets without CORS fetch access
        setPlayingRunUrl(animatedImgSrc);
      }
      if (shouldPlayOnce) {
        timerId = window.setTimeout(() => {
          if (!cancelled) {
            setPlayingRunUrl(null);
            if (objectUrl) {
              URL.revokeObjectURL(objectUrl);
              objectUrl = null;
            }
          }
        }, durationMs);
      }
    };

    if (animatedImgSrc.startsWith('data:') || animatedImgSrc.startsWith('blob:')) {
      startPlayback(null);
    } else {
      const cached = cosmeticBlobCache.get(animatedImgSrc);
      if (cached) {
        startPlayback(cached);
      } else {
        fetchCosmeticBlob(animatedImgSrc).then((blob) => startPlayback(blob));
      }
    }

    return () => {
      cancelled = true;
      if (timerId !== null) window.clearTimeout(timerId);
      setPlayingRunUrl(null);
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [shouldPlay, shouldPlayOnce, animatedImgSrc, playTrigger, durationMs]);

  const animatedFrameZero = cachedStill || capturedStill;
  const restingSrc = preferAnimatedStill
    ? animatedFrameZero || stillCandidate || (!isVideoMediaUrl(animatedImgSrc) ? animatedImgSrc : null)
    : stillCandidate || animatedFrameZero || (!isVideoMediaUrl(animatedImgSrc) ? animatedImgSrc : null);

  const finalImgSrc = shouldPlay && playingRunUrl ? playingRunUrl : restingSrc;

  useLayoutEffect(() => {
    const el = imgRef.current;
    if (finalImgSrc && el && el.complete && el.naturalWidth > 0) {
      setLoadedSrc(finalImgSrc);
    }
  }, [finalImgSrc]);

  if (shouldRenderVideo && explicitVideo) {
    const posterImg = stillCandidate || (!isVideoMediaUrl(animatedImgSrc) ? animatedImgSrc : null) || undefined;
    return (
      <video
        src={explicitVideo}
        poster={posterImg}
        autoPlay
        loop={shouldLoop}
        muted
        playsInline
        preload="metadata"
        className={cn('max-w-none max-h-none', className)}
      />
    );
  }

  if (!finalImgSrc) return null;

  const isImgReady = loadedSrc === finalImgSrc;

  return (
    <img
      ref={imgRef}
      src={finalImgSrc}
      alt=""
      aria-hidden="true"
      loading={loading}
      onLoad={() => setLoadedSrc(finalImgSrc)}
      onError={() => {
        if (loadedSrc === finalImgSrc) setLoadedSrc(null);
      }}
      className={cn('max-w-none max-h-none transition-opacity duration-150', !isImgReady && 'opacity-0', className)}
    />
  );
};
