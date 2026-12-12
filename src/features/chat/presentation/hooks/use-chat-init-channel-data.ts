import { useEffect } from 'react';

import { channelsApi as channelApi } from '@/features/channels/data/datasources/channels-api';
import { messagesApi as messageApi } from '@/features/chat/data/datasources/messages-api';
import { threadsApi as threadApi } from '@/features/threads/index';
import { translate as t } from '@/core/i18n/index';
import { autoDownloadChannelMedia } from '@/shared/media/media-vault';
import { getDmChannelId, saveStoredDmChannels } from '@/features/chat/data/chat-defaults';
import type { ColonyChannel } from '@/core/types';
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
  // 2. Load Messages, Pins, Notifications & Threads when Active Channel Changes
  useEffect(() => {
    if (!activeChannelId) return;
    let mounted = true;
    const loadChannelData = async () => {
      try {
        const [msgs, pins, notif, ths] = await Promise.all([
          messageApi.getMessages(activeChannelId),
          messageApi.getPinnedMessages(activeChannelId),
          channelApi.getChannelNotification(activeChannelId),
          threadApi.getThreads(activeChannelId),
        ]);
        if (mounted) {
          if (msgs) {
            setMessagesMap((prev) => ({
              ...prev,
              [activeChannelId]: msgs,
            }));
            autoDownloadChannelMedia(msgs);
          }
          if (pins) {
            setPinnedMessages(pins);
          }
          if (notif) {
            setChannelNotification(notif);
          }
          if (ths) {
            setChannelThreads(ths);
            setThreadsMap((prev) => ({ ...prev, [activeChannelId]: ths }));
          }
        }
      } catch (err) {
        console.warn('Failed to load channel data', activeChannelId, err);
      }
    };
    loadChannelData();
    return () => {
      mounted = false;
    };
  }, [activeChannelId]);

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
