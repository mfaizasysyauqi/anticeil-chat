import crypto from 'crypto';
import { kvGet, kvSet, sharedMemoryKv } from '../../infrastructure/db';
import { getUserPrivacyAndActivitySettings } from '../users/permissions.service';
import { shouldDeliverNotification } from './notification-preferences.service';
import { isAnonId, parseJsonSafe, VALID_ID } from './notifications-audit.shared';

export interface NotificationItemRecord {
  id: string;
  actorId: string | null;
  actorName: string;
  actorUsername?: string;
  actorAvatar: string | null;
  type: string;
  title: string;
  summary: string;
  channelId: string | null;
  channelName: string | null;
  colonyId: string | null;
  hubId: string | null;
  hubName?: string | null;
  messageId?: string | null;
  isRead: boolean;
  createdAt: string;
  targetUserId: string;
  targetUserIds: string[];
}

function mapNotificationRow(r: any, resolvedTargetIds?: string[]): NotificationItemRecord {
  const targetUserId = r.user_id || r.targetUserId || '';
  const parsedTargetIds = parseJsonSafe<string[]>(r.target_user_ids || r.targetUserIds, []);
  const targets =
    Array.isArray(parsedTargetIds) && parsedTargetIds.length > 0
      ? parsedTargetIds
      : resolvedTargetIds && resolvedTargetIds.length > 0
      ? resolvedTargetIds
      : targetUserId
      ? [targetUserId]
      : [];

  return {
    id: r.id,
    actorId: r.actor_id || r.actorId || null,
    actorName: r.actor_name || r.actorName || 'Anggota',
    actorUsername: r.actor_username || r.actorUsername || undefined,
    actorAvatar: r.actor_avatar || r.actorAvatar || null,
    type: r.type || 'mention',
    title: r.title || '',
    summary: r.summary || '',
    channelId: r.channel_id || r.channelId || null,
    channelName: r.channel_name || r.channelName || 'general',
    colonyId: r.hub_id || r.colonyId || r.hubId || null,
    hubId: r.hub_id || r.hubId || r.colonyId || null,
    hubName: r.hub_name || r.hubName || null,
    messageId: r.message_id || r.messageId || null,
    isRead: Boolean(r.is_read ?? r.isRead),
    createdAt: r.created_at
      ? r.created_at instanceof Date
        ? r.created_at.toISOString()
        : String(r.created_at)
      : r.createdAt || new Date().toISOString(),
    targetUserId,
    targetUserIds: targets,
  };
}

