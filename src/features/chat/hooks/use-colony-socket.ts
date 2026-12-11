import { useEffect } from 'react';
import { toast } from 'sonner';
import { translate as t, getActiveLocale } from '@/core/i18n';
import { type ColonyMessage, type ColonyChannel, type Colony, resolveChannelType } from '@/chat/chat-types';
import { saveStoredChannels, saveStoredMessages, saveStoredDmChannels, saveStoredColonies, setClosedDmId, clearFriendCache } from '@/chat/chat-defaults';
import {
  showMessageNotification,
  playNotificationAudio,
  getCachedNotificationSettings,
} from '@/shared/native/native-notifications';
import { speakWithTtsEngine } from '@/features/voice/services/tts-service';
import { autoDownloadChannelMedia, getCanonicalMediaKey, markMediaKeyExpired } from '@/shared/media/media-vault';

export interface UseColonySocketOptions {
  socket: any;
  activeChannelId: string;
  setMessagesMap: React.Dispatch<React.SetStateAction<Record<string, ColonyMessage[]>>>;
  setChannels: React.Dispatch<React.SetStateAction<ColonyChannel[]>>;
  setActiveChannelId: React.Dispatch<React.SetStateAction<string>>;
  setActiveCallCounts?: React.Dispatch<React.SetStateAction<Record<string, number>>>;
  setColonies?: React.Dispatch<React.SetStateAction<Colony[]>>;
  activeColonyId?: string;
  setActiveColonyId?: (id: string) => void;
  currentUser?: any;
}

