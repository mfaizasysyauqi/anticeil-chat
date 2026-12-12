interface NotificationReadState {
  isRead: boolean;
}

export function countUnreadNotifications(notifications: NotificationReadState[]): number {
  return notifications.filter((notification) => !notification.isRead).length;
}

export type { NotificationReadState };
