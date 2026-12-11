import { useCallback, useEffect } from 'react';
import { api } from '@/core/network/api';
import { colonyApi } from '@/features/chat/data/datasources/chat-api';
import type { ColonyChannel, ColonyMessage } from '@/features/chat/domain/entities/chat-types';
import {
  clearChannelUnreadCounts,
  incrementUnreadCounts,
  type UnreadCounts,
} from '@/features/chat/presentation/utils/unread-counts';

export type { UnreadCounts } from '@/features/chat/presentation/utils/unread-counts';

interface UseUnreadCountsSyncOptions {
  socket: any;
  currentUser?: { id?: string } | null;
  activeChannel?: ColonyChannel | null;
  channels: ColonyChannel[];
  setUnreadCounts: React.Dispatch<React.SetStateAction<UnreadCounts>>;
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
