import React, { useEffect, useRef, useState } from 'react';
import { isAnimatedGifUrl, isVideoMediaUrl } from '@/lib/upload';
import { cn } from '@/lib/utils';

const frameZeroCache = new Map<string, string>();

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function readReducedMotionEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  let userEnabled = false;
  let syncComputer = true;
  try {
    const raw = localStorage.getItem('anticeil_user_settings');
    if (raw) {
      const parsed = JSON.parse(raw);
      const acc = parsed?.accessibility;
      if (acc) {
        userEnabled = Boolean(acc.enableReducedMotion);
        if (acc.syncReducedMotionComputer !== undefined) {
          syncComputer = Boolean(acc.syncReducedMotionComputer);
        }
      }
    }
  } catch {}
  return userEnabled || (syncComputer && prefersReducedMotion());
}

export function useReducedMotionPreference(): boolean {
  const [reduced, setReduced] = useState<boolean>(() => readReducedMotionEnabled());

  useEffect(() => {
    const refresh = () => setReduced(readReducedMotionEnabled());
    window.addEventListener('anticeil_user_settings_updated', refresh);
    const mq =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;
    mq?.addEventListener?.('change', refresh);
    return () => {
      window.removeEventListener('anticeil_user_settings_updated', refresh);
      mq?.removeEventListener?.('change', refresh);
    };
  }, []);

  return reduced;
}

function isTouchPrimaryDevice(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(hover: none)').matches;
}

export interface SmartGifImageProps {
  src: string;
  alt?: string;
  /** When true (e.g. Explore grids), pauses GIFs on frame 0 until hovered (desktop) or scrolled into center view (mobile). */
  interactive?: boolean;
  /** External active signal (such as parent card hover/focus). */
  active?: boolean;
  /** Force static frame even if URL is a GIF (e.g. when boost level is below threshold). */
  disabledAnimation?: boolean;
  showGifBadge?: boolean;
  badgeClassName?: string;
  className?: string;
}

/**
 * Renders banners/backgrounds cleanly without decoding dozens of simultaneous GIFs in grids.
 * Desktop plays on hover/focus; touch devices auto-play the centered viewport card via IntersectionObserver.
 */
export const SmartGifImage: React.FC<SmartGifImageProps> = ({
  src,
  alt = '',
  interactive = false,
  active = false,
  disabledAnimation = false,
  showGifBadge = true,
  badgeClassName,
  className,
}) => {
  const isGif = isAnimatedGifUrl(src);
  const [capturedEntry, setCapturedEntry] = useState<{ src: string; frame0: string } | null>(null);
  const [inCenterView, setInCenterView] = useState(false);
  const imgRef = useRef<HTMLImageElement | null>(null);

  const stillSrc =
    frameZeroCache.get(src) ??
    (capturedEntry?.src === src ? capturedEntry.frame0 : null);

  useEffect(() => {
    if (!isGif || frameZeroCache.has(src)) return;
    if (!interactive && !disabledAnimation && !prefersReducedMotion()) return;

    let cancelled = false;
    const probe = new Image();
    if (!src.startsWith('data:') && !src.startsWith('blob:')) {
      probe.crossOrigin = 'anonymous';
    }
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
        frameZeroCache.set(src, frame0);
        if (!cancelled) setCapturedEntry({ src, frame0 });
      } catch {
        // Cross-origin image without CORS headers: keep graceful fallback
      }
    };
    probe.src = src;
    return () => {
      cancelled = true;
    };
  }, [src, isGif, interactive, disabledAnimation]);

  useEffect(() => {
    if (!isGif || !interactive || disabledAnimation || prefersReducedMotion()) return;
    if (!isTouchPrimaryDevice() || typeof IntersectionObserver === 'undefined') return;
    const el = imgRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) setInCenterView(entry.isIntersecting);
      },
      { threshold: 0.65, rootMargin: '-18% 0px -18% 0px' },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [isGif, interactive, disabledAnimation]);

  const reduced = prefersReducedMotion();
  const shouldPlay =
    isGif &&
    !disabledAnimation &&
    !reduced &&
    (!interactive || active || inCenterView);

  const displayedSrc = isGif && !shouldPlay && stillSrc ? stillSrc : src;

  return (
    <>
      <img
        ref={imgRef}
        src={displayedSrc}
        alt={alt}
        loading="lazy"
        className={cn(className)}
      />
      {isGif && !shouldPlay && showGifBadge && (
        <span
          className={cn(
            'pointer-events-none select-none z-20 inline-flex items-center px-1.5 py-0.5 rounded bg-scrim text-[9px] font-bold tracking-wider text-scrim-foreground/90 border border-scrim-border backdrop-blur-xs',
            badgeClassName,
          )}
        >
          GIF
        </span>
      )}
    </>
  );
};

