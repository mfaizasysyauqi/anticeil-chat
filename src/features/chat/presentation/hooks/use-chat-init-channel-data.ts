import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';

import { channelsApi as channelApi } from '@/shared/api/channels/channels-api';
import { messagesApi as messageApi } from '@/shared/api/chat/messages-api';
import { threadsApi as threadApi } from '@/shared/api/threads/threads-repository';;
import { translate as t } from '@/core/i18n/index';
import { autoDownloadChannelMedia } from '@/shared/media/media-vault';
import { getDmChannelId, saveStoredDmChannels } from '@/features/chat/data/chat-defaults';
import {
  mirrorChannelMessages,
  readCachedChannelMessages,
} from '@/shared/storage/offline-message-store';
import type { ColonyChannel, ColonyMessage } from '@/core/types';
import type { UseChatInitLoaderProps } from '@/features/chat/presentation/hooks/chat-init-loader-types';

export function useChatInitChannelData({
  currentUser,
  activeChannelId,
  members,
  setChannels,
  setActiveChannelId,
  setMessagesMap,
  setPinnedMessages,
  setChannelNotification,
  setChannelThreads,
  setThreadsMap,
}: UseChatInitLoaderProps) {
  const channelQuery = useQuery({
    queryKey: ['channel-init-data', activeChannelId ?? ''],
    queryFn: async () => {
      const [msgs, pins, notif, ths] = await Promise.all([
        messageApi.getMessages(activeChannelId as string),
        messageApi.getPinnedMessages(activeChannelId as string),
        channelApi.getChannelNotification(activeChannelId as string),
        threadApi.getThreads(activeChannelId as string),
      ]);
      return { msgs, pins, notif, ths };
    },
    enabled: Boolean(activeChannelId),
  });

  // 2. Load Messages, Pins, Notifications & Threads when Active Channel Changes
  useEffect(() => {
    const data = channelQuery.data;
    if (!data || !activeChannelId) return;

    if (data.msgs) {
      void mirrorChannelMessages(activeChannelId, data.msgs);
      setMessagesMap((prev) => ({
        ...prev,
        [activeChannelId]: data.msgs,
      }));
      autoDownloadChannelMedia(data.msgs);
    }
    if (data.pins) {
      setPinnedMessages(data.pins);
    }
    if (data.notif) {
      setChannelNotification(data.notif);
    }
    if (data.ths) {
      setChannelThreads(data.ths);
      setThreadsMap((prev) => ({ ...prev, [activeChannelId]: data.ths }));
    }
  }, [channelQuery.data, activeChannelId]);

  // 2b. Offline fallback: read mirrored messages when the API is unreachable
  useEffect(() => {
    if (!activeChannelId || !channelQuery.isError) return;

    void readCachedChannelMessages<ColonyMessage>(activeChannelId).then((cached) => {
      if (cached.length === 0) return;

      setMessagesMap((prev) =>
        prev[activeChannelId]?.length ? prev : { ...prev, [activeChannelId]: cached },
      );

      toast.info(t('Mode offline: menampilkan pesan tersimpan.'), { id: 'offline-cache' });
    });
  }, [activeChannelId, channelQuery.isError]);

  // 3. Canonicalize DM channel ID when opened with legacy single-user id (e.g. ?channel=dm-userId)
  useEffect(() => {
    if (!currentUser?.id || !activeChannelId?.startsWith('dm-')) return;
    const parts = activeChannelId.slice(3).split('-').filter(Boolean);
    if (parts.length === 1 && parts[0] && parts[0] !== currentUser.id) {
      const otherUserId = parts[0];
      const canonicalId = getDmChannelId(currentUser.id, otherUserId);
      const otherMember = members.find((m) => m.id === otherUserId);
      const dmName =
        otherMember?.name || otherMember?.username || 'Direct Message';

      setChannels((prev) => {
        const exists = prev.some((c) => c.id === canonicalId);
        if (exists) return prev;
        const newDm: ColonyChannel = {
          id: canonicalId,
          name: dmName,
          description: t('Percakapan langsung dengan {{name}}', { name: dmName }),
          category: 'DIRECT MESSAGES',
          colonyId: 'anticeil',
          isDirectMessage: true,
          dmUserId: otherUserId,
          type: 'text',
        };
        const updated = [newDm, ...prev];
        saveStoredDmChannels(
          updated.filter((c) => c.category === 'DIRECT MESSAGES'),
        );
        return updated;
      });

      setActiveChannelId(canonicalId);
      try {
        const url = new URL(window.location.href);
        url.searchParams.set('channel', canonicalId);
        window.history.replaceState(null, '', url.pathname + url.search);
      } catch {}
    }
  }, [currentUser?.id, activeChannelId, members]);
}
