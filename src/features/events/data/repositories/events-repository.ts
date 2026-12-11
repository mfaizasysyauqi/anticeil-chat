import { calendarApi } from '@/features/calendar/data/datasources/calendar-api';
import type { EventsRepository } from '../../domain/repositories/events-repository';

export const eventsRepository: EventsRepository = {
  getEvents: () => calendarApi.getCalendarEvents(),
  createEvent: (event) => calendarApi.createCalendarEvent(event),
  updateEvent: (id, event) => calendarApi.updateCalendarEvent(id, event),
  deleteEvent: (id) => calendarApi.deleteCalendarEvent(id),
};
