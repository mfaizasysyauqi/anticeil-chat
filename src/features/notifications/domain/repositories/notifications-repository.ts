import type { ColonyNotificationSetting, NotificationItem } from '../entities/notification';

export interface ActivityNotificationPayload {
  activityType: 'friend_online' | 'friend_profile_update' | 'friend_anniversary' | 'stream_started';
  colonyId?: string | null;
  channelId?: string | null;
  channelName?: string | null;
  hubName?: string | null;
  title?: string;
  summary?: string;
  recipientIds?: string[];
  bypassCooldown?: boolean;
}

export interface NotificationsRepository {
  getNotifications: (userId?: string) => Promise<NotificationItem[]>;
  markAsRead: (id: string) => Promise<{ success: boolean; id: string }>;
  markAllAsRead: () => Promise<{ success: boolean }>;
  createNotification: (
    data: Partial<NotificationItem> & { targetUserIds?: string[] },
  ) => Promise<{ success: boolean; id: string | null }>;
  deleteNotification: (id: string) => Promise<{ success: boolean; id: string }>;
  clearAllNotifications: () => Promise<{ success: boolean }>;
  emitActivityNotification: (
    payload: ActivityNotificationPayload,
  ) => Promise<{ success: boolean; dispatchedCount: number }>;
  getColonyNotifications: (colonyId: string) => Promise<ColonyNotificationSetting>;
  updateColonyNotifications: (
    colonyId: string,
    updates: Partial<ColonyNotificationSetting>,
  ) => Promise<ColonyNotificationSetting>;
}
