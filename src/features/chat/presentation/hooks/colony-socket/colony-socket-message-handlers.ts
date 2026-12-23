import { translate as t, getActiveLocale } from '@/core/i18n/index';
import { type ColonyMessage, type ColonyChannel } from '@/core/types';
import { saveStoredMessages, saveStoredDmChannels, setClosedDmId } from '@/features/chat/data/chat-defaults';
import {
  showMessageNotification,
  playNotificationAudio,
  getCachedNotificationSettings,
} from '@/shared/native/native-notifications';
import { speakWithTtsEngine } from '@/shared/api/voice/tts-service';
import { autoDownloadChannelMedia, getCanonicalMediaKey, markMediaKeyExpired } from '@/shared/media/media-vault';
import { deleteOfflineMessage, mirrorChannelMessages } from '@/shared/storage/offline-message-store';import type { ColonySocketContext } from '@/features/chat/presentation/hooks/colony-socket/colony-socket-context';

export function createMessageHandlers(ctx: ColonySocketContext) {
  const {
    activeChannelId,
    setMessagesMap,
    setChannels,
    setActiveCallCounts,
    activeColonyId,
    currentUser,
    activeRingChannels,
  } = ctx;

  const handleCallState = (data: { channelId: string; active: boolean; participantCount: number }) => {
    if (data?.channelId && setActiveCallCounts) {
      setActiveCallCounts((prev) => ({
        ...prev,
        [data.channelId]: data.active ? data.participantCount : 0,
      }));
      const isDmCall = data.channelId.startsWith('dm-') || data.channelId.startsWith('gdm-');
      if (data.active && data.participantCount > 0) {
        if (!activeRingChannels.has(data.channelId)) {
          activeRingChannels.add(data.channelId);
          if (isDmCall && data.channelId !== activeChannelId) {
            playNotificationAudio('ring');
          }
        }
      } else {
        activeRingChannels.delete(data.channelId);
      }
    }
  };

  const handleIncomingMessage = (newMsg: ColonyMessage) => {
    if (!newMsg?.channelId) return;
    void mirrorChannelMessages(newMsg.channelId, [newMsg]);
    if (newMsg.attachments && newMsg.attachments.length > 0) {
      autoDownloadChannelMedia([newMsg]);
    }
    setMessagesMap((prev) => {
      const keysToUpdate = new Set<string>([newMsg.channelId]);

      if (newMsg.channelId.startsWith('dm-')) {
        setClosedDmId(newMsg.channelId, false);
        setChannels((prev) => {
          if (prev.some((c) => c.id === newMsg.channelId)) return prev;
          const parts = newMsg.channelId.slice(3).split('-').filter(Boolean);
          const myId = currentUser?.id ? String(currentUser.id) : '';
          const peerUserId =
            parts.find((p) => p !== myId && p !== 'chat') ||
            (String(newMsg.senderId) !== myId ? String(newMsg.senderId) : parts[0]);
          const isFromPeer = String(newMsg.senderId) !== myId;
          const dmName = (isFromPeer ? newMsg.senderName : null) || 'Direct Message';
          const dmAvatar = isFromPeer ? newMsg.senderAvatar : undefined;
          const newDm: ColonyChannel = {
            id: newMsg.channelId,
            name: dmName,
            description: t('Percakapan langsung dengan {{name}}', { name: dmName }),
            category: 'DIRECT MESSAGES',
            colonyId: 'anticeil',
            isDirectMessage: true,
            dmUserId: peerUserId,
            avatar: dmAvatar,
            recipientAvatar: dmAvatar,
            type: 'text',
          };
          const updated = [newDm, ...prev];
          try {
            saveStoredDmChannels(updated.filter((c) => c.category === 'DIRECT MESSAGES'));
          } catch {}
          return updated;
        });

        const parts = newMsg.channelId.slice(3).split('-').filter(Boolean);
        if (parts.length === 2) {
          keysToUpdate.add(`dm-${parts[0]}`);
          keysToUpdate.add(`dm-${parts[1]}`);
        }
        if (activeChannelId?.startsWith('dm-')) {
          const activeParts = activeChannelId.slice(3).split('-').filter(Boolean);
          const matchesActive = parts.some((p) => activeParts.includes(p)) || activeParts.some((ap) => newMsg.channelId.includes(ap));
          if (matchesActive) {
            keysToUpdate.add(activeChannelId);
          }
        }
      }

      const updated = { ...prev };
      let hasChange = false;
      keysToUpdate.forEach((key) => {
        const list = updated[key] || [];
        if (!list.some((m) => m.id === newMsg.id)) {
          updated[key] = [...list, newMsg];
          hasChange = true;
        }
      });

      if (!hasChange) return prev;

      try {
        saveStoredMessages(updated);
      } catch {}

      const myId = currentUser?.id ? String(currentUser.id) : '';
      if (!myId || String(newMsg.senderId) !== myId) {
        const isDm = newMsg.channelId.startsWith('dm-');
        const isGroupDm = newMsg.channelId.startsWith('gdm-');
        const sender = newMsg.senderName || t('Pengguna');
        const title = isDm
          ? sender
          : isGroupDm
          ? `${sender} (${t('Group DM')})`
          : `${sender} • ${t('Colony')}`;
        const body =
          newMsg.content?.trim() ||
          (newMsg.attachments && newMsg.attachments.length > 0
            ? t('Mengirim lampiran')
            : t('Pesan baru'));

        const isCurrentChannel = activeChannelId === newMsg.channelId;
        const lowerText = (newMsg.content || '').toLowerCase();
        const myHandle = currentUser?.username ? `@${String(currentUser.username).toLowerCase()}` : '';
        const myNameHandle = currentUser?.name ? `@${String(currentUser.name).toLowerCase()}` : '';
        const isMention =
          isDm ||
          lowerText.includes('@everyone') ||
          lowerText.includes('@here') ||
          (Boolean(myHandle) && lowerText.includes(myHandle)) ||
          (Boolean(myNameHandle) && lowerText.includes(myNameHandle));

        queueMicrotask(() => {
          playNotificationAudio(isCurrentChannel ? 'current_channel' : 'message', {
            channelId: newMsg.channelId,
            colonyId: activeColonyId,
            isMention,
          });
          void showMessageNotification({
            messageId: newMsg.id,
            channelId: newMsg.channelId,
            colonyId: activeColonyId,
            activeChannelId,
            isMention,
            title,
            body,
          });
          const cfg = getCachedNotificationSettings();
          const shouldTts =
            (Boolean((newMsg as any).tts) && cfg.allowTtsCommand !== false) ||
            cfg.ttsNotifications === 'all-channels' ||
            cfg.ttsNotifications === 'all' ||
            ((cfg.ttsNotifications === 'current-channel' || cfg.ttsNotifications === 'current') && isCurrentChannel);
          if (shouldTts && newMsg.content?.trim()) {
            void speakWithTtsEngine({
              text: t('{{sender}} berkata: {{text}}', { sender, text: newMsg.content.trim() }),
              bcp47Lang: getActiveLocale() === 'en' ? 'en-US' : 'id-ID',
            }).catch(() => {});
          }
        });
      }

      return updated;
    });
  };

  const handleMessageDeleted = ({ id, channelId, deletedForUserId }: { id: string; channelId?: string; deletedForUserId?: string }) => {
    if (deletedForUserId && currentUser?.id && String(deletedForUserId) !== String(currentUser.id)) {
      return;
    }
    void deleteOfflineMessage(id);
    setMessagesMap((prev) => {
      const ch = channelId || activeChannelId;
      const list = prev[ch] || [];
      const updated = {
        ...prev,
        [ch]: list.filter((m) => m.id !== id),
      };
      try {
        saveStoredMessages(updated);
      } catch {}
      return updated;
    });
  };

  const handleReactionUpdated = ({
    id,
    channelId,
    reactions,
    superReactions,
  }: {
    id: string;
    channelId?: string;
    reactions: Record<string, string[]>;
    superReactions?: Record<string, string[]>;
  }) => {
    setMessagesMap((prev) => {
      const ch = channelId || activeChannelId;
      const list = prev[ch] || [];
      const updated = {
        ...prev,
        [ch]: list.map((m) =>
          m.id === id
            ? { ...m, reactions, ...(superReactions ? { superReactions } : {}) }
            : m,
        ),
      };
      try {
        saveStoredMessages(updated);
      } catch {}
      return updated;
    });
  };

  const handleMediaExpired = (payload: { s3Key?: string; channelId?: string; messageId?: string; expiredAt?: string }) => {
    if (!payload?.s3Key) return;
    const targetKey = getCanonicalMediaKey({ s3Key: payload.s3Key });
    if (targetKey) {
      markMediaKeyExpired(targetKey);
    }
    setMessagesMap((prev) => {
      let changed = false;
      const next: Record<string, ColonyMessage[]> = {};
      for (const [chKey, list] of Object.entries(prev)) {
        if (payload.channelId && chKey !== payload.channelId && !chKey.startsWith('dm-')) {
          next[chKey] = list;
          continue;
        }
        let listChanged = false;
        const nextList = list.map((m) => {
          if (payload.messageId && m.id !== payload.messageId) return m;
          if (!m.attachments || m.attachments.length === 0) return m;
          let attChanged = false;
          const nextAtts = m.attachments.map((att) => {
            const attKey = getCanonicalMediaKey(att);
            if (attKey && attKey === targetKey && !att.expired) {
              attChanged = true;
              return { ...att, expired: true, expiredAt: payload.expiredAt || new Date().toISOString() };
            }
            return att;
          });
          if (attChanged) {
            listChanged = true;
            return { ...m, attachments: nextAtts };
          }
          return m;
        });
        if (listChanged) {
          changed = true;
          next[chKey] = nextList;
        } else {
          next[chKey] = list;
        }
      }
      if (!changed) return prev;
      try {
        saveStoredMessages(next);
      } catch {}
      return next;
    });
  };

  const mergeMessageById = (updatedMsg: ColonyMessage) => {
    if (!updatedMsg?.id) return;
    setMessagesMap((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const key of Object.keys(next)) {
        const list = next[key];
        if (!Array.isArray(list)) continue;
        const index = list.findIndex((m) => m.id === updatedMsg.id);
        if (index < 0) continue;
        const merged = { ...list[index], ...updatedMsg };
        void mirrorChannelMessages(key, [merged]);
        next[key] = [...list.slice(0, index), merged, ...list.slice(index + 1)];
        changed = true;
      }
      if (!changed) return prev;
      try {
        saveStoredMessages(next);
      } catch {}
      return next;
    });
  };

  const handleMessageUpdated = (updatedMsg: ColonyMessage) => mergeMessageById(updatedMsg);
  const handleGiftClaimed = (updatedMsg: ColonyMessage) => mergeMessageById(updatedMsg);

  return {
    handleCallState,
    handleIncomingMessage,
    handleMessageDeleted,
    handleReactionUpdated,
    handleMediaExpired,
    handleMessageUpdated,
    handleGiftClaimed,
  };
}
