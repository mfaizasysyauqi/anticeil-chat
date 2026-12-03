import crypto from 'crypto';
import { kvGet, kvSet, sharedMemoryKv } from '../../infrastructure/db';
import { getUserPrivacyAndActivitySettings } from '../users/permissions.service';

export const DEFAULT_NOTIFICATION_SETTINGS = {
  enableDesktopNotifications: true,
  enableTaskbarFlashing: true,
  notifyStreaming: true,
  notifyAnniversary: true,
  notifyFriendsOnline: true,
  notifyProfileUpdates: true,
  notifyReactions: 'all' as 'all' | 'my-messages' | 'never',
  soundNewMessage: true,
  soundCurrentChannel: false,
  soundIncomingRing: true,
  disableAllSounds: false,
  enableUnreadBadges: true,
  emailCommunication: true,
  emailSocial: true,
  emailAnnouncements: false,
  emailTips: false,
  emailRecommendations: false,
  mobileTimeout: '10m',
  ttsNotifications: 'never' as 'all-channels' | 'current-channel' | 'never' | 'all' | 'current',
  allowTtsCommand: true,
};

export type NotificationSettingsState = typeof DEFAULT_NOTIFICATION_SETTINGS;

export interface ChannelNotificationPref {
  channelId: string;
  userId: string;
  level: 'default' | 'all' | 'mentions' | 'nothing';
  isMuted: boolean;
  muteDuration: string | null;
  mutedUntil: string | null;
}

export interface ColonyNotificationPref {
  colonyId: string;
  userId: string;
  level: 'all' | 'mentions' | 'nothing';
  isMuted: boolean;
  muteDuration: string | null;
  mutedUntil: string | null;
  suppressEveryone: boolean;
  suppressRoles: boolean;
}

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

export interface AuditActorIdentity {
  actorId: string | null;
  actorName: string;
  actorAvatar: string | null;
}

const VALID_ID = (v: unknown): string => String(v || '').trim();
const isAnonId = (v: string): boolean => !v || v === 'default-user' || v === 'all' || v === 'anon-user';