export function useColonySocket({
  socket,
  activeChannelId,
  setMessagesMap,
  setChannels,
  setActiveChannelId,
  setActiveCallCounts,
  setColonies,
  activeColonyId,
  setActiveColonyId,
  currentUser,
}: UseColonySocketOptions) {
  useEffect(() => {
    if (!socket) return;

    const activeRingChannels = new Set<string>();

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
      if (newMsg.attachments && newMsg.attachments.length > 0) {
        autoDownloadChannelMedia([newMsg]);
      }
      setMessagesMap((prev) => {
        const keysToUpdate = new Set<string>([newMsg.channelId]);

        // If message is for a DM, also associate with participating user IDs & active channel if matching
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
                engine: 'browser',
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

    const handleChannelCreated = (rawCh: ColonyChannel) => {
      if (!rawCh?.id) return;
      const newCh: ColonyChannel = {
        ...rawCh,
        type: resolveChannelType(rawCh),
      };
      setChannels((prev) => {
        if (prev.some((c) => c.id === newCh.id)) {
          return prev.map((c) => (c.id === newCh.id ? { ...c, ...newCh } : c));
        }
        const updated = [...prev, newCh];
        try {
          saveStoredChannels(updated);
        } catch {}
        return updated;
      });
    };

    const handleChannelUpdated = (rawCh: ColonyChannel) => {
      if (!rawCh?.id) return;
      const updatedCh: ColonyChannel = {
        ...rawCh,
        type: resolveChannelType(rawCh),
      };
      setChannels((prev) => {
        const updated = prev.map((c) => (c.id === updatedCh.id ? { ...c, ...updatedCh } : c));
        try {
          saveStoredChannels(updated);
        } catch {}
        return updated;
      });
    };

    const handleChannelDeleted = ({ id }: { id: string }) => {
      setChannels((prev) => {
        const updated = prev.filter((c) => c.id !== id);
        try {
          saveStoredChannels(updated);
        } catch {}
        return updated;
      });
      setActiveChannelId((current) => (current === id ? '' : current));
    };

    const handleColonyDeleted = ({ colonyId }: { colonyId: string }) => {
      if (!colonyId) return;
      if (setColonies) {
        setColonies((prev) => {
          const next = prev.filter((c) => c.id !== colonyId);
          saveStoredColonies(next);
          return next;
        });
      }
      setChannels((prev) => {
        const next = prev.filter((c) => c.colonyId !== colonyId);
        try {
          saveStoredChannels(next);
        } catch {}
        return next;
      });
      if (activeColonyId === colonyId && setActiveColonyId) {
        setActiveColonyId('anticeil');
        setActiveChannelId('');
      }
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('anticeil_colonies_changed'));
        window.dispatchEvent(new Event('anticeil_channels_changed'));
      }
    };

    const handleDiscoverColonyUpdated = () => {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('anticeil_colonies_changed'));
      }
    };

    const handleFriendRemoved = ({
      userId,
      friendId,
      userIds,
      friendIds,
    }: {
      userId?: string;
      friendId?: string;
      userIds?: string[];
      friendIds?: string[];
    }) => {
      const myId = currentUser?.id ? String(currentUser.id) : '';
      if (!myId || (!userId && !friendId)) return;
      const uList = Array.isArray(userIds) && userIds.length > 0 ? userIds.map(String) : userId ? [String(userId)] : [];
      const fList = Array.isArray(friendIds) && friendIds.length > 0 ? friendIds.map(String) : friendId ? [String(friendId)] : [];
      const isUserSide = uList.includes(myId);
      const isFriendSide = fList.includes(myId);
      if (!isUserSide && !isFriendSide) return;
      const peerIds = isUserSide ? fList : uList;
      const peerId = peerIds[0] || '';
      if (!peerId) return;

      peerIds.forEach((pid) => clearFriendCache(pid, myId));

      setChannels((prev) => {
        const next = prev.filter(
          (c) =>
            !(
              c.category === 'DIRECT MESSAGES' &&
              peerIds.some((pid) => c.dmUserId === pid || c.id === `dm-${pid}` || c.id.includes(pid))
            ),
        );
        if (next.length !== prev.length) {
          try {
            saveStoredDmChannels(next.filter((c) => c.category === 'DIRECT MESSAGES'));
          } catch {}
        }
        return next;
      });

      setMessagesMap((prev) => {
        let changed = false;
        const next = { ...prev };
        for (const key of Object.keys(next)) {
          if (peerIds.some((pid) => key === `dm-${pid}` || key.includes(pid))) {
            delete next[key];
            changed = true;
          }
        }
        if (changed) {
          try {
            saveStoredMessages(next);
          } catch {}
          return next;
        }
        return prev;
      });

      setActiveChannelId((curr) =>
        curr && peerIds.some((pid) => curr === `dm-${pid}` || curr.includes(pid)) ? '' : curr,
      );

      if (typeof window !== 'undefined') {
        peerIds.forEach((pid) => {
          window.dispatchEvent(new CustomEvent('anticeil_friend_removed', { detail: { friendId: pid } }));
        });
      }
    };

    const clearDmKeysFromMessages = (keys: string[]) => {
      if (!keys.length) return;
      setMessagesMap((prev) => {
        let changed = false;
        const next = { ...prev };
        for (const key of keys) {
          if (key in next) {
            delete next[key];
            changed = true;
          }
        }
        if (changed) {
          try {
            saveStoredMessages(next);
          } catch {}
          return next;
        }
        return prev;
      });
    };

    const handleDmHistoryCleared = ({ channelId, candidateIds, clearedBy }: { channelId?: string; candidateIds?: string[]; clearedBy?: string }) => {
      if (clearedBy && currentUser?.id && String(clearedBy) !== String(currentUser.id)) {
        return;
      }
      const keys = Array.isArray(candidateIds) && candidateIds.length > 0 ? candidateIds : channelId ? [channelId] : [];
      clearDmKeysFromMessages(keys);
    };

    const handleLocalDmHistoryCleared = (e: any) => {
      const keys = Array.isArray(e?.detail?.candidateIds) ? e.detail.candidateIds : e?.detail?.channelId ? [e.detail.channelId] : [];
      clearDmKeysFromMessages(keys);
    };

    const handleFriendRequestSocket = (payload: any) => {
      const myId = currentUser?.id ? String(currentUser.id) : '';
      if (!myId || !payload) return;
      const involved = new Set<string>([
        ...(payload.senderIds || []),
        ...(payload.receiverIds || []),
        ...(payload.userIds || []),
        ...(payload.friendIds || []),
        payload.senderId,
        payload.receiverId,
        payload.userId,
        payload.friendId,
      ].filter(Boolean).map(String));
      if (involved.has(myId) && typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('anticeil_friends_socket_sync', { detail: payload }));
      }
    };

    const handleServerBoosted = (payload: {
      id?: string;
      boostsCount?: number;
      boostTier?: number;
    }) => {
      if (!payload?.id || !setColonies) return;
      setColonies((prev) => {
        const idx = prev.findIndex((c) => c.id === payload.id);
        if (idx < 0) return prev;
        const next = prev.map((c) =>
          c.id === payload.id
            ? {
                ...c,
                boostsCount:
                  typeof payload.boostsCount === 'number'
                    ? payload.boostsCount
                    : c.boostsCount,
                boostTier:
                  typeof payload.boostTier === 'number'
                    ? payload.boostTier
                    : c.boostTier,
              }
            : c,
        );
        try {
          saveStoredColonies(next);
        } catch {}
        return next;
      });
    };

    const handleHubUpdated = (payload: any) => {
      if (!payload?.id) return;
      setColonies?.((prev) => {
        const exists = prev.some((c) => c.id === payload.id);
        const next = exists
          ? prev.map((c) => (c.id === payload.id ? { ...c, ...payload } : c))
          : prev;
        try {
          saveStoredColonies(next);
        } catch {}
        return next;
      });
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('anticeil_colony_hub_updated', { detail: payload }));
      }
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

    const handleNotificationCreated = (notif: any) => {
      if (!notif?.id || typeof window === 'undefined') return;
      window.dispatchEvent(new CustomEvent('anticeil_notification_created', { detail: notif }));
      if (notif.type !== 'message') {
        playNotificationAudio('message', {
          channelId: notif.channelId,
          colonyId: notif.colonyId || notif.hubId,
          isMention: notif.type === 'mention',
        });
        void showMessageNotification({
          messageId: notif.messageId || notif.id,
          channelId: notif.channelId || notif.id,
          colonyId: notif.colonyId || notif.hubId,
          activeChannelId,
          isMention: notif.type === 'mention',
          title: notif.title || notif.actorName || t('Notifikasi'),
          body: notif.summary || t('Anda memiliki notifikasi baru.'),
        });
      }
    };

    const handleNotificationRead = (payload: any) => {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('anticeil_notification_read', { detail: payload }));
      }
    };

    const handleNotificationDeleted = (payload: any) => {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('anticeil_notification_deleted', { detail: payload }));
      }
    };

    const handleLocalPresenceSocketEmit = (e: Event) => {
      const detail = (e as CustomEvent)?.detail;
      if (detail?.status) {
        socket.emit('COMMUNITY_PRESENCE_UPDATE', detail);
      }
    };

    const handlePeerPresenceChanged = (payload: any) => {
      if (typeof window !== 'undefined' && payload?.userId) {
        window.dispatchEvent(new CustomEvent('anticeil_peer_presence_changed', { detail: payload }));
      }
    };

    const handleMemberEvicted = (isBan: boolean) => (payload: { hubId?: string; userId?: string }) => {
      if (!payload?.hubId || !payload?.userId) return;
      if (currentUser?.id && payload.userId === currentUser.id) {
        setColonies?.((prev) => {
          const next = prev.filter((c) => c.id !== payload.hubId);
          try {
            saveStoredColonies(next);
          } catch {}
          return next;
        });
        if (activeColonyId === payload.hubId) {
          setActiveColonyId?.('anticeil');
          setActiveChannelId?.('');
        }
        toast.error(
          isBan
            ? t('Anda telah diblokir dan dikeluarkan dari colony ini.')
            : t('Anda telah dikeluarkan dari colony ini oleh moderator.'),
        );
      }
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('anticeil_colonies_changed'));
      }
    };
    const handleUserBanned = handleMemberEvicted(true);
    const handleMemberKicked = handleMemberEvicted(false);

    const handleMemberTimeoutUpdated = (payload: any) => {
      if (typeof window !== 'undefined' && payload?.hubId) {
        window.dispatchEvent(new CustomEvent('anticeil_colony_timeouts_changed', { detail: payload }));
      }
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

    const handleChannelPermissionsUpdated = (payload: {
      channelId?: string;
      overwrite?: any;
      deletedTargetId?: string;
    }) => {
      const { channelId, overwrite, deletedTargetId } = payload || {};
      if (!channelId || (!overwrite?.id && !deletedTargetId)) return;
      setChannels((prev) => {
        let changed = false;
        const next = prev.map((c) => {
          if (c.id !== channelId) return c;
          const current = Array.isArray(c.permissionOverwrites) ? c.permissionOverwrites : [];
          const updated = overwrite?.id
            ? [...current.filter((o) => o.id !== overwrite.id), overwrite]
            : current.filter((o) => o.id !== deletedTargetId);
          changed = true;
          return { ...c, permissionOverwrites: updated };
        });
        if (!changed) return prev;
        try {
          saveStoredChannels(next);
        } catch {}
        return next;
      });
    };

    const handleHubCreated = () => {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('anticeil_colonies_changed'));
      }
    };

    const handleHubDeleted = (payload: { id?: string }) => {
      if (payload?.id) handleColonyDeleted({ colonyId: payload.id });
    };

    const handleServerInvitationReceived = (payload: any) => {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('anticeil_server_invites_changed', { detail: payload }));
      }
    };

    const handleColonyNotificationsUpdated = (payload: any) => {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('anticeil_colony_notifications_updated', { detail: payload }));
      }
    };

    const handleChannelNotificationsUpdated = (payload: any) => {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('anticeil_channel_notifications_updated', { detail: payload }));
      }
    };

    const handleBlockedUsersChanged = () => {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('anticeil_friends_socket_sync'));
      }
    };

    const handleFamilyNotification = (payload: any) => {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('anticeil_family_updated', { detail: payload }));
      }
    };

    const handleMessageRequestCreated = (payload: any) => {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('anticeil_message_requests_changed', { detail: payload }));
      }
    };

    const handleThreadCreated = (thread: any) => {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('anticeil_thread_created', { detail: thread }));
      }
    };

    const handleThreadMessageCreated = (msg: any) => {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('anticeil_thread_message_created', { detail: msg }));
      }
    };

    const handleKanbanUpdated = (payload: any) => {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('anticeil_kanban_updated', { detail: payload }));
      }
    };

    const handleMembersChanged = (payload: any) => {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('anticeil_colony_members_changed', { detail: payload }));
      }
    };

    const handleRolesChanged = (payload: any) => {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('anticeil_colony_roles_changed', { detail: payload }));
      }
    };

    socket.on('COMMUNITY_CALL_STATE', handleCallState);
    socket.on('COMMUNITY_CHAT_MESSAGE', handleIncomingMessage);
    socket.on('COMMUNITY_NOTIFICATION_CREATED', handleNotificationCreated);
    socket.on('COMMUNITY_NOTIFICATION_READ', handleNotificationRead);
    socket.on('COMMUNITY_NOTIFICATION_DELETED', handleNotificationDeleted);
    socket.on('COMMUNITY_USER_PRESENCE_CHANGED', handlePeerPresenceChanged);
    socket.on('COMMUNITY_SERVER_BOOSTED', handleServerBoosted);
    socket.on('COMMUNITY_HUB_UPDATED', handleHubUpdated);
    socket.on('COMMUNITY_MEDIA_EXPIRED', handleMediaExpired);
    socket.on('COMMUNITY_MESSAGE_DELETED', handleMessageDeleted);
    socket.on('COMMUNITY_REACTION_UPDATED', handleReactionUpdated);
    socket.on('COMMUNITY_CHANNEL_CREATED', handleChannelCreated);
    socket.on('COMMUNITY_CHANNEL_UPDATED', handleChannelUpdated);
    socket.on('COMMUNITY_CHANNEL_DELETED', handleChannelDeleted);
    socket.on('COMMUNITY_COLONY_DELETED', handleColonyDeleted);
    socket.on('COMMUNITY_USER_BANNED', handleUserBanned);
    socket.on('COMMUNITY_MEMBER_KICKED', handleMemberKicked);
    socket.on('COMMUNITY_MEMBER_TIMEOUT_UPDATED', handleMemberTimeoutUpdated);
    socket.on('COMMUNITY_COLONY_DISCOVER_UPDATED', handleDiscoverColonyUpdated);
    socket.on('COMMUNITY_FRIEND_REMOVED', handleFriendRemoved);
    socket.on('COMMUNITY_FRIEND_REQUEST_SENT', handleFriendRequestSocket);
    socket.on('COMMUNITY_FRIEND_REQUEST_ACCEPTED', handleFriendRequestSocket);
    socket.on('COMMUNITY_DM_HISTORY_CLEARED', handleDmHistoryCleared);
    socket.on('COMMUNITY_MESSAGE_UPDATED', handleMessageUpdated);
    socket.on('COMMUNITY_GIFT_CLAIMED', handleGiftClaimed);
    socket.on('COMMUNITY_CHANNEL_PERMISSIONS_UPDATED', handleChannelPermissionsUpdated);
    socket.on('COMMUNITY_HUB_CREATED', handleHubCreated);
    socket.on('COMMUNITY_HUB_DELETED', handleHubDeleted);
    socket.on('COMMUNITY_SERVER_INVITATION_RECEIVED', handleServerInvitationReceived);
    socket.on('COMMUNITY_COLONY_NOTIFICATIONS_UPDATED', handleColonyNotificationsUpdated);
    socket.on('COMMUNITY_CHANNEL_NOTIFICATIONS_UPDATED', handleChannelNotificationsUpdated);
    socket.on('COMMUNITY_USER_BLOCKED', handleBlockedUsersChanged);
    socket.on('COMMUNITY_USER_UNBLOCKED', handleBlockedUsersChanged);
    socket.on('COMMUNITY_NOTIFICATION', handleFamilyNotification);
    socket.on('COMMUNITY_MESSAGE_REQUEST_CREATED', handleMessageRequestCreated);
    socket.on('COMMUNITY_THREAD_CREATED', handleThreadCreated);
    socket.on('COMMUNITY_THREAD_MESSAGE_CREATED', handleThreadMessageCreated);
    socket.on('COMMUNITY_KANBAN_UPDATED', handleKanbanUpdated);
    socket.on('COMMUNITY_MEMBER_JOINED', handleMembersChanged);
    socket.on('COMMUNITY_MEMBER_REMOVED', handleMembersChanged);
    socket.on('COMMUNITY_MEMBER_ROLE_UPDATED', handleMembersChanged);
    socket.on('COMMUNITY_MEMBER_NICKNAME_UPDATED', handleMembersChanged);
    socket.on('COMMUNITY_ROLE_CREATED', handleRolesChanged);
    socket.on('COMMUNITY_ROLE_UPDATED', handleRolesChanged);
    socket.on('COMMUNITY_ROLE_DELETED', handleRolesChanged);
    if (typeof window !== 'undefined') {
      window.addEventListener('anticeil_dm_history_cleared', handleLocalDmHistoryCleared);
      window.addEventListener('anticeil_presence_socket_emit', handleLocalPresenceSocketEmit);
    }

    return () => {
      socket.off('COMMUNITY_CALL_STATE', handleCallState);
      socket.off('COMMUNITY_CHAT_MESSAGE', handleIncomingMessage);
      socket.off('COMMUNITY_NOTIFICATION_CREATED', handleNotificationCreated);
      socket.off('COMMUNITY_NOTIFICATION_READ', handleNotificationRead);
      socket.off('COMMUNITY_NOTIFICATION_DELETED', handleNotificationDeleted);
      socket.off('COMMUNITY_USER_PRESENCE_CHANGED', handlePeerPresenceChanged);
      socket.off('COMMUNITY_SERVER_BOOSTED', handleServerBoosted);
      socket.off('COMMUNITY_HUB_UPDATED', handleHubUpdated);
      socket.off('COMMUNITY_MEDIA_EXPIRED', handleMediaExpired);
      socket.off('COMMUNITY_MESSAGE_DELETED', handleMessageDeleted);
      socket.off('COMMUNITY_REACTION_UPDATED', handleReactionUpdated);
      socket.off('COMMUNITY_CHANNEL_CREATED', handleChannelCreated);
      socket.off('COMMUNITY_CHANNEL_UPDATED', handleChannelUpdated);
      socket.off('COMMUNITY_CHANNEL_DELETED', handleChannelDeleted);
      socket.off('COMMUNITY_COLONY_DELETED', handleColonyDeleted);
      socket.off('COMMUNITY_USER_BANNED', handleUserBanned);
      socket.off('COMMUNITY_MEMBER_KICKED', handleMemberKicked);
      socket.off('COMMUNITY_MEMBER_TIMEOUT_UPDATED', handleMemberTimeoutUpdated);
      socket.off('COMMUNITY_COLONY_DISCOVER_UPDATED', handleDiscoverColonyUpdated);
      socket.off('COMMUNITY_FRIEND_REMOVED', handleFriendRemoved);
      socket.off('COMMUNITY_FRIEND_REQUEST_SENT', handleFriendRequestSocket);
      socket.off('COMMUNITY_FRIEND_REQUEST_ACCEPTED', handleFriendRequestSocket);
      socket.off('COMMUNITY_DM_HISTORY_CLEARED', handleDmHistoryCleared);
      socket.off('COMMUNITY_MESSAGE_UPDATED', handleMessageUpdated);
      socket.off('COMMUNITY_GIFT_CLAIMED', handleGiftClaimed);
      socket.off('COMMUNITY_CHANNEL_PERMISSIONS_UPDATED', handleChannelPermissionsUpdated);
      socket.off('COMMUNITY_HUB_CREATED', handleHubCreated);
      socket.off('COMMUNITY_HUB_DELETED', handleHubDeleted);
      socket.off('COMMUNITY_SERVER_INVITATION_RECEIVED', handleServerInvitationReceived);
      socket.off('COMMUNITY_COLONY_NOTIFICATIONS_UPDATED', handleColonyNotificationsUpdated);
      socket.off('COMMUNITY_CHANNEL_NOTIFICATIONS_UPDATED', handleChannelNotificationsUpdated);
      socket.off('COMMUNITY_USER_BLOCKED', handleBlockedUsersChanged);
      socket.off('COMMUNITY_USER_UNBLOCKED', handleBlockedUsersChanged);
      socket.off('COMMUNITY_NOTIFICATION', handleFamilyNotification);
      socket.off('COMMUNITY_MESSAGE_REQUEST_CREATED', handleMessageRequestCreated);
      socket.off('COMMUNITY_THREAD_CREATED', handleThreadCreated);
      socket.off('COMMUNITY_THREAD_MESSAGE_CREATED', handleThreadMessageCreated);
      socket.off('COMMUNITY_KANBAN_UPDATED', handleKanbanUpdated);
      socket.off('COMMUNITY_MEMBER_JOINED', handleMembersChanged);
      socket.off('COMMUNITY_MEMBER_REMOVED', handleMembersChanged);
      socket.off('COMMUNITY_MEMBER_ROLE_UPDATED', handleMembersChanged);
      socket.off('COMMUNITY_MEMBER_NICKNAME_UPDATED', handleMembersChanged);
      socket.off('COMMUNITY_ROLE_CREATED', handleRolesChanged);
      socket.off('COMMUNITY_ROLE_UPDATED', handleRolesChanged);
      socket.off('COMMUNITY_ROLE_DELETED', handleRolesChanged);
      if (typeof window !== 'undefined') {
        window.removeEventListener('anticeil_dm_history_cleared', handleLocalDmHistoryCleared);
        window.removeEventListener('anticeil_presence_socket_emit', handleLocalPresenceSocketEmit);
      }
    };
  }, [socket, activeChannelId, currentUser?.id, setMessagesMap, setChannels, setActiveChannelId, setActiveCallCounts, setColonies, activeColonyId, setActiveColonyId]);
}
