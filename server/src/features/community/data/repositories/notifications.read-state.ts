import { kvGet, kvSet } from '../../../../core/infrastructure/db';
import { isAnonId, VALID_ID } from './notifications-audit.shared';
import { mapNotificationRow, NotificationItemRecord } from './notifications.records';

export async function listUserNotifications(
  ds: any,
  dbReady: boolean,
  userId: string,
  equivalentIds: string[] = []
): Promise<NotificationItemRecord[]> {
  const ids = Array.from(
    new Set([userId, ...(equivalentIds || [])].map((id) => VALID_ID(id)).filter(Boolean))
  );
  if (ids.length === 0) return [];

  const merged = new Map<string, NotificationItemRecord>();

  if (ds && dbReady) {
    try {
      const rows = await ds.query(
        'SELECT * FROM anticeil_notifications WHERE user_id = ANY($1::varchar[]) ORDER BY created_at DESC LIMIT 80',
        [ids]
      );
      for (const r of rows || []) {
        const mapped = mapNotificationRow(r);
        merged.set(mapped.id, mapped);
      }
    } catch {}
  }

  for (const uid of ids) {
    const kvList = await kvGet<NotificationItemRecord[]>(`community_notifications_${uid}`, []);
    if (Array.isArray(kvList)) {
      for (const item of kvList) {
        if (!item?.id) continue;
        const normalized = mapNotificationRow(item);
        const existing = merged.get(normalized.id);
        if (!existing || normalized.isRead) {
          merged.set(normalized.id, normalized);
        }
      }
    }
  }

  return Array.from(merged.values())
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    .slice(0, 80);
}

export async function markUserNotificationRead(
  ds: any,
  dbReady: boolean,
  app: any,
  userId: string,
  notifId: string,
  equivalentIds: string[] = []
): Promise<{ success: true; id: string }> {
  const ids = Array.from(new Set([userId, ...equivalentIds].filter(Boolean)));
  if (ds && dbReady) {
    try {
      await ds.query('UPDATE anticeil_notifications SET is_read = TRUE WHERE id = $1', [notifId]);
    } catch {}
  }
  for (const uid of ids) {
    const key = `community_notifications_${uid}`;
    const list = await kvGet<NotificationItemRecord[]>(key, []);
    if (Array.isArray(list) && list.some((n) => n.id === notifId)) {
      await kvSet(
        key,
        list.map((n) => (n.id === notifId ? { ...n, isRead: true } : n))
      );
    }
  }
  if (app?.io && !isAnonId(userId)) {
    app.io.to(userId).emit('COMMUNITY_NOTIFICATION_READ', { id: notifId, userId });
  }
  return { success: true, id: notifId };
}

export async function markAllUserNotificationsRead(
  ds: any,
  dbReady: boolean,
  app: any,
  userId: string,
  equivalentIds: string[] = []
): Promise<{ success: true }> {
  const ids = Array.from(new Set([userId, ...equivalentIds].filter(Boolean)));
  if (ds && dbReady && ids.length > 0) {
    try {
      await ds.query(
        'UPDATE anticeil_notifications SET is_read = TRUE WHERE user_id = ANY($1::varchar[])',
        [ids]
      );
    } catch {}
  }
  for (const uid of ids) {
    const key = `community_notifications_${uid}`;
    const list = await kvGet<NotificationItemRecord[]>(key, []);
    if (Array.isArray(list) && list.length > 0) {
      await kvSet(
        key,
        list.map((n) => ({ ...n, isRead: true }))
      );
    }
  }
  if (app?.io && !isAnonId(userId)) {
    app.io.to(userId).emit('COMMUNITY_NOTIFICATION_READ', { all: true, userId });
  }
  return { success: true };
}
