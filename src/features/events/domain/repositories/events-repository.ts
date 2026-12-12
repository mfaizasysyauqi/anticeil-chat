import type { CalendarEvent } from '@/shared/contracts/calendar/index';

export interface EventsRepository {
  getEvents: () => Promise<CalendarEvent[]>;
  createEvent: (event: Partial<CalendarEvent>) => Promise<CalendarEvent>;
  updateEvent: (id: string, event: Partial<CalendarEvent>) => Promise<CalendarEvent>;
  deleteEvent: (id: string) => Promise<{ success: boolean; id: string }>;
}
