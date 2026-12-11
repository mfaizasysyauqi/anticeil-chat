export const VALID_ID = (v: unknown): string => String(v || '').trim();

export const isAnonId = (v: string): boolean => !v || v === 'default-user' || v === 'all' || v === 'anon-user';

export function parseJsonSafe<T = any>(raw: any, fallback: T): T {
  if (raw === undefined || raw === null) return fallback;
  if (typeof raw !== 'string') return raw as T;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function isMuteStillActive(isMuted: boolean, mutedUntil: string | null): boolean {
  if (!isMuted) return false;
  if (!mutedUntil) return true;
  const ts = Date.parse(mutedUntil);
  if (Number.isNaN(ts)) return isMuted;
  return ts > Date.now();
}
