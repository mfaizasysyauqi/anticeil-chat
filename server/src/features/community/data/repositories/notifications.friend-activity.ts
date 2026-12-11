import { sharedMemoryKv } from '../../../../core/infrastructure/db';
import { getUserPrivacyAndActivitySettings } from '../../../users/data/repositories/permissions.service';
import { isAnonId } from './notifications-audit.shared';
import { dispatchUserNotifications } from './notifications.dispatch';
import { NotificationItemRecord } from './notifications.records';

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