function parseJsonSafe<T = any>(raw: any, fallback: T): T {
  if (raw === undefined || raw === null) return fallback;
  if (typeof raw !== 'string') return raw as T;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function isMuteStillActive(isMuted: boolean, mutedUntil: string | null): boolean {
  if (!isMuted) return false;
  if (!mutedUntil) return true;
  const ts = Date.parse(mutedUntil);
  if (Number.isNaN(ts)) return isMuted;
  return ts > Date.now();
}

export async function getUserNotificationSettings(
  ds: any,
  dbReady: boolean,
  userId: string
): Promise<NotificationSettingsState> {
  if (!userId) return { ...DEFAULT_NOTIFICATION_SETTINGS };
  if (ds && dbReady) {
    try {
      const rows = await ds.query(
        'SELECT settings FROM anticeil_user_settings WHERE user_id = $1 LIMIT 1',
        [userId]
      );
      if (rows?.[0]?.settings) {
        const parsed = parseJsonSafe<any>(rows[0].settings, {});
        if (parsed?.notifications && typeof parsed.notifications === 'object') {
          return { ...DEFAULT_NOTIFICATION_SETTINGS, ...parsed.notifications };
        }
      }
    } catch {}
  }
  const kvSaved = await kvGet<any>(`user_settings_kv_${userId}`, null);
  if (kvSaved?.notifications && typeof kvSaved.notifications === 'object') {
    return { ...DEFAULT_NOTIFICATION_SETTINGS, ...kvSaved.notifications };
  }
  return { ...DEFAULT_NOTIFICATION_SETTINGS };
}

export async function getChannelNotificationPref(
  ds: any,
  dbReady: boolean,
  userId: string,
  channelId: string
): Promise<ChannelNotificationPref> {
  const fallback: ChannelNotificationPref = {
    channelId,
    userId,
    level: 'all',
    isMuted: false,
    muteDuration: null,
    mutedUntil: null,
  };
  if (!userId || !channelId) return fallback;

  if (ds && dbReady) {
    try {
      const rows = await ds.query(
        'SELECT * FROM anticeil_channel_notifications WHERE user_id = $1 AND channel_id = $2',
        [userId, channelId]
      );
      if (rows?.[0]) {
        const r = rows[0];
        const mutedUntil = r.muted_until
          ? r.muted_until instanceof Date
            ? r.muted_until.toISOString()
            : String(r.muted_until)
          : null;
        return {
          channelId: r.channel_id,
          userId: r.user_id,
          level: (r.level || 'all') as ChannelNotificationPref['level'],
          isMuted: isMuteStillActive(Boolean(r.is_muted), mutedUntil),
          muteDuration: r.mute_duration || null,
          mutedUntil,
        };
      }
    } catch {}
  }

  const kvPref = await kvGet<Partial<ChannelNotificationPref> | null>(
    `channel_notifications_${userId}_${channelId}`,
    null
  );
  if (kvPref && typeof kvPref === 'object') {
    const mutedUntil = kvPref.mutedUntil || null;
    return {
      ...fallback,
      ...kvPref,
      channelId,
      userId,
      isMuted: isMuteStillActive(Boolean(kvPref.isMuted), mutedUntil),
      mutedUntil,
    };
  }
  return fallback;
}

export async function setChannelNotificationPref(
  ds: any,
  dbReady: boolean,
  app: any,
  userId: string,
  channelId: string,
  payload: Partial<ChannelNotificationPref>
): Promise<ChannelNotificationPref & { success: true }> {
  const normalized: ChannelNotificationPref = {
    channelId,
    userId,
    level: (payload.level || 'all') as ChannelNotificationPref['level'],
    isMuted: Boolean(payload.isMuted),
    muteDuration: payload.muteDuration ?? null,
    mutedUntil: payload.mutedUntil ?? null,
  };

  if (ds && dbReady) {
    try {
      await ds.query(
        `INSERT INTO anticeil_channel_notifications (user_id, channel_id, level, is_muted, mute_duration, muted_until, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, NOW())
         ON CONFLICT (user_id, channel_id) DO UPDATE SET
           level = EXCLUDED.level,
           is_muted = EXCLUDED.is_muted,
           mute_duration = EXCLUDED.mute_duration,
           muted_until = EXCLUDED.muted_until,
           updated_at = NOW()`,
        [
          userId,
          channelId,
          normalized.level,
          normalized.isMuted,
          normalized.muteDuration,
          normalized.mutedUntil,
        ]
      );
    } catch {}
  }

  await kvSet(`channel_notifications_${userId}_${channelId}`, normalized);
  if (app?.io && !isAnonId(userId)) {
    app.io.to(userId).emit('COMMUNITY_CHANNEL_NOTIFICATIONS_UPDATED', normalized);
  }
  return { success: true, ...normalized };
}

async function resolveColonyDefaultNotifLevel(
  ds: any,
  dbReady: boolean,
  colonyId?: string | null
): Promise<'all' | 'mentions'> {
  if (!colonyId || colonyId === 'anticeil') return 'all';
  if (ds && dbReady) {
    try {
      const rows = await ds.query(
        'SELECT engagement_settings FROM anticeil_community_hubs WHERE id = $1 LIMIT 1',
        [colonyId]
      );
      const raw = rows?.[0]?.engagement_settings;
      if (raw) {
        const eng = typeof raw === 'string' ? JSON.parse(raw) : raw;
        if (eng?.defaultNotifications === 'mentions') return 'mentions';
        if (eng?.defaultNotifications === 'all') return 'all';
      }
    } catch {}
  }
  const kvHubs = await kvGet<any[]>('colony_hubs_kv', []).catch(() => []);
  const hub = (Array.isArray(kvHubs) ? kvHubs : []).find((h) => h?.id === colonyId);
  const eng = hub?.engagementSettings;
  if (eng && typeof eng === 'object' && eng.defaultNotifications === 'mentions') {
    return 'mentions';
  }
  return 'all';
}

export async function getColonyNotificationPref(
  userId: string,
  colonyId: string,
  defaultLevel: 'all' | 'mentions' = 'all'
): Promise<ColonyNotificationPref & { defaultNotifications?: 'all' | 'mentions'; isDefaultInherited?: boolean }> {
  const fallback: ColonyNotificationPref = {
    colonyId,
    userId,
    level: defaultLevel,
    isMuted: false,
    muteDuration: null,
    mutedUntil: null,
    suppressEveryone: false,
    suppressRoles: false,
  };
  if (!userId || !colonyId) return { ...fallback, defaultNotifications: defaultLevel, isDefaultInherited: true };
  const kvPref = await kvGet<Partial<ColonyNotificationPref> | null>(
    `colony_notifications_${userId}_${colonyId}`,
    null
  );
  if (kvPref && typeof kvPref === 'object') {
    const mutedUntil = kvPref.mutedUntil || null;
    return {
      ...fallback,
      ...kvPref,
      colonyId,
      userId,
      level: (kvPref.level || defaultLevel) as ColonyNotificationPref['level'],
      isMuted: isMuteStillActive(Boolean(kvPref.isMuted), mutedUntil),
      mutedUntil,
      defaultNotifications: defaultLevel,
      isDefaultInherited: !kvPref.level,
    };
  }
  return { ...fallback, defaultNotifications: defaultLevel, isDefaultInherited: true };
}

export async function setColonyNotificationPref(
  app: any,
  userId: string,
  colonyId: string,
  payload: Partial<ColonyNotificationPref>
): Promise<ColonyNotificationPref & { success: true }> {
  const existing = await getColonyNotificationPref(userId, colonyId);
  const normalized: ColonyNotificationPref = {
    ...existing,
    ...payload,
    colonyId,
    userId,
    isMuted: payload.isMuted !== undefined ? Boolean(payload.isMuted) : existing.isMuted,
    muteDuration: payload.muteDuration !== undefined ? payload.muteDuration : existing.muteDuration,
    mutedUntil: payload.mutedUntil !== undefined ? payload.mutedUntil : existing.mutedUntil,
    level: (payload.level || existing.level || 'all') as ColonyNotificationPref['level'],
    suppressEveryone:
      payload.suppressEveryone !== undefined
        ? Boolean(payload.suppressEveryone)
        : existing.suppressEveryone,
    suppressRoles:
      payload.suppressRoles !== undefined ? Boolean(payload.suppressRoles) : existing.suppressRoles,
  };

  await kvSet(`colony_notifications_${userId}_${colonyId}`, normalized);
  if (app?.io && !isAnonId(userId)) {
    app.io.to(userId).emit('COMMUNITY_COLONY_NOTIFICATIONS_UPDATED', normalized);
  }
  return { success: true, ...normalized };
}

export async function shouldDeliverNotification(params: {
  ds: any;
  dbReady: boolean;
  targetUserId: string;
  type: string;
  channelId?: string | null;
  colonyId?: string | null;
  isMention?: boolean;
  isEveryone?: boolean;
  isRoleMention?: boolean;
  messageOwnerId?: string | null;
}): Promise<boolean> {
  const {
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
  } = params;

  const settings = await getUserNotificationSettings(ds, dbReady, targetUserId);

  if (type === 'reaction') {
    if (settings.notifyReactions === 'never') return false;
    if (
      settings.notifyReactions === 'my-messages' &&
      messageOwnerId &&
      messageOwnerId !== targetUserId
    ) {
      return false;
    }
  } else if (type === 'stream_started' && settings.notifyStreaming === false) {
    return false;
  } else if (type === 'friend_anniversary' && settings.notifyAnniversary === false) {
    return false;
  } else if (type === 'friend_online' && settings.notifyFriendsOnline === false) {
    return false;
  } else if (type === 'friend_profile_update' && settings.notifyProfileUpdates === false) {
    return false;
  }

  if (colonyId) {
    const colonyDefault = await resolveColonyDefaultNotifLevel(ds, dbReady, colonyId);
    const colPref = await getColonyNotificationPref(targetUserId, colonyId, colonyDefault);
    if (colPref.suppressEveryone && isEveryone && !isMention) return false;
    if (colPref.suppressRoles && isRoleMention && !isMention) return false;
    if (colPref.level === 'nothing') return false;
    if (colPref.level === 'mentions' && type === 'message' && !isMention) return false;
    if (colPref.isMuted && !isMention && type !== 'reply') return false;
  }

  if (channelId) {
    const chPref = await getChannelNotificationPref(ds, dbReady, targetUserId, channelId);
    if (chPref.level === 'nothing') return false;
    if (chPref.level === 'mentions' && type === 'message' && !isMention) return false;
    if (chPref.isMuted && !isMention && type !== 'reply') return false;
  }

  return true;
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

// ── AUDIT LOG ENGINE ────────────────────────────────────────────

export async function resolveActorIdentity(params: {
  req?: any;
  ds?: any;
  dbReady?: boolean;
  getDbUserProfile?: (ds: any, userId: string) => Promise<any>;
  getReqUserId?: (req: any) => string;
  fallbackName?: string;
}): Promise<AuditActorIdentity> {
  const { req, ds, getDbUserProfile, getReqUserId, fallbackName } = params;
  const principal = req?.principal || {};
  const userId =
    (getReqUserId ? getReqUserId(req) : null) ||
    principal?.id ||
    principal?.sub ||
    req?.user?.id ||
    null;

  const resolvedId = userId && !isAnonId(String(userId)) ? String(userId) : null;

  let profile: any = null;
  if (resolvedId && getDbUserProfile) {
    try {
      profile = await getDbUserProfile(ds, resolvedId);
    } catch {}
  }

  let kvProfile: any = null;
  let kvIdentityMeta: any = null;
  if (resolvedId) {
    kvProfile = await kvGet<any>(`user_profile_kv_${resolvedId}`, null);
    kvIdentityMeta = await kvGet<any>(`identity_meta_kv_${resolvedId}`, null);
  }

  const principalName =
    principal?.name ||
    [principal?.firstName, principal?.lastName].filter(Boolean).join(' ').trim() ||
    principal?.username ||
    (principal?.email ? String(principal.email).split('@')[0] : '');

  const cleanFallback =
    fallbackName && fallbackName !== 'Admin' && fallbackName !== 'Pengguna' ? fallbackName : '';

  const actorName =
    (kvIdentityMeta?.displayName && String(kvIdentityMeta.displayName).trim()) ||
    (profile?.name && String(profile.name).trim()) ||
    (kvProfile?.displayName && String(kvProfile.displayName).trim()) ||
    (kvProfile?.name && String(kvProfile.name).trim()) ||
    (principalName && String(principalName).trim()) ||
    cleanFallback ||
    fallbackName ||
    'Anggota Colony';

  const actorAvatar =
    profile?.avatar || kvProfile?.avatarUrl || principal?.imageUrl || null;

  return {
    actorId: resolvedId,
    actorName,
    actorAvatar,
  };
}

const HUB_FIELD_LABELS: Record<string, string> = {
  name: 'Nama Colony',
  description: 'Deskripsi',
  iconUrl: 'Ikon Colony',
  color: 'Warna Aksen',
  tags: 'Tag Komunitas',
  customInviteVanity: 'Tautan Undangan Khusus',
  isPublic: 'Visibilitas Publik',
  visibility: 'Visibilitas',
  verificationLevel: 'Tingkat Verifikasi',
  defaultNotificationLevel: 'Notifikasi Bawaan',
  afkTimeout: 'Batas Waktu AFK',
  afkChannelId: 'Channel AFK',
  systemChannelId: 'Channel Sistem',
  rulesChannelId: 'Channel Peraturan',
};

export function buildHubUpdateChanges(oldHub: any, patch: any): {
  changes: Array<{ field: string; label: string; oldValue: any; newValue: any }>;
  summaryFields: string[];
} {
  const changes: Array<{ field: string; label: string; oldValue: any; newValue: any }> = [];
  const base = oldHub || {};
  const next = patch || {};

  for (const key of Object.keys(HUB_FIELD_LABELS)) {
    if (next[key] === undefined) continue;
    const prevVal = base[key] ?? null;
    const nextVal = next[key] ?? null;
    if (JSON.stringify(prevVal) === JSON.stringify(nextVal)) continue;
    changes.push({
      field: key,
      label: HUB_FIELD_LABELS[key],
      oldValue: prevVal,
      newValue: nextVal,
    });
  }

  for (const extraKey of [
    'onboarding',
    'safetySettings',
    'serverTag',
    'accessSettings',
    'installedApps',
    'engagementSettings',
    'communitySettings',
  ]) {
    if (next[extraKey] !== undefined) {
      changes.push({
        field: extraKey,
        label: extraKey,
        oldValue: null,
        newValue: next[extraKey],
      });
    }
  }

  return {
    changes,
    summaryFields: changes.map((c) => c.label),
  };
}

export async function recordColonyAuditLog(params: {
  ds: any;
  dbReady: boolean;
  app?: any;
  memoryAuditLog: Record<string, any[]>;
  hubId: string;
  action: string;
  actorId?: string | null;
  actorName?: string | null;
  actorAvatar?: string | null;
  targetId?: string | null;
  targetName?: string | null;
  details?: any;
}) {
  const {
    ds,
    dbReady,
    app,
    memoryAuditLog,
    hubId,
    action,
    memoryAuditLog: memStore,
  } = params;

  const rawDetails =
    params.details && typeof params.details === 'object' ? { ...params.details } : {};
  const metaActorId = rawDetails._actorId || params.actorId || null;
  const metaActorAvatar = rawDetails._actorAvatar || params.actorAvatar || null;
  const metaTargetId = rawDetails._targetId || params.targetId || null;
  delete rawDetails._actorId;
  delete rawDetails._actorAvatar;
  delete rawDetails._targetId;

  const id = `aud_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`;
  const createdAt = new Date().toISOString();
  const entry = {
    id,
    hubId,
    action,
    actorId: metaActorId,
    actorName: params.actorName || 'Anggota Colony',
    actorAvatar: metaActorAvatar,
    targetId: metaTargetId,
    targetName: params.targetName || '',
    details: rawDetails,
    createdAt,
  };

  if (ds && dbReady) {
    try {
      await ds.query(
        `INSERT INTO anticeil_community_audit_log
          (id, hub_id, action, actor_id, actor_name, actor_avatar, target_id, target_name, details, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
        [
          id,
          hubId,
          action,
          metaActorId,
          entry.actorName,
          metaActorAvatar,
          metaTargetId,
          entry.targetName,
          JSON.stringify(rawDetails),
          createdAt,
        ]
      );
    } catch {
      try {
        await ds.query(
          'INSERT INTO anticeil_community_audit_log (id, hub_id, action, actor_name, target_name, details, created_at) VALUES ($1, $2, $3, $4, $5, $6, $7)',
          [id, hubId, action, entry.actorName, entry.targetName, JSON.stringify(rawDetails), createdAt]
        );
      } catch {}
    }
  }

  if (!memStore[hubId]) memStore[hubId] = [];
  memStore[hubId].unshift(entry);
  if (memStore[hubId].length > 200) memStore[hubId].pop();

  const kvKey = `colony_audit_log_${hubId}`;
  const existingKv = await kvGet<any[]>(kvKey, []);
  const nextKv = [entry, ...(Array.isArray(existingKv) ? existingKv : []).filter((e) => e?.id !== id)].slice(
    0,
    300
  );
  await kvSet(kvKey, nextKv);

  if (app?.io) {
    app.io.emit('COMMUNITY_AUDIT_LOG_ENTRY', entry);
  }
  return entry;
}

export async function queryColonyAuditLogs(params: {
  ds: any;
  dbReady: boolean;
  memoryAuditLog: Record<string, any[]>;
  memoryHubs?: any[];
  hubId: string;
  userId?: string;
  action?: string;
  q?: string;
  limit?: number;
  offset?: number;
}): Promise<{ items: any[]; total: number }> {
  const {
    ds,
    dbReady,
    memoryAuditLog,
    memoryHubs = [],
    hubId,
    userId,
    action,
    q,
    limit = 50,
    offset = 0,
  } = params;

  let isRoyalHub = false;
  let hubName = memoryHubs.find((h) => h?.id === hubId)?.name || null;

  if (ds && dbReady) {
    try {
      const hubRows = await ds.query(
        'SELECT name, tier FROM anticeil_community_hubs WHERE id = $1 LIMIT 1',
        [hubId]
      );
      if (hubRows?.[0]) {
        isRoyalHub = hubRows[0].tier === 'royal';
        if (!hubName && hubRows[0].name) hubName = hubRows[0].name;
      }
    } catch {}
  }

  const retentionDays = isRoyalHub ? 365 : 90;
  const cutoffIso = new Date(Date.now() - retentionDays * 86400 * 1000).toISOString();

  const merged = new Map<string, any>();

  if (ds && dbReady) {
    try {
      const rows = await ds.query(
        `SELECT * FROM anticeil_community_audit_log
         WHERE hub_id = $1 AND created_at >= $2
         ORDER BY created_at DESC LIMIT 300`,
        [hubId, cutoffIso]
      );
      for (const r of rows || []) {
        const mapped = {
          id: r.id,
          hubId: r.hub_id,
          action: r.action,
          actorId: r.actor_id || null,
          actorName: r.actor_name,
          actorAvatar: r.actor_avatar || null,
          targetId: r.target_id || null,
          targetName: r.target_name === hubId && hubName ? hubName : r.target_name,
          details: parseJsonSafe(r.details, {}),
          createdAt:
            r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
        };
        merged.set(mapped.id, mapped);
      }
    } catch {}
  }

  const kvEntries = await kvGet<any[]>(`colony_audit_log_${hubId}`, []);
  const memEntries = memoryAuditLog[hubId] || [];
  for (const raw of [...memEntries, ...(Array.isArray(kvEntries) ? kvEntries : [])]) {
    if (!raw?.id || merged.has(raw.id)) continue;
    const createdAt = raw.createdAt || new Date().toISOString();
    if (createdAt < cutoffIso) continue;
    merged.set(raw.id, {
      ...raw,
      targetName: raw.targetName === hubId && hubName ? hubName : raw.targetName,
      details: parseJsonSafe(raw.details, {}),
    });
  }

  let items = Array.from(merged.values()).sort(
    (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)
  );

  if (userId && userId !== 'all') {
    const uNeedle = String(userId).toLowerCase();
    items = items.filter(
      (item) =>
        String(item.actorId || '').toLowerCase() === uNeedle ||
        String(item.actorName || '').toLowerCase() === uNeedle
    );
  }

  if (action && action !== 'all') {
    const aNeedle = String(action).toLowerCase();
    items = items.filter((item) => {
      const act = String(item.action || '').toLowerCase();
      if (aNeedle === 'server') {
        return (
          act.includes('hub') ||
          act.includes('boost') ||
          act.includes('safety') ||
          act.includes('onboarding') ||
          act.includes('tag') ||
          act.includes('access') ||
          act.includes('engagement') ||
          act.includes('community') ||
          act.includes('template')
        );
      }
      if (aNeedle === 'roles') return act.includes('role') || act.includes('permission');
      if (aNeedle === 'moderation')
        return (
          act.includes('ban') ||
          act.includes('kick') ||
          act.includes('automod') ||
          act.includes('timeout') ||
          act.includes('warn') ||
          act.includes('safety') ||
          act.includes('raid') ||
          act.includes('pause') ||
          act.includes('prune') ||
          act.includes('report') ||
          act.includes('message_deleted')
        );
      if (aNeedle === 'channels') return act.includes('channel') || act.includes('pin');
      if (aNeedle === 'expressions')
        return act.includes('emoji') || act.includes('sticker') || act.includes('sound');
      if (aNeedle === 'invites') return act.includes('invite');
      if (aNeedle === 'webhooks') return act.includes('webhook');
      if (aNeedle === 'apps') return act.includes('app') || act.includes('integration');
      return act === aNeedle || act.includes(aNeedle);
    });
  }

  if (q && String(q).trim()) {
    const qNeedle = String(q).trim().toLowerCase();
    items = items.filter((item) => {
      const hay = [
        item.action,
        item.actorName,
        item.targetName,
        typeof item.details === 'string' ? item.details : JSON.stringify(item.details || {}),
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(qNeedle);
    });
  }

  const total = items.length;
  const safeOffset = Math.max(0, Number(offset) || 0);
  const safeLimit = Math.min(200, Math.max(1, Number(limit) || 50));
  return {
    items: items.slice(safeOffset, safeOffset + safeLimit),
    total,
  };
}
