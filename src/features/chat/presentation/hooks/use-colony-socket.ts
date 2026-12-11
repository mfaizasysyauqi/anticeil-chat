import { useEffect } from 'react';
import { type ColonyMessage, type ColonyChannel, type Colony } from '@/features/chat/domain/entities/chat-types';
import type { ColonySocketContext } from '@/features/chat/presentation/hooks/colony-socket/colony-socket-context';
import { createMessageHandlers } from '@/features/chat/presentation/hooks/colony-socket/colony-socket-message-handlers';
import { createChannelHandlers } from '@/features/chat/presentation/hooks/colony-socket/colony-socket-channel-handlers';
import { createNotificationHandlers } from '@/features/chat/presentation/hooks/colony-socket/colony-socket-notification-handlers';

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

    const context: ColonySocketContext = {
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
      activeRingChannels,
    };

    const {
      handleCallState,
      handleIncomingMessage,
      handleMessageDeleted,
      handleReactionUpdated,
      handleMediaExpired,
      handleMessageUpdated,
      handleGiftClaimed,
      handleChannelCreated,
      handleChannelUpdated,
      handleChannelDeleted,
      handleColonyDeleted,
      handleDiscoverColonyUpdated,
      handleFriendRemoved,
      handleDmHistoryCleared,
      handleLocalDmHistoryCleared,
      handleServerBoosted,
      handleHubUpdated,
      handleChannelPermissionsUpdated,
      handleHubCreated,
      handleHubDeleted,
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
    } = {
      ...createMessageHandlers(context),
      ...createChannelHandlers(context),
      ...createNotificationHandlers(context),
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
