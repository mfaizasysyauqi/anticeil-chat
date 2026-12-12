import { calendarApi } from '@/shared/api/calendar/calendar-api';
import type { CalendarRepository } from '../../domain/repositories/calendar-repository';

export const calendarRepository: CalendarRepository = {
  getCalendarEvents: () => calendarApi.getCalendarEvents(),
  createCalendarEvent: (event) => calendarApi.createCalendarEvent(event),
  updateCalendarEvent: (id, event) => calendarApi.updateCalendarEvent(id, event),
  deleteCalendarEvent: (id) => calendarApi.deleteCalendarEvent(id),
};
