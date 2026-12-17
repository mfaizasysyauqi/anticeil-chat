import { useCallback, useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { translate as t } from '@/core/i18n/index';

import { messagesApi as messageApi } from '@/shared/api/chat/messages-api';
import { channelsApi as channelApi } from '@/shared/api/channels/channels-api';
import type {
  ColonyChannel,
  ColonyMessage,
  ColonyChannelNotification,
  ColonyChannelNotificationLevel,
} from '@/core/types';

interface UseChannelPinsNotificationsOptions {
  activeChannel: ColonyChannel | null;
  socket?: any;
}

const DEFAULT_NOTIFICATION: ColonyChannelNotification = {
  channelId: '',
  userId: 'me',
  level: 'default',
  isMuted: false,
  mutedUntil: null,
};

export function useChannelPinsNotifications({
  activeChannel,
  socket,
}: UseChannelPinsNotificationsOptions) {
  const queryClient = useQueryClient();
  const channelId = activeChannel?.id ?? '';

  const [isPinnedPopoverOpen, setIsPinnedPopoverOpen] = useState(false);
  const [isNotificationDropdownOpen, setIsNotificationDropdownOpen] = useState(false);
  const [channelNotification, setChannelNotification] =
    useState<ColonyChannelNotification>(DEFAULT_NOTIFICATION);

  const pinsQuery = useQuery({
    queryKey: ['channel-pins', channelId],
    queryFn: async () => {
      const pins = await messageApi.getPinnedMessages(channelId);
      return Array.isArray(pins) ? pins : [];
    },
    enabled: channelId !== '',
  });

  const setPinnedMessages = (
    updater: ColonyMessage[] | ((prev: ColonyMessage[]) => ColonyMessage[]),
  ): void => {
    queryClient.setQueryData<ColonyMessage[]>(['channel-pins', channelId], (prev) => {
      const current = prev ?? [];
      return typeof updater === 'function' ? updater(current) : updater;
    });
  };

  useEffect(() => {
    if (!socket || !channelId) return;

    const handlePinned = (msg: ColonyMessage) => {
      if (msg.channelId !== channelId) return;

      queryClient.setQueryData<ColonyMessage[]>(['channel-pins', channelId], (prev) => {
        const current = prev ?? [];
        if (msg.isPinned) {
          const exists = current.some((p) => p.id === msg.id);
          if (exists) {
            return current.map((p) => (p.id === msg.id ? { ...p, ...msg } : p));
          }
          return [msg, ...current];
        }
        return current.filter((p) => p.id !== msg.id);
      });
    };

    const handleUnpinned = (msg: ColonyMessage) => {
      if (msg.channelId !== channelId) return;

      queryClient.setQueryData<ColonyMessage[]>(['channel-pins', channelId], (prev) =>
        (prev ?? []).filter((p) => p.id !== msg.id),
      );
    };

    socket.on('COMMUNITY_MESSAGE_PINNED', handlePinned);
    socket.on('COMMUNITY_MESSAGE_UNPINNED', handleUnpinned);

    return () => {
      socket.off('COMMUNITY_MESSAGE_PINNED', handlePinned);
      socket.off('COMMUNITY_MESSAGE_UNPINNED', handleUnpinned);
    };
  }, [socket, channelId, queryClient]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onUpdated = (e: Event) => {
      const detail = (e as CustomEvent<ColonyChannelNotification>).detail;
      if (!detail || !channelId || detail.channelId !== channelId) return;
      setChannelNotification((prev) => ({ ...prev, ...detail }));
    };
    window.addEventListener('anticeil_channel_notifications_updated', onUpdated);
    return () => window.removeEventListener('anticeil_channel_notifications_updated', onUpdated);
  }, [channelId]);

  const updateNotificationMutation = useMutation({
    mutationFn: (payload: {
      channelId: string;
      level: ColonyChannelNotificationLevel;
      isMuted: boolean;
      mutedUntil: string | null;
    }) =>
      channelApi.updateChannelNotification(payload.channelId, {
        level: payload.level,
        isMuted: payload.isMuted,
        mutedUntil: payload.mutedUntil,
      }),
  });

  const handleUpdateNotification = useCallback(
    async (
      level?: ColonyChannelNotificationLevel,
      muteState?: boolean,
      mutedUntil?: string | null,
    ) => {
      if (!activeChannel) return;

      const previous = channelNotification;
      const nextLevel = level !== undefined ? level : previous.level;
      const nextMuted = muteState !== undefined ? muteState : previous.isMuted;
      const nextUntil = mutedUntil !== undefined ? mutedUntil : previous.mutedUntil ?? null;

      setChannelNotification((prev) => ({
        ...prev,
        level: nextLevel,
        isMuted: nextMuted,
        mutedUntil: nextUntil,
      }));

      try {
        await updateNotificationMutation.mutateAsync({
          channelId: activeChannel.id,
          level: nextLevel,
          isMuted: nextMuted,
          mutedUntil: nextUntil,
        });

        if (muteState !== undefined) {
          toast.success(nextMuted ? t('Saluran dibisukan') : t('Saluran dibunyikan kembali'));
        } else {
          toast.success(t('Notifikasi saluran diatur ke: {{level}}', { level: nextLevel }));
        }
      } catch (err) {
        console.error('Failed to update notification settings', err);
        setChannelNotification(previous);
        toast.error(t('Gagal memperbarui notifikasi saluran'));
      }
    },
    [activeChannel, channelNotification, updateNotificationMutation],
  );

  return {
    isPinnedPopoverOpen,
    setIsPinnedPopoverOpen,
    pinnedMessages: pinsQuery.data ?? [],
    setPinnedMessages,
    isNotificationDropdownOpen,
    setIsNotificationDropdownOpen,
    channelNotification,
    setChannelNotification,
    handleUpdateNotification,
  };
}
