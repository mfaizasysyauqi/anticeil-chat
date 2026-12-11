import { useEffect, useState } from 'react';

export const frameZeroCache = new Map<string, string>();
export const cosmeticBlobCache = new Map<string, Blob>();
const cosmeticBlobInflight = new Map<string, Promise<Blob | null>>();

export function fetchCosmeticBlob(url: string): Promise<Blob | null> {
  const hit = cosmeticBlobCache.get(url);
  if (hit) return Promise.resolve(hit);
  const inflight = cosmeticBlobInflight.get(url);
  if (inflight) return inflight;
  const p = fetch(url)
    .then((res) => (res.ok ? res.blob() : null))
    .then((blob) => {
      if (blob) cosmeticBlobCache.set(url, blob);
      return blob;
    })
    .catch(() => null)
    .finally(() => {
      cosmeticBlobInflight.delete(url);
    });
  cosmeticBlobInflight.set(url, p);
  return p;
}

export function prefersReducedMotion(): boolean {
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

export function isTouchPrimaryDevice(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(hover: none)').matches;
}
