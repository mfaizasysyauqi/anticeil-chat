interface MentionNotificationState {
  type: string;
  isRead: boolean;
}

export function countUnreadMentions(notifications: MentionNotificationState[]): number {
  return notifications.filter(
    (notification) => notification.type === 'mention' && !notification.isRead,
  ).length;
}

export type { MentionNotificationState };