export async function dispatchUserNotifications(params: {
  ds: any;
  dbReady: boolean;
  app?: any;
  recipientIds: string[];
  actorId?: string | null;
  actorName: string;
  actorUsername?: string;
  actorAvatar?: string | null;
  type: string;
  title: string;
  summary: string;
  channelId?: string | null;
  channelName?: string | null;
  colonyId?: string | null;
  hubName?: string | null;
  messageId?: string | null;
  isMention?: boolean;
  isEveryone?: boolean;
  isRoleMention?: boolean;
  messageOwnerId?: string | null;
  respectPreferences?: boolean;
  equivalentIdsResolver?: (uid: string) => Promise<string[]>;
}): Promise<NotificationItemRecord[]> {
  const {
    ds,
    dbReady,
    app,
    recipientIds,
    actorId = null,
    actorName,
    actorUsername,
    actorAvatar = null,
    type,
    title,
    summary,
    channelId = null,
    channelName = 'general',
    colonyId = null,
    hubName = null,
    messageId = null,
    isMention = type === 'mention',
    isEveryone = false,
    isRoleMention = false,
    messageOwnerId = null,
    respectPreferences = true,
  } = params;

  const uniqueRecipients = Array.from(
    new Set(
      (recipientIds || [])
        .map((id) => VALID_ID(id))
        .filter((id) => !isAnonId(id) && (!actorId || id !== actorId))
    )
  );

  if (uniqueRecipients.length === 0) return [];

  const created: NotificationItemRecord[] = [];
  const createdAt = new Date().toISOString();

  for (const targetUserId of uniqueRecipients) {
    if (respectPreferences) {
      const allowed = await shouldDeliverNotification({
        ds,
        dbReady,
        targetUserId,
        type,
        channelId,
        colonyId,
        isMention,
        isEveryone,
        isRoleMention,
        messageOwnerId,
      });
      if (!allowed) continue;
    }

    const id = `notif_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
    const record: NotificationItemRecord = {
      id,
      actorId,
      actorName: actorName || 'Anggota',
      ...(actorUsername ? { actorUsername } : {}),
      actorAvatar,
      type: type || 'mention',
      title,
      summary,
      channelId,
      channelName: channelName || 'general',
      colonyId,
      hubId: colonyId,
      hubName: hubName || null,
      messageId: messageId || null,
      isRead: false,
      createdAt,
      targetUserId,
      targetUserIds: [targetUserId],
    };

    if (ds && dbReady) {
      try {
        await ds.query(
          `INSERT INTO anticeil_notifications
            (id, user_id, actor_id, actor_name, actor_avatar, type, title, summary, channel_id, channel_name, hub_id, hub_name, message_id, target_user_ids, is_read, created_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, FALSE, $15)`,
          [
            id,
            targetUserId,
            actorId,
            record.actorName,
            actorAvatar,
            record.type,
            record.title,
            record.summary,
            channelId,
            record.channelName,
            colonyId,
            hubName,
            messageId,
            JSON.stringify([targetUserId]),
            createdAt,
          ]
        );
      } catch {}
    }

    const kvKey = `community_notifications_${targetUserId}`;
    const existingKv = await kvGet<NotificationItemRecord[]>(kvKey, []);
    const nextKv = [record, ...(Array.isArray(existingKv) ? existingKv : [])].slice(0, 100);
    await kvSet(kvKey, nextKv);

    if (app?.io) {
      app.io.to(targetUserId).emit('COMMUNITY_NOTIFICATION_CREATED', record);
    }

    created.push(record);
  }

  return created;
}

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

const COOLDOWN_WINDOW_MS = 6 * 60 * 60 * 1000;

export async function emitFriendActivityNotifications(params: {
  ds: any;
  dbReady: boolean;
  app?: any;
  actorId: string;
  actorName: string;
  actorAvatar?: string | null;
  activityType: 'friend_online' | 'friend_profile_update' | 'friend_anniversary' | 'stream_started';
  title: string;
  summary: string;
  colonyId?: string | null;
  hubName?: string | null;
  channelId?: string | null;
  channelName?: string | null;
  recipientIds: string[];
  bypassCooldown?: boolean;
}): Promise<NotificationItemRecord[]> {
  const {
    ds,
    dbReady,
    app,
    actorId,
    actorName,
    actorAvatar = null,
    activityType,
    title,
    summary,
    colonyId = null,
    hubName = null,
    channelId = null,
    channelName = null,
    recipientIds,
    bypassCooldown = false,
  } = params;

  if (!actorId || isAnonId(actorId)) return [];

  try {
    const { activityPrivacy } = await getUserPrivacyAndActivitySettings(actorId);
    if (activityPrivacy.shareMyActivity === false) {
      return [];
    }
    if (activityType === 'friend_online' && activityPrivacy.shareWhenOnline === false) {
      return [];
    }
    if (activityType === 'stream_started') {
      if (activityPrivacy.shareWhenStreaming === false) {
        return [];
      }
      if (colonyId && activityPrivacy.colonyPrivacyMap?.[colonyId] === false) {
        return [];
      }
      if (activityPrivacy.shareServerScope === 'none') {
        return [];
      }
    }
  } catch {}

  const filteredRecipients: string[] = [];
  const now = Date.now();

  for (const fid of Array.from(new Set(recipientIds || []))) {
    if (!fid || isAnonId(fid) || fid === actorId) continue;
    const cdKey = `notif_cd_${activityType}_${actorId}_${fid}`;
    if (!bypassCooldown) {
      const lastSent = Number(sharedMemoryKv.get(cdKey) || 0);
      if (lastSent && now - lastSent < COOLDOWN_WINDOW_MS) {
        continue;
      }
    }
    sharedMemoryKv.set(cdKey, now);
    filteredRecipients.push(fid);
  }

  if (filteredRecipients.length === 0) return [];

  return dispatchUserNotifications({
    ds,
    dbReady,
    app,
    recipientIds: filteredRecipients,
    actorId,
    actorName,
    actorAvatar,
    type: activityType,
    title,
    summary,
    colonyId,
    hubName,
    channelId,
    channelName,
    respectPreferences: true,
  });
}
