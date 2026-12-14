import type { Colony } from '@/core/types';

export function formatUnreadBadge(count: number | string | undefined): string | null {
  if (count === undefined || count === null || count === 0 || count === '0' || count === '') return null;
  const num = typeof count === 'string' ? Number(count) : count;
  if (!isNaN(num)) {
    if (num >= 9000) return '9K+';
    if (num >= 1000) return `${Math.floor(num / 1000)}K+`;
    return String(num);
  }
  return String(count);
}

export function hasHydratedUnreadCounts(counts?: Record<string, number | string>): boolean {
  return Boolean(counts && Object.prototype.hasOwnProperty.call(counts, 'anticeil'));
}

export function resolveUnreadCount(
  counts: Record<string, number | string> | undefined,
  key: string,
  fallback?: number | string,
): number | string | undefined {
  if (hasHydratedUnreadCounts(counts)) return counts?.[key] ?? 0;
  return fallback;
}

export function resolveDmUnreadCount(
  counts: Record<string, number | string> | undefined,
  keys: Array<string | undefined | null>,
  fallback?: number | string,
): number | string | undefined {
  if (!counts) return fallback;
  let maxCount = 0;
  for (const key of keys) {
    if (!key) continue;
    const raw = counts[key];
    if (raw === undefined || raw === null || raw === '') continue;
    const parsed = typeof raw === 'string' ? parseInt(raw, 10) : raw;
    if (!isNaN(parsed) && parsed > maxCount) {
      maxCount = parsed;
    }
  }
  if (maxCount > 0) return maxCount;
  if (hasHydratedUnreadCounts(counts)) return 0;
  return fallback;
}

export function sumServerUnread(
  counts: Record<string, number | string> | undefined,
  servers: Colony[],
): string | null {
  if (!counts) return null;
  let total = 0;
  for (const srv of servers) {
    const v = resolveUnreadCount(counts, srv.id, srv.unreadCount);
    if (!v) continue;
    const n = typeof v === 'string' ? parseInt(v, 10) || 0 : v;
    total += n;
  }
  return formatUnreadBadge(total);
}
