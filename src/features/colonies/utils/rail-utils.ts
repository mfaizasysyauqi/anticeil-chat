import type { Colony } from '@/chat/chat-types';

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

export function sumServerUnread(
  counts: Record<string, number | string> | undefined,
  servers: Colony[],
): string | null {
  if (!counts) return null;
  let total = 0;
  for (const srv of servers) {
    const v = counts[srv.id];
    if (!v) continue;
    const n = typeof v === 'string' ? parseInt(v, 10) || 0 : v;
    total += n;
  }
  return formatUnreadBadge(total);
}
