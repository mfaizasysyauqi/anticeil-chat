import { appPathname } from '@/shared/utils/app-base';
import { useEffect, useRef } from 'react';
import type { ColonyChannel } from '@/core/types';
import { hasHydratedUnreadCounts } from '@/shared/utils/rail-utils';
import { toUnreadCount } from '@/features/chat/presentation/utils/unread-counts';

type UnreadEntryScope = 'all' | 'home' | 'colony';

interface UnreadEntry {
  scope: UnreadEntryScope;
  colonyId?: string;
}

interface UnreadCandidate {
  channel: ColonyChannel;
  colonyId: string;
  isDm: boolean;
  count: number;
}

interface UseAutoOpenUnreadChatOptions {
  activeChannelId: string;
  channels: ColonyChannel[];
  dmChannels: ColonyChannel[];
  unreadCounts: Record<string, number | string>;
  currentUser?: { id?: string } | null;
  setActiveColonyId: (id: string) => void;
  setActiveChannelId: (id: string) => void;
  setHomeView: (view: any) => void;
}

export function useAutoOpenUnreadChat({
  activeChannelId,
  channels,
  dmChannels,
  unreadCounts,
  currentUser,
  setActiveColonyId,
  setActiveChannelId,
  setHomeView,
}: UseAutoOpenUnreadChatOptions) {
  const entryRef = useRef<UnreadEntry | null>(null);
  const attemptedRef = useRef(false);
  const initializedRef = useRef(false);

  if (!initializedRef.current) {
    initializedRef.current = true;
    entryRef.current = resolveUnreadEntry();
    attemptedRef.current = entryRef.current === null;
  }

  useEffect(() => {
    if (attemptedRef.current || !currentUser?.id || activeChannelId) return;
    if (!hasHydratedUnreadCounts(unreadCounts)) return;
    if (channels.length === 0 && dmChannels.length === 0) return;

    attemptedRef.current = true;
    const entry = entryRef.current;
    if (!entry) return;

    const candidate = findUnreadCandidate({ entry, channels, dmChannels, unreadCounts });
    if (!candidate) return;

    setActiveColonyId(candidate.colonyId);
    setActiveChannelId(candidate.channel.id);
    setHomeView(null);
  }, [
    activeChannelId,
    channels,
    dmChannels,
    unreadCounts,
    currentUser?.id,
    setActiveColonyId,
    setActiveChannelId,
    setHomeView,
  ]);
}

function resolveUnreadEntry(): UnreadEntry | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  if (params.get('channel') || params.has('invite') || params.has('family_code')) return null;

  const pathname = appPathname().toLowerCase();
  if (pathname === '/messages') return { scope: 'all' };

  const parts = appPathname().split('/').filter(Boolean);
  if (parts[0] !== 'channels') return null;
  if (parts[1] === '@me' && !parts[2]) return { scope: 'home' };
  if (parts[1] && parts[1] !== '@me' && !parts[2]) {
    return { scope: 'colony', colonyId: decodeURIComponent(parts[1]) };
  }
  return null;
}

function findUnreadCandidate({
  entry,
  channels,
  dmChannels,
  unreadCounts,
}: {
  entry: UnreadEntry;
  channels: ColonyChannel[];
  dmChannels: ColonyChannel[];
  unreadCounts: Record<string, number | string>;
}): UnreadCandidate | null {
  const pool: Array<Omit<UnreadCandidate, 'count'>> = [];

  if (entry.scope !== 'colony') {
    for (const channel of dmChannels) {
      pool.push({ channel, colonyId: 'anticeil', isDm: true });
    }
  }

  for (const channel of channels) {
    if (isDmChannel(channel)) continue;
    const colonyId = channel.colonyId || 'anticeil';
    if (entry.scope === 'colony' && colonyId !== entry.colonyId) continue;
    pool.push({ channel, colonyId, isDm: false });
  }

  let best: UnreadCandidate | null = null;
  for (const item of pool) {
    if (!isOpenableChannel(item.channel)) continue;
    const count = toUnreadCount(unreadCounts[item.channel.id]);
    if (count <= 0) continue;
    if (!best || count > best.count || (count === best.count && item.isDm && !best.isDm)) {
      best = { ...item, count };
    }
  }
  return best;
}

function isDmChannel(channel: ColonyChannel): boolean {
  return Boolean(
    channel.isDirectMessage ||
      channel.isGroupDm ||
      channel.category === 'DIRECT MESSAGES' ||
      channel.id.startsWith('dm-') ||
      channel.id.startsWith('gdm-'),
  );
}

function isOpenableChannel(channel: ColonyChannel): boolean {
  return channel.type !== 'voice' && channel.type !== 'stage';
}
