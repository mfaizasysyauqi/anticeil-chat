import { useState, useCallback, useEffect } from 'react';
import { toast } from 'sonner';
import { translate as t } from '@/core/i18n/index';

import { messagesApi as messageApi } from '@/features/chat/data/datasources/messages-api';
import { channelsApi as channelApi } from '@/features/channels/data/datasources/channels-api';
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

export function useChannelPinsNotifications({
  activeChannel,
  socket,
}: UseChannelPinsNotificationsOptions) {
  const [isPinnedPopoverOpen, setIsPinnedPopoverOpen] = useState(false);
  const [pinnedMessages, setPinnedMessages] = useState<ColonyMessage[]>([]);

  const [isNotificationDropdownOpen, setIsNotificationDropdownOpen] = useState(false);
  const [channelNotification, setChannelNotification] = useState<ColonyChannelNotification>({
    channelId: '',
    userId: 'me',
    level: 'default',
    isMuted: false,
    mutedUntil: null,
  });

  // 1. Fetch channel pinned messages on channel switch
  useEffect(() => {
    if (!activeChannel?.id) {
      setPinnedMessages([]);
      return;
    }
    let isMounted = true;
    messageApi.getPinnedMessages(activeChannel.id).then((pins) => {
      if (isMounted && Array.isArray(pins)) {
        setPinnedMessages(pins);
      }
    });
    return () => {
      isMounted = false;
    };
  }, [activeChannel?.id]);

  // 2. Realtime socket event listeners for pins
  useEffect(() => {
    if (!socket || !activeChannel?.id) return;

    const handlePinned = (msg: ColonyMessage) => {
      if (msg.channelId === activeChannel.id) {
        setPinnedMessages((prev) => {
          if (msg.isPinned) {
            const exists = prev.some((p) => p.id === msg.id);
            if (exists) {
              return prev.map((p) => (p.id === msg.id ? { ...p, ...msg } : p));
            }
            return [msg, ...prev];
          } else {
            return prev.filter((p) => p.id !== msg.id);
          }
        });
      }
    };

    const handleUnpinned = (msg: ColonyMessage) => {
      if (msg.channelId === activeChannel.id) {
        setPinnedMessages((prev) => prev.filter((p) => p.id !== msg.id));
      }
    };

    socket.on('COMMUNITY_MESSAGE_PINNED', handlePinned);
    socket.on('COMMUNITY_MESSAGE_UNPINNED', handleUnpinned);

    return () => {
      socket.off('COMMUNITY_MESSAGE_PINNED', handlePinned);
      socket.off('COMMUNITY_MESSAGE_UNPINNED', handleUnpinned);
    };
  }, [socket, activeChannel?.id]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onUpdated = (e: Event) => {
      const detail = (e as CustomEvent<ColonyChannelNotification>).detail;
      if (!detail || !activeChannel?.id || detail.channelId !== activeChannel.id) return;
      setChannelNotification((prev) => ({ ...prev, ...detail }));
    };
    window.addEventListener('anticeil_channel_notifications_updated', onUpdated);
    return () => window.removeEventListener('anticeil_channel_notifications_updated', onUpdated);
  }, [activeChannel?.id]);

  const handleUpdateNotification = useCallback(
    async (
      level?: ColonyChannelNotificationLevel,
      muteState?: boolean,
      mutedUntil?: string | null,
    ) => {
      if (!activeChannel) return;
      const nextLevel = level !== undefined ? level : channelNotification.level;
      const nextMuted = muteState !== undefined ? muteState : channelNotification.isMuted;
      const nextUntil = mutedUntil !== undefined ? mutedUntil : channelNotification.mutedUntil;

      setChannelNotification((prev) => ({
        ...prev,
        level: nextLevel,
        isMuted: nextMuted,
        mutedUntil: nextUntil,
      }));

      try {
        await channelApi.updateChannelNotification(activeChannel.id, {
          level: nextLevel,
          isMuted: nextMuted,
          mutedUntil: nextUntil,
        });
        if (muteState !== undefined) {
          toast.success(nextMuted ? t('Saluran dibisukan 🔕') : t('Saluran dibunyikan kembali 🔔'));
        } else {
          toast.success(t('Notifikasi saluran diatur ke: {{level}}', { level: nextLevel }));
        }
      } catch (err) {
        console.error('Failed to update notification settings', err);
        toast.error(t('Gagal memperbarui notifikasi saluran'));
      }
    },
    [activeChannel, channelNotification],
  );

  return {
    isPinnedPopoverOpen,
    setIsPinnedPopoverOpen,
    pinnedMessages,
    setPinnedMessages,
    isNotificationDropdownOpen,
    setIsNotificationDropdownOpen,
    channelNotification,
    setChannelNotification,
    handleUpdateNotification,
  };
}
