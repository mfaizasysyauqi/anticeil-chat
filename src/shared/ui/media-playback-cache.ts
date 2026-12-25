import { useEffect, useState } from 'react';

class BoundedMap<K, V> extends Map<K, V> {
  private readonly maxEntries: number;

  constructor(maxEntries: number) {
    super();
    this.maxEntries = maxEntries;
  }

  set(key: K, value: V): this {
    if (this.has(key)) this.delete(key);
    super.set(key, value);
    while (this.size > this.maxEntries) {
      const oldest = this.keys().next();
      if (oldest.done) break;
      this.delete(oldest.value);
    }
    return this;
  }
}

export const frameZeroCache = new BoundedMap<string, string>(20);
export const cosmeticBlobCache = new BoundedMap<string, Blob>(40);
const cosmeticBlobInflight = new Map<string, Promise<Blob | null>>();

function isFetchableCosmeticUrl(url: string): boolean {
  if (url.startsWith('data:') || url.startsWith('blob:')) return true;
  if (typeof window === 'undefined') return false;
  try {
    return new URL(url, window.location.href).origin === window.location.origin;
  } catch {
    return false;
  }
}

export function fetchCosmeticBlob(url: string): Promise<Blob | null> {
  if (!isFetchableCosmeticUrl(url)) return Promise.resolve(null);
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
