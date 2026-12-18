export type UnreadCounts = Record<string, number | string>;

export interface UnreadChannelLike {
  id?: string;
  hubId?: string;
  colonyId?: string;
  isDirectMessage?: boolean;
  isGroupDm?: boolean;
  category?: string;
  dmUserId?: string;
  dmUserIds?: string[];
}

export interface UnreadTarget {
  channel?: UnreadChannelLike;
  channelId: string;
  currentUserId: string;
}

export function toUnreadCount(value?: number | string | null): number {
  if (value === undefined || value === null || value === '') return 0;
  const parsed = typeof value === 'string' ? parseInt(value, 10) : value;
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

export function isDmUnreadTarget({ channel, channelId }: Pick<UnreadTarget, 'channel' | 'channelId'>): boolean {
  return Boolean(
    channel?.isDirectMessage ||
      channel?.isGroupDm ||
      channel?.category === 'DIRECT MESSAGES' ||
      channelId.startsWith('dm-') ||
      channelId.startsWith('gdm-'),
  );
}

export function resolveUnreadPeerIds({ channel, channelId, currentUserId }: UnreadTarget): string[] {
  if (channel?.dmUserId) return channel.dmUserId === currentUserId ? [] : [channel.dmUserId];
  if (Array.isArray(channel?.dmUserIds) && channel.dmUserIds.length > 0) {
    return channel.dmUserIds.filter((id) => id && id !== currentUserId);
  }
  if (!channelId.startsWith('dm-')) return [];
  return channelId
    .slice(3)
    .split('-')
    .filter((part) => part && part !== currentUserId && part !== 'chat');
}

function isGroupDmTarget({ channel, channelId }: Pick<UnreadTarget, 'channel' | 'channelId'>): boolean {
  return Boolean(channel?.isGroupDm || channelId.startsWith('gdm-'));
}

function resolveDmPeerKeys(target: UnreadTarget): string[] {
  if (isGroupDmTarget(target)) return [];
  return resolveUnreadPeerIds(target).flatMap((peerId) => [peerId, `dm-${peerId}`]);
}

export function resolveUnreadAggregateKeys(target: UnreadTarget): string[] {
  const keys = new Set<string>([target.channelId]);
  if (target.channel?.hubId && target.channel.hubId !== 'anticeil') {
    keys.add(target.channel.hubId);
  }
  if (target.channel?.colonyId && target.channel.colonyId !== 'anticeil') {
    keys.add(target.channel.colonyId);
  }
  for (const key of resolveDmPeerKeys(target)) {
    keys.add(key);
  }
  return [...keys];
}

export function resolveChannelUnread(counts: UnreadCounts, target: UnreadTarget): number {
  const peerUnread = resolveDmPeerKeys(target).reduce(
    (max, key) => Math.max(max, toUnreadCount(counts[key])),
    0,
  );
  return Math.max(toUnreadCount(counts[target.channelId]), peerUnread);
}

export function incrementUnreadCounts(counts: UnreadCounts, target: UnreadTarget): UnreadCounts {
  const next = { ...counts };
  for (const key of resolveUnreadAggregateKeys(target)) {
    next[key] = toUnreadCount(next[key]) + 1;
  }
  if (isDmUnreadTarget(target)) {
    next.anticeil = toUnreadCount(next.anticeil) + 1;
  }
  return next;
}

export function clearChannelUnreadCounts(counts: UnreadCounts, target: UnreadTarget): UnreadCounts {
  const next = { ...counts };
  const channelUnread = toUnreadCount(next[target.channelId]);
  const peerKeys = new Set(resolveDmPeerKeys(target));
  const peerUnread = [...peerKeys].reduce(
    (max, key) => Math.max(max, toUnreadCount(next[key])),
    channelUnread,
  );

  for (const key of resolveUnreadAggregateKeys(target)) {
    if (key === target.channelId) {
      next[key] = 0;
    } else if (peerKeys.has(key)) {
      next[key] = Math.max(0, toUnreadCount(next[key]) - peerUnread);
    } else {
      next[key] = Math.max(0, toUnreadCount(next[key]) - channelUnread);
    }
  }
  if (isDmUnreadTarget(target)) {
    next.anticeil = Math.max(0, toUnreadCount(next.anticeil) - peerUnread);
  }
  return next;
}
