import { parseJsonSafe } from './notifications-audit.shared';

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

export function mapNotificationRow(r: any, resolvedTargetIds?: string[]): NotificationItemRecord {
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
