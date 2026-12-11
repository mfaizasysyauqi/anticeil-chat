import type { CalendarEvent } from '../entities/index';

export interface CalendarRepository {
  getCalendarEvents: () => Promise<CalendarEvent[]>;
  createCalendarEvent: (event: Partial<CalendarEvent>) => Promise<CalendarEvent>;
  updateCalendarEvent: (id: string, event: Partial<CalendarEvent>) => Promise<CalendarEvent>;
  deleteCalendarEvent: (id: string) => Promise<{ success: boolean; id: string }>;
}
