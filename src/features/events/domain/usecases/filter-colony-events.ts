import type { CalendarEvent } from '@/features/calendar/domain/entities/index';
import type { Colony } from '@/features/chat/domain/entities/chat-types';

export function filterColonyEvents(
  events: CalendarEvent[],
  activeColony: Colony | null,
): CalendarEvent[] {
  return events.filter((ev) => {
    if (!activeColony) return true;
    return (
      ev.colonyId === activeColony.id ||
      Boolean(ev.hubName && ev.hubName.toLowerCase() === activeColony.name.toLowerCase())
    );
  });
}
