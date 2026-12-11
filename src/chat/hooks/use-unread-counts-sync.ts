import { useCallback, useEffect } from 'react';
import { api } from '@/core/network/api';
import { colonyApi } from '@/chat/chat-api';
import type { ColonyChannel, ColonyMessage } from '@/chat/chat-types';

export type UnreadCounts = Record<string, number | string>;

interface UseUnreadCountsSyncOptions {
  socket: any;
  currentUser?: { id?: string } | null;
  activeChannel?: ColonyChannel | null;
  channels: ColonyChannel[];
  setUnreadCounts: React.Dispatch<React.SetStateAction<UnreadCounts>>;
}

interface UnreadTarget {
  channel?: ColonyChannel;
  channelId: string;
  currentUserId: string;
}

function toCount(value?: number | string | null): number {
  if (value === undefined || value === null || value === '') return 0;
  const parsed = typeof value === 'string' ? parseInt(value, 10) : value;
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

function isDmChannel({ channel, channelId }: Pick<UnreadTarget, 'channel' | 'channelId'>): boolean {
  return Boolean(
    channel?.isDirectMessage ||
      channel?.isGroupDm ||
      channel?.category === 'DIRECT MESSAGES' ||
      channelId.startsWith('dm-') ||
      channelId.startsWith('gdm-'),
  );
}

function resolvePeerIds({ channel, channelId, currentUserId }: UnreadTarget): string[] {
  if (channel?.dmUserId) return [channel.dmUserId];
  if (Array.isArray(channel?.dmUserIds) && channel.dmUserIds.length > 0) {
    return channel.dmUserIds.filter((id) => id && id !== currentUserId);
  }
  if (!channelId.startsWith('dm-')) return [];
  return channelId
    .slice(3)
    .split('-')
    .filter((part) => part && part !== currentUserId && part !== 'chat');
}

function resolveAggregateKeys(target: UnreadTarget): string[] {
  const keys = new Set<string>([target.channelId]);
  if (target.channel?.hubId) keys.add(target.channel.hubId);
  if (target.channel?.colonyId && target.channel.colonyId !== 'anticeil') {
    keys.add(target.channel.colonyId);
  }
  for (const peerId of resolvePeerIds(target)) {
    keys.add(peerId);
    keys.add(`dm-${peerId}`);
  }
  return [...keys];
}

function incrementUnreadCounts(counts: UnreadCounts, target: UnreadTarget): UnreadCounts {
  const next = { ...counts };
  for (const key of resolveAggregateKeys(target)) {
    next[key] = toCount(next[key]) + 1;
  }
  if (isDmChannel(target)) {
    next.anticeil = toCount(next.anticeil) + 1;
  }
  return next;
}

function clearChannelUnreadCounts(counts: UnreadCounts, target: UnreadTarget): UnreadCounts {
  const next = { ...counts };
  const channelUnread = toCount(next[target.channelId]);
  for (const key of resolveAggregateKeys(target)) {
    next[key] = key === target.channelId ? 0 : Math.max(0, toCount(next[key]) - channelUnread);
  }
  if (isDmChannel(target)) {
    next.anticeil = Math.max(0, toCount(next.anticeil) - channelUnread);
  }
  return next;
}

export function useUnreadCountsSync({
  socket,
  currentUser,
  activeChannel,
  channels,
  setUnreadCounts,
}: UseUnreadCountsSyncOptions) {
  const currentUserId = String(currentUser?.id || '');

  const refreshUnreadCounts = useCallback(async () => {
    if (!currentUserId) return;
    try {
      const res = await api.get<{ unreadCounts?: UnreadCounts }>(
        `/v1/colony/unread-counts?userId=${encodeURIComponent(currentUserId)}`,
      );
      if (res?.unreadCounts) {
        setUnreadCounts(res.unreadCounts);
      }
    } catch {}
  }, [currentUserId, setUnreadCounts]);

  useEffect(() => {
    refreshUnreadCounts();
  }, [refreshUnreadCounts]);

  useEffect(() => {
    const handleDirty = () => refreshUnreadCounts();
    window.addEventListener('anticeil_unread_counts_dirty', handleDirty);
    return () => window.removeEventListener('anticeil_unread_counts_dirty', handleDirty);
  }, [refreshUnreadCounts]);

  useEffect(() => {
    const channelId = activeChannel?.id;
    if (!channelId || !currentUserId) return;
    setUnreadCounts((prev) =>
      clearChannelUnreadCounts(prev, { channel: activeChannel || undefined, channelId, currentUserId }),
    );
    colonyApi
      .markChannelRead(channelId, currentUserId)
      .then(() => refreshUnreadCounts())
      .catch(() => undefined);
  }, [activeChannel, currentUserId, refreshUnreadCounts, setUnreadCounts]);

  useEffect(() => {
    if (!socket) return;

    const handleIncomingMessage = (message: ColonyMessage) => {
      if (!message?.channelId) return;
      if (String(message.senderId) === currentUserId) return;
      if (message.channelId === activeChannel?.id) {
        colonyApi.markChannelRead(message.channelId, currentUserId).catch(() => undefined);
        return;
      }
      const channel = channels.find((item) => item.id === message.channelId);
      setUnreadCounts((prev) =>
        incrementUnreadCounts(prev, {
          channel,
          channelId: message.channelId,
          currentUserId,
        }),
      );
    };

    const handleChannelRead = (payload?: { userId?: string }) => {
      if (String(payload?.userId || '') !== currentUserId) return;
      refreshUnreadCounts();
    };

    socket.on('COMMUNITY_CHAT_MESSAGE', handleIncomingMessage);
    socket.on('COMMUNITY_CHANNEL_READ', handleChannelRead);
    return () => {
      socket.off('COMMUNITY_CHAT_MESSAGE', handleIncomingMessage);
      socket.off('COMMUNITY_CHANNEL_READ', handleChannelRead);
    };
  }, [socket, activeChannel?.id, channels, currentUserId, refreshUnreadCounts, setUnreadCounts]);

  return { refreshUnreadCounts };
}
