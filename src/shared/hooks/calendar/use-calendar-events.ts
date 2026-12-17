import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { eventBus } from '@/core/events/eventBus';
import { useTranslation } from '@/core/i18n/index';
import type { CalendarEvent } from '@/shared/contracts/calendar/index';
import { calendarApi } from '@/shared/api/calendar/calendar-api';
import { authenticationSession } from '@/shared/hooks/chat-init.shared';

const CALENDAR_KEY = ['calendar-events'] as const;

export function useCalendarEvents(initialData: CalendarEvent[] = []) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: CALENDAR_KEY,
    queryFn: async () => {
      const data = await calendarApi.getCalendarEvents();
      return Array.isArray(data) ? data : [];
    },
    enabled: authenticationSession.hasSession(),
    initialData: initialData.length > 0 ? initialData : undefined,
  });

  const { refetch } = query;

  useEffect(() => {
    const load = () => {
      if (authenticationSession.hasSession()) void refetch();
    };
    return eventBus.on('auth:session-changed', load);
  }, [refetch]);

  const setEvents = (
    updater: CalendarEvent[] | ((prev: CalendarEvent[]) => CalendarEvent[]),
  ): void => {
    queryClient.setQueryData<CalendarEvent[]>(CALENDAR_KEY, (prev) => {
      const current = prev ?? [];
      return typeof updater === 'function' ? updater(current) : updater;
    });
  };

  const createMutation = useMutation({
    mutationFn: (eventData: Partial<CalendarEvent>) =>
      calendarApi.createCalendarEvent(eventData),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, updates }: { id: string; updates: Partial<CalendarEvent> }) =>
      calendarApi.updateCalendarEvent(id, updates),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => calendarApi.deleteCalendarEvent(id),
  });

  useEffect(() => {
    // Listen to real-time channel & colony deletion to keep calendar events clean
    const updateEvents = (updater: (prev: CalendarEvent[]) => CalendarEvent[]) => {
      queryClient.setQueryData<CalendarEvent[]>(CALENDAR_KEY, (prev) => updater(prev ?? []));
    };

    const handleChannelDeleted = (e: any) => {
      const deletedChannelId = e?.detail?.channelId;
      if (deletedChannelId) {
        updateEvents((prev) => prev.filter((ev) => ev.channelId !== deletedChannelId));
      }
    };

    const handleColonyDeleted = (e: any) => {
      const deletedColonyId = e?.detail?.colonyId;
      if (deletedColonyId) {
        updateEvents((prev) =>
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
      window.removeEventListener('anticeil_channel_deleted', handleChannelDeleted);
      window.removeEventListener('anticeil_colony_deleted', handleColonyDeleted);
    };
  }, [queryClient]);

  const handleCreateEvent = async (eventData: Partial<CalendarEvent>) => {
    try {
      const created = await createMutation.mutateAsync(eventData);
      if (created && created.id) {
        setEvents((prev) => [created, ...prev.filter((e) => e.id !== created.id)]);
        toast.success(t('Jadwal "{{title}}" berhasil dibuat!', { title: created.title }));
        return created;
      }
    } catch {
      toast.error(t('Gagal membuat jadwal baru.'));
    }
    return null;
  };

  const handleUpdateEvent = async (id: string, updates: Partial<CalendarEvent>) => {
    setEvents((prev) => prev.map((e) => (e.id === id ? { ...e, ...updates } : e)));
    try {
      const updated = await updateMutation.mutateAsync({ id, updates });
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
      await deleteMutation.mutateAsync(id);
      toast.success(t('Jadwal berhasil dihapus.'));
    } catch {
      // Ignored
    }
  };

  return {
    events: query.data ?? [],
    setEvents,
    isLoading: query.isLoading,
    handleCreateEvent,
    handleUpdateEvent,
    handleDeleteEvent,
    refetch: query.refetch,
  };
}
