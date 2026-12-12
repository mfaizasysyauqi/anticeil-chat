import { loadStoredColonies } from '@/shared/contracts/colonies/colony';
import { notificationsDatasource } from './notifications-datasource';
import {
  buildOptimisticColonyNotification,
  resolveColonyEngagementDefault,
} from '@/shared/contracts/notifications/colony-notification-defaults';
import type { ColonyNotificationSetting } from '@/shared/contracts/notifications/notification';
import type { NotificationsRepository } from '@/shared/contracts/notifications/notifications-repository';

const COLONY_NOTIF_STORAGE_PREFIX = 'anticeil_colony_notifications_';

function saveColonyNotifCache(colonyId: string, setting: ColonyNotificationSetting) {
  try {
    localStorage.setItem(`${COLONY_NOTIF_STORAGE_PREFIX}${colonyId}`, JSON.stringify(setting));
    window.dispatchEvent(new CustomEvent('anticeil_colony_notifications_updated', { detail: setting }));
  } catch {}
}

export function loadColonyNotifCache(
  colonyId: string,
  explicitDefaultLevel?: 'all' | 'mentions',
): ColonyNotificationSetting {
  const defaultLevel =
    explicitDefaultLevel ||
    resolveColonyEngagementDefault({ colonies: loadStoredColonies(), colonyId });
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

export const notificationsApi: NotificationsRepository = {
  getNotifications: (userId) => notificationsDatasource.getNotifications(userId),
  markAsRead: (id) => notificationsDatasource.markAsRead(id),
  markAllAsRead: () => notificationsDatasource.markAllAsRead(),
  createNotification: (data) => notificationsDatasource.createNotification(data),
  deleteNotification: (id) => notificationsDatasource.deleteNotification(id),
  clearAllNotifications: () => notificationsDatasource.clearAllNotifications(),
  emitActivityNotification: async (payload) => {
    try {
      return await notificationsDatasource.emitActivityNotification(payload);
    } catch {
      return { success: false, dispatchedCount: 0 };
    }
  },
  getColonyNotifications: async (colonyId) => {
    try {
      const res = await notificationsDatasource.getColonyNotifications(colonyId);
      if (res && typeof res === 'object') {
        saveColonyNotifCache(colonyId, res);
        return res;
      }
    } catch {}
    return loadColonyNotifCache(colonyId);
  },
  updateColonyNotifications: async (colonyId, updates) => {
    const optimistic = buildOptimisticColonyNotification({
      current: loadColonyNotifCache(colonyId),
      updates,
      colonyId,
    });
    saveColonyNotifCache(colonyId, optimistic);
    try {
      const res = await notificationsDatasource.updateColonyNotifications(colonyId, optimistic);
      if (res && typeof res === 'object') {
        saveColonyNotifCache(colonyId, res);
        return res;
      }
    } catch {}
    return optimistic;
  },
};
