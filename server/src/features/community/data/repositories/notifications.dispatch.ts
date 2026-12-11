import crypto from 'crypto';
import { kvGet, kvSet } from '../../../../core/infrastructure/db';
import { shouldDeliverNotification } from './notification-preferences.service';
import { isAnonId, VALID_ID } from './notifications-audit.shared';
import { NotificationItemRecord } from './notifications.records';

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
