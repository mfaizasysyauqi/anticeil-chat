import { api } from '@/core/network/api';
import type { ColonyNotificationSetting, NotificationItem } from '@/shared/contracts/notifications/notification';
import type { ActivityNotificationPayload } from '@/shared/contracts/notifications/notifications-repository';

export const notificationsDatasource = {
  getNotifications: async (userId?: string): Promise<NotificationItem[]> => {
    const url = userId
      ? `/v1/community/notifications?userId=${encodeURIComponent(userId)}`
      : '/v1/community/notifications';
    const data = await api.get<NotificationItem[]>(url);
    return Array.isArray(data) ? data : [];
  },

  markAsRead: async (id: string): Promise<{ success: boolean; id: string }> => {
    return api.put(`/v1/community/notifications/${id}/read`);
  },

  markAllAsRead: async (): Promise<{ success: boolean }> => {
    return api.put('/v1/community/notifications/read-all');
  },

  createNotification: async (
    data: Partial<NotificationItem> & { targetUserIds?: string[] },
  ): Promise<{ success: boolean; id: string | null }> => {
    return api.post('/v1/community/notifications', data);
  },

  deleteNotification: async (id: string): Promise<{ success: boolean; id: string }> => {
    return api.delete(`/v1/community/notifications/${id}`);
  },

  clearAllNotifications: async (): Promise<{ success: boolean }> => {
    return api.delete('/v1/community/notifications');
  },

  emitActivityNotification: async (
    payload: ActivityNotificationPayload,
  ): Promise<{ success: boolean; dispatchedCount: number }> => {
    return api.post('/v1/community/notifications/activity', payload);
  },

  getColonyNotifications: async (colonyId: string): Promise<ColonyNotificationSetting> => {
    return api.get<ColonyNotificationSetting>(`/v1/colonies/${colonyId}/notifications`);
  },

  updateColonyNotifications: async (
    colonyId: string,
    updates: Partial<ColonyNotificationSetting>,
  ): Promise<ColonyNotificationSetting> => {
    return api.put<ColonyNotificationSetting>(
      `/v1/colonies/${colonyId}/notifications`,
      updates,
    );
  },
};
