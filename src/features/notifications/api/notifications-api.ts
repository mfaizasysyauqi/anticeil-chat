import { api } from '@/lib/api';
import { loadStoredColonies } from '@/lib/colony';
import type { ColonyNotificationSetting, NotificationItem } from '../types';

const COLONY_NOTIF_STORAGE_PREFIX = 'anticeil_colony_notifications_';

function saveColonyNotifCache(colonyId: string, setting: ColonyNotificationSetting) {
  try {
    localStorage.setItem(`${COLONY_NOTIF_STORAGE_PREFIX}${colonyId}`, JSON.stringify(setting));
    window.dispatchEvent(new CustomEvent('anticeil_colony_notifications_updated', { detail: setting }));
  } catch {}
}

function resolveColonyEngagementDefault(colonyId: string): 'all' | 'mentions' {
  try {
    const col = loadStoredColonies().find((c) => c?.id === colonyId);
    if (col?.engagementSettings?.defaultNotifications === 'mentions') return 'mentions';
  } catch {}
  return 'all';
}

export function loadColonyNotifCache(
  colonyId: string,
  explicitDefaultLevel?: 'all' | 'mentions',
): ColonyNotificationSetting {
  const defaultLevel = explicitDefaultLevel || resolveColonyEngagementDefault(colonyId);
  try {
    const raw = localStorage.getItem(`${COLONY_NOTIF_STORAGE_PREFIX}${colonyId}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        colonyId,
        level: parsed.level || defaultLevel,
        isMuted: Boolean(parsed.isMuted),
        muteDuration: parsed.muteDuration ?? null,
        mutedUntil: parsed.mutedUntil ?? null,
        suppressEveryone: Boolean(parsed.suppressEveryone),
        suppressRoles: Boolean(parsed.suppressRoles),
      };
    }
  } catch {}
  return {
    colonyId,
    level: defaultLevel,
    isMuted: false,
    muteDuration: null,
    mutedUntil: null,
    suppressEveryone: false,
    suppressRoles: false,
  };
}

export const notificationsApi = {
  getNotifications: async (userId?: string): Promise<NotificationItem[]> => {
    try {
      const url = userId
        ? `/v1/community/notifications?userId=${encodeURIComponent(userId)}`
        : '/v1/community/notifications';
      const data = await api.get<NotificationItem[]>(url);
      return Array.isArray(data) ? data : [];
    } catch {
      return [];
    }
  },

  markAsRead: async (id: string): Promise<{ success: boolean; id: string }> => {
    return api.put(`/v1/community/notifications/${id}/read`);
  },

  markAllAsRead: async (): Promise<{ success: boolean }> => {
    return api.put('/v1/community/notifications/read-all');
  },

  createNotification: async (
    data: Partial<NotificationItem> & { targetUserIds?: string[] }
  ): Promise<{ success: boolean; id: string | null }> => {
    return api.post('/v1/community/notifications', data);
  },

  deleteNotification: async (id: string): Promise<{ success: boolean; id: string }> => {
    return api.delete(`/v1/community/notifications/${id}`);
  },

  clearAllNotifications: async (): Promise<{ success: boolean }> => {
    return api.delete('/v1/community/notifications');
  },

  emitActivityNotification: async (payload: {
    activityType: 'friend_online' | 'friend_profile_update' | 'friend_anniversary' | 'stream_started';
    colonyId?: string | null;
    channelId?: string | null;
    channelName?: string | null;
    hubName?: string | null;
    title?: string;
    summary?: string;
    recipientIds?: string[];
    bypassCooldown?: boolean;
  }): Promise<{ success: boolean; dispatchedCount: number }> => {
    try {
      return await api.post('/v1/community/notifications/activity', payload);
    } catch {
      return { success: false, dispatchedCount: 0 };
    }
  },

  getColonyNotifications: async (colonyId: string): Promise<ColonyNotificationSetting> => {
    try {
      const res = await api.get<ColonyNotificationSetting>(`/v1/colonies/${colonyId}/notifications`);
      if (res && typeof res === 'object') {
        saveColonyNotifCache(colonyId, res);
        return res;
      }
    } catch {}
    return loadColonyNotifCache(colonyId);
  },

  updateColonyNotifications: async (
    colonyId: string,
    updates: Partial<ColonyNotificationSetting>
  ): Promise<ColonyNotificationSetting> => {
    const optimistic: ColonyNotificationSetting = {
      ...loadColonyNotifCache(colonyId),
      ...updates,
      colonyId,
    };
    saveColonyNotifCache(colonyId, optimistic);
    try {
      const res = await api.put<ColonyNotificationSetting>(
        `/v1/colonies/${colonyId}/notifications`,
        optimistic
      );
      if (res && typeof res === 'object') {
        saveColonyNotifCache(colonyId, res);
        return res;
      }
    } catch {}
    return optimistic;
  },
};
