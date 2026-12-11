import { kvGet, kvSet } from '../../../../core/infrastructure/db';
import { isAnonId, isMuteStillActive, parseJsonSafe } from './notifications-audit.shared';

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
