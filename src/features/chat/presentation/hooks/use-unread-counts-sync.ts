import { useCallback, useEffect, useRef } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { api } from '@/core/network/api';

import { channelsApi as channelApi } from '@/shared/api/channels/channels-api';
import { hasHydratedUnreadCounts } from '@/shared/utils/rail-utils';
import type { ColonyChannel, ColonyMessage } from '@/core/types';
import { getClosedDmIds } from '@/features/chat/data/chat-defaults';
import { clearChatPrefsUnread } from '@/shared/hooks/chat-prefs-api';
import {
  clearChannelUnreadCounts,
  incrementUnreadCounts,
  resolveChannelUnread,
  resolveUnreadPeerIds,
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
  const openedChannelUnreadRef = useRef<{ channelId: string | null; count: number }>({
    channelId: null,
    count: 0,
  });

  const activeChannelId = activeChannel?.id ?? null;
  if (activeChannelId !== openedChannelUnreadRef.current.channelId) {
    openedChannelUnreadRef.current = {
      channelId: activeChannelId,
      count: activeChannelId
        ? resolveChannelUnread(unreadCounts ?? {}, {
            channel: activeChannel || undefined,
            channelId: activeChannelId,
            currentUserId,
          })
        : 0,
    };
  }
  const activeUnreadCount = openedChannelUnreadRef.current.count;

  const unreadQuery = useQuery({
    queryKey: ['unread-counts', currentUserId],
    queryFn: async (): Promise<UnreadCounts | null> => {
      const res = await api.get<{ unreadCounts?: UnreadCounts }>(
        `/v1/colony/unread-counts?userId=${encodeURIComponent(currentUserId)}`,
      );
      return res?.unreadCounts ?? null;
    },
    enabled: currentUserId !== '',
  });

  const { refetch: refetchUnread } = unreadQuery;

  useEffect(() => {
    if (unreadQuery.data) {
      setUnreadCounts(unreadQuery.data);
    }
  }, [unreadQuery.data, setUnreadCounts]);

  const refreshUnreadCounts = useCallback(async () => {
    if (!currentUserId) return;
    await refetchUnread();
  }, [currentUserId, refetchUnread]);

  const markReadMutation = useMutation({
    mutationFn: (channelId: string) => channelApi.markChannelRead(channelId, currentUserId),
  });
  const { mutateAsync: markChannelReadRequest } = markReadMutation;
  const lastMarkedReadChannelRef = useRef<string | null>(null);

  const markChannelRead = useCallback(
    (channelId: string) => {
      markChannelReadRequest(channelId)
        .then(() => {
          window.dispatchEvent(new CustomEvent('anticeil_notification_updated'));
          return refreshUnreadCounts();
        })
        .catch(() => undefined);
    },
    [markChannelReadRequest, refreshUnreadCounts],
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
    const handleDirty = () => {
      void refreshUnreadCounts();
    };
    window.addEventListener('anticeil_unread_counts_dirty', handleDirty);
    return () => window.removeEventListener('anticeil_unread_counts_dirty', handleDirty);
  }, [refreshUnreadCounts]);

  useEffect(() => {
    const channelId = activeChannel?.id;
    if (!channelId || !currentUserId) {
      lastMarkedReadChannelRef.current = null;
      return;
    }
    if (lastMarkedReadChannelRef.current === channelId) return;
    if (!unreadQuery.isFetched) return;
    lastMarkedReadChannelRef.current = channelId;
    const target = { channel: activeChannel || undefined, channelId, currentUserId };
    const counts =
      unreadQuery.data && !hasHydratedUnreadCounts(unreadCounts)
        ? unreadQuery.data
        : unreadCounts ?? {};
    const channelUnread = resolveChannelUnread(counts, target);
    openedChannelUnreadRef.current = { channelId, count: channelUnread };
    if (channelUnread > 0) {
      setUnreadCounts((prev) => clearChannelUnreadCounts(prev, target));
    }
    const prefIds = new Set<string>([channelId]);
    if (!activeChannel?.isGroupDm && !channelId.startsWith('gdm-')) {
      resolveUnreadPeerIds(target).forEach((peerId) => prefIds.add(peerId));
    }
    prefIds.forEach((id) => clearChatPrefsUnread(currentUserId, id));
    markChannelRead(channelId);
  }, [activeChannel, currentUserId, markChannelRead, setUnreadCounts, unreadQuery.isFetched]);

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
      void refreshUnreadCounts();
    };

    socket.on('COMMUNITY_CHAT_MESSAGE', handleIncomingMessage);
    socket.on('COMMUNITY_CHANNEL_READ', handleChannelRead);
    return () => {
      socket.off('COMMUNITY_CHAT_MESSAGE', handleIncomingMessage);
      socket.off('COMMUNITY_CHANNEL_READ', handleChannelRead);
    };
  }, [
    socket,
    activeChannel?.id,
    channels,
    currentUserId,
    markChannelRead,
    refreshUnreadCounts,
    setUnreadCounts,
  ]);

  return { refreshUnreadCounts, activeUnreadCount };
}
