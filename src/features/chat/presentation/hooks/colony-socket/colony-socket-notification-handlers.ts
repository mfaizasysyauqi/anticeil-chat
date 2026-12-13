import { toast } from 'sonner';
import { translate as t } from '@/core/i18n/index';
import { eventBus } from '@/core/events/eventBus';
import { saveStoredColonies } from '@/features/chat/data/chat-defaults';
import { showMessageNotification, playNotificationAudio } from '@/shared/native/native-notifications';
import type { ColonySocketContext } from '@/features/chat/presentation/hooks/colony-socket/colony-socket-context';

export function createNotificationHandlers(ctx: ColonySocketContext) {
  const {
    socket,
    activeChannelId,
    setActiveChannelId,
    setColonies,
    activeColonyId,
    setActiveColonyId,
    currentUser,
  } = ctx;

  const handleNotificationCreated = (notif: any) => {
    if (!notif?.id) return;
    eventBus.emit('notifications:new', { id: String(notif.id) });
    if (typeof window === 'undefined') return;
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
    eventBus.emit('notifications:read', {
      id: payload?.id ? String(payload.id) : undefined,
      all: payload?.all === true,
    });
  };

  const handleNotificationDeleted = (payload: any) => {
    eventBus.emit('notifications:deleted', {
      id: payload?.id ? String(payload.id) : undefined,
      all: payload?.all === true,
    });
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

  const handleLocalPresenceSocketEmit = (e: Event) => {
    const detail = (e as CustomEvent)?.detail;
    if (detail?.status) {
      socket.emit('COMMUNITY_PRESENCE_UPDATE', detail);
    }
  };

  const handlePeerPresenceChanged = (payload: any) => {
    if (payload?.userId) {
      eventBus.emit('presence:updated', {
        userId: String(payload.userId),
        status: payload.status,
      });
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

  return {
    handleNotificationCreated,
    handleNotificationRead,
    handleNotificationDeleted,
    handleFriendRequestSocket,
    handleLocalPresenceSocketEmit,
    handlePeerPresenceChanged,
    handleUserBanned,
    handleMemberKicked,
    handleMemberTimeoutUpdated,
    handleServerInvitationReceived,
    handleColonyNotificationsUpdated,
    handleChannelNotificationsUpdated,
    handleBlockedUsersChanged,
    handleFamilyNotification,
    handleMessageRequestCreated,
    handleThreadCreated,
    handleThreadMessageCreated,
    handleKanbanUpdated,
    handleMembersChanged,
    handleRolesChanged,
  };
}
