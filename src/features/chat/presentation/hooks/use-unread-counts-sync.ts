import { useCallback, useEffect, useRef } from 'react';
import { api } from '@/core/network/api';

import { channelsApi as channelApi } from '@/shared/api/channels/channels-api';
import type { ColonyChannel, ColonyMessage } from '@/core/types';
import { getClosedDmIds } from '@/features/chat/data/chat-defaults';
import {
  clearChannelUnreadCounts,
  incrementUnreadCounts,
  toUnreadCount,
  type UnreadCounts,
} from '@/features/chat/presentation/utils/unread-counts';

export type { UnreadCounts } from '@/features/chat/presentation/utils/unread-counts';

interface UseUnreadCountsSyncOptions {
  socket: any;
  currentUser?: { id?: string } | null;
  activeChannel?: ColonyChannel | null;
  channels: ColonyChannel[];
  unreadCounts?: UnreadCounts;
  setUnreadCounts: React.Dispatch<React.SetStateAction<UnreadCounts>>;
}

export function useUnreadCountsSync({
  socket,
  currentUser,
  activeChannel,
  channels,
  unreadCounts,
  setUnreadCounts,
}: UseUnreadCountsSyncOptions) {
  const currentUserId = String(currentUser?.id || '');
  const cleanedClosedDmIdsRef = useRef<Set<string>>(new Set());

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

  const markChannelRead = useCallback(
    (channelId: string) => {
      channelApi
        .markChannelRead(channelId, currentUserId)
        .then(() => {
          window.dispatchEvent(new CustomEvent('anticeil_notification_updated'));
          return refreshUnreadCounts();
        })
        .catch(() => undefined);
    },
    [currentUserId, refreshUnreadCounts],
  );

  useEffect(() => {
    cleanedClosedDmIdsRef.current = new Set();
  }, [currentUserId]);

  useEffect(() => {
    if (!currentUserId || !unreadCounts) return;
    const staleClosedIds = [...getClosedDmIds()].filter(
      (dmId) =>
        toUnreadCount(unreadCounts[dmId]) > 0 && !cleanedClosedDmIdsRef.current.has(dmId),
    );
    staleClosedIds.forEach((dmId) => {
      cleanedClosedDmIdsRef.current.add(dmId);
      markChannelRead(dmId);
    });
  }, [currentUserId, markChannelRead, unreadCounts]);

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
    markChannelRead(channelId);
  }, [activeChannel, currentUserId, markChannelRead, setUnreadCounts]);

  useEffect(() => {
    if (!socket) return;

    const handleIncomingMessage = (message: ColonyMessage) => {
      if (!message?.channelId) return;
      if (String(message.senderId) === currentUserId) return;
      if (message.channelId === activeChannel?.id) {
        markChannelRead(message.channelId);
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
  }, [socket, activeChannel?.id, channels, currentUserId, markChannelRead, refreshUnreadCounts, setUnreadCounts]);

  return { refreshUnreadCounts };
}
