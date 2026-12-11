import type { NotificationItem } from '@/features/notifications/domain/entities/notification';
import type { CallLogItem } from '@/features/calls/domain/entities';
import type { CalendarEvent } from '@/features/calendar/domain/entities';
import type { AssignmentItem } from '@/features/assignments/domain/entities/assignment';

export interface CallLogQuery {
  page?: number;
  limit?: number;
  date?: string;
}

export interface AssignmentQuery {
  channelId?: string;
  colonyId?: string;
}

export interface InboxRepository {
  getNotifications: (userId?: string) => Promise<NotificationItem[]>;
  markNotificationRead: (id: string) => Promise<{ success: boolean; id: string }>;
  markAllNotificationsRead: () => Promise<{ success: boolean }>;
  deleteNotification: (id: string) => Promise<{ success: boolean; id: string }>;
  clearNotifications: () => Promise<{ success: boolean }>;
  getCallLogs: (query?: CallLogQuery) => Promise<CallLogItem[]>;
  getCalendarEvents: () => Promise<CalendarEvent[]>;
  getAssignments: (query?: AssignmentQuery) => Promise<AssignmentItem[]>;
}
