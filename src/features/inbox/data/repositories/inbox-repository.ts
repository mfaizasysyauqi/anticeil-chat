import { assignmentsDatasource } from '@/features/assignments/data/datasources/assignments-datasource';
import { calendarApi } from '@/features/calendar/data/datasources/calendar-api';
import { callsApi } from '@/features/calls/data/datasources/calls-api';
import { notificationsDatasource } from '@/features/notifications/data/datasources/notifications-datasource';
import type { InboxRepository } from '../../domain/repositories/inbox-repository';

export const inboxRepository: InboxRepository = {
  getNotifications: (userId) => notificationsDatasource.getNotifications(userId),
  markNotificationRead: (id) => notificationsDatasource.markAsRead(id),
  markAllNotificationsRead: () => notificationsDatasource.markAllAsRead(),
  deleteNotification: (id) => notificationsDatasource.deleteNotification(id),
  clearNotifications: () => notificationsDatasource.clearAllNotifications(),
  getCallLogs: ({ page, limit, date } = {}) => callsApi.getCallLogs({ page, limit, date }),
  getCalendarEvents: () => calendarApi.getCalendarEvents(),
  getAssignments: ({ channelId, colonyId } = {}) =>
    assignmentsDatasource.getAssignments(channelId, colonyId),
};
