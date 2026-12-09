export type NotificationType =
  | 'mention'
  | 'reply'
  | 'activity'
  | 'reaction'
  | 'message'
  | 'friend_online'
  | 'friend_profile_update'
  | 'friend_anniversary'
  | 'stream_started'
  | 'system';

export interface NotificationItem {
  id: string;
  actorId?: string | null;
  actorName: string;
  actorUsername?: string;
  actorAvatar?: string | null;
  type: NotificationType;
  title: string;
  summary: string;
  channelId: string | null;
  channelName: string | null;
  colonyId?: string | null;
  hubId?: string | null;
  hubName?: string | null;
  createdAt: string;
  isRead: boolean;
  messageId?: string | null;
  targetUserId?: string;
  targetUserIds?: string[];
}

export interface ColonyNotificationSetting {
  colonyId: string;
  userId?: string;
  level: 'all' | 'mentions' | 'nothing';
  isMuted: boolean;
  muteDuration: string | null;
  mutedUntil: string | null;
  suppressEveryone: boolean;
  suppressRoles: boolean;
}

export type NotificationsTab = 'all' | 'mentions' | 'unread';