export interface CosmeticMediaProps {
  src?: string | null;
  webpSrc?: string | null;
  staticSrc?: string | null;
  videoSrc?: string | null;
  preferWebp?: boolean;
  preferVideo?: boolean;
  alt?: string;
  className?: string;
  loading?: 'lazy' | 'eager';
}

/**
 * Renders Discord-standard cosmetic media assets:
 * - APNG (.png/.apng) for full 32-bit alpha primary animation
 * - WebP (.webp) for 60fps low-memory grids/member lists/chat rows
 * - Static PNG (staticFrameSrc) or captured Frame 0 when Reduced Motion is active
 * - WebM/MP4 lightweight looping preview video for Shop promo / detail stages
 */
export const CosmeticMedia: React.FC<CosmeticMediaProps> = ({
  src,
  webpSrc,
  staticSrc,
  videoSrc,
  preferWebp = false,
  preferVideo = false,
  alt = '',
  className,
  loading = 'lazy',
}) => {
  const isReducedMotion = useReducedMotionPreference();
  const [capturedFrame, setCapturedFrame] = useState<{ key: string; frame0: string } | null>(null);

  const animatedImgSrc = preferWebp
    ? webpSrc || src || staticSrc || null
    : src || webpSrc || staticSrc || null;

  const explicitVideo = isVideoMediaUrl(videoSrc) ? videoSrc : isVideoMediaUrl(animatedImgSrc) ? animatedImgSrc : null;
  const shouldRenderVideo = Boolean(explicitVideo && !isReducedMotion && (preferVideo || isVideoMediaUrl(animatedImgSrc)));

  const stillCandidate = staticSrc || null;
  const cachedStill = animatedImgSrc ? frameZeroCache.get(animatedImgSrc) : undefined;
  const capturedStill = capturedFrame?.key === animatedImgSrc ? capturedFrame.frame0 : undefined;

  useEffect(() => {
    if (!isReducedMotion || stillCandidate || !animatedImgSrc || isVideoMediaUrl(animatedImgSrc)) return;
    if (frameZeroCache.has(animatedImgSrc)) return;

    let cancelled = false;
    const probe = new Image();
    if (!animatedImgSrc.startsWith('data:') && !animatedImgSrc.startsWith('blob:')) {
      probe.crossOrigin = 'anonymous';
    }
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
        frameZeroCache.set(animatedImgSrc, frame0);
        if (!cancelled) setCapturedFrame({ key: animatedImgSrc, frame0 });
      } catch {}
    };
    probe.src = animatedImgSrc;
    return () => {
      cancelled = true;
    };
  }, [isReducedMotion, stillCandidate, animatedImgSrc]);

  if (shouldRenderVideo && explicitVideo) {
    const posterImg = stillCandidate || (!isVideoMediaUrl(animatedImgSrc) ? animatedImgSrc : null) || undefined;
    return (
      <video
        src={explicitVideo}
        poster={posterImg}
        autoPlay
        muted
        loop
        playsInline
        preload="metadata"
        className={className}
      />
    );
  }

  const finalImgSrc = isReducedMotion
    ? stillCandidate || cachedStill || capturedStill || (!isVideoMediaUrl(animatedImgSrc) ? animatedImgSrc : null)
    : !isVideoMediaUrl(animatedImgSrc)
      ? animatedImgSrc
      : stillCandidate;

  if (!finalImgSrc) return null;

  return <img src={finalImgSrc} alt={alt} loading={loading} className={className} />;
};
