import type { NotificationItem } from '@/shared/contracts/notifications/notification';

interface BelongsToUserParams {
  notification: NotificationItem;
  resolvedUserId?: string;
}

export function belongsToUser({ notification, resolvedUserId }: BelongsToUserParams): boolean {
  if (!resolvedUserId) return false;
  if (notification.actorId && notification.actorId === resolvedUserId) return false;
  const targets =
    notification.targetUserIds ||
    (notification.targetUserId ? [notification.targetUserId] : []);
  if (targets.length > 0) return targets.includes(resolvedUserId);
  return true;
}

export function countUnread(notifications: NotificationItem[]): number {
  return notifications.filter((n) => !n.isRead).length;
}

export type { BelongsToUserParams };

