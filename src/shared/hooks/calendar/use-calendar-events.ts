import { useState, useEffect, useCallback } from 'react';
import { toast } from 'sonner';
import { eventBus } from '@/core/events/eventBus';
import { useTranslation } from '@/core/i18n/index';
import type { CalendarEvent } from '@/shared/contracts/calendar/index';
import { calendarApi } from '@/shared/api/calendar/calendar-api';
import { authenticationSession } from '@/shared/hooks/chat-init.shared';

export function useCalendarEvents(initialData: CalendarEvent[] = []) {
  const { t } = useTranslation();
  const [events, setEvents] = useState<CalendarEvent[]>(initialData);
  const [isLoading, setIsLoading] = useState(false);

  const fetchEvents = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await calendarApi.getCalendarEvents();
      if (Array.isArray(data)) {
        setEvents(data);
      }
    } catch {
      // Keep optimistic
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const load = () => {
      if (authenticationSession.hasSession()) {
        fetchEvents();
      }
    };
    load();
    const unsubscribeAuth = eventBus.on('auth:session-changed', load);

    // Listen to real-time channel & colony deletion to keep calendar events clean
    const handleChannelDeleted = (e: any) => {
      const deletedChannelId = e?.detail?.channelId;
      if (deletedChannelId) {
        setEvents((prev) => prev.filter((ev) => ev.channelId !== deletedChannelId));
      }
    };

    const handleColonyDeleted = (e: any) => {
      const deletedColonyId = e?.detail?.colonyId;
      if (deletedColonyId) {
        setEvents((prev) =>
          prev.filter(
            (ev) =>
              ev.hubId !== deletedColonyId &&
              (ev as any).colonyId !== deletedColonyId
          )
        );
      }
    };

    window.addEventListener('anticeil_channel_deleted', handleChannelDeleted);
    window.addEventListener('anticeil_colony_deleted', handleColonyDeleted);
    return () => {
      unsubscribeAuth();
      window.removeEventListener('anticeil_channel_deleted', handleChannelDeleted);
      window.removeEventListener('anticeil_colony_deleted', handleColonyDeleted);
    };
  }, [fetchEvents]);

  const handleCreateEvent = async (eventData: Partial<CalendarEvent>) => {
    try {
      const created = await calendarApi.createCalendarEvent(eventData);
      if (created && created.id) {
        setEvents((prev) => [created, ...prev]);
        toast.success(t('Jadwal "{{title}}" berhasil dibuat!', { title: created.title }));
        return created;
      }
    } catch {
      toast.error(t('Gagal membuat jadwal baru.'));
    }
    return null;
  };

  const handleUpdateEvent = async (id: string, updates: Partial<CalendarEvent>) => {
    try {
      const updated = await calendarApi.updateCalendarEvent(id, updates);
      setEvents((prev) => prev.map((e) => (e.id === id ? { ...e, ...updated } : e)));
      toast.success(t('Jadwal berhasil diperbarui!'));
      return updated;
    } catch {
      toast.error(t('Gagal memperbarui jadwal.'));
      return null;
    }
  };

  const handleDeleteEvent = async (id: string) => {
    setEvents((prev) => prev.filter((e) => e.id !== id));
    try {
      await calendarApi.deleteCalendarEvent(id);
      toast.success(t('Jadwal berhasil dihapus.'));
    } catch {
      // Ignored
    }
  };

  return {
    events,
    setEvents,
    isLoading,
    handleCreateEvent,
    handleUpdateEvent,
    handleDeleteEvent,
    refetch: fetchEvents,
  };
}
