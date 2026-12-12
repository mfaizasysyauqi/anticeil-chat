import { CHANNEL_HORIZONTAL_PADDING } from '@/core/constants/layout';
import { CalendarView } from '@/shared/ui/calendar/calendar-view';
import type { ChatHomeViewsProps } from '@/features/chat/presentation/components/main-view/chat-home-views-props';

export function ChatHomeCalendarView({
  props,
  onOpenNav,
}: {
  props: ChatHomeViewsProps;
  onOpenNav: () => void;
}) {
  const {
    calendarEvents,
    colonies,
    channels,
    currentUser,
    requireAuth,
    setActiveColonyId,
    setActiveChannelId,
    setActiveCallChannelId,
    createCalendarEvent,
    updateCalendarEvent,
    deleteCalendarEvent,
    t,
  } = props;

  return (
    <CalendarView
      events={calendarEvents}
      colonies={colonies}
      channels={channels}
      currentUser={currentUser}
      requireAuth={requireAuth}
      onJoinChannel={(channelId) => {
        const targetChannel = channels.find((c) => c.id === channelId);
        if (targetChannel?.colonyId) {
          setActiveColonyId(targetChannel.colonyId);
        }
        setActiveChannelId(channelId);
        setActiveCallChannelId(channelId);
      }}
      onNavigateToChannel={(hubId, channelId) => {
        if (hubId && hubId !== 'anticeil') {
          setActiveColonyId(hubId);
        }
        setActiveChannelId(channelId);
      }}
      onOpenSidebar={onOpenNav}
      onCreateEvent={(event) => {
        if (!currentUser && requireAuth) {
          requireAuth(
            () => createCalendarEvent(event),
            t('Buat Agenda'),
            t('Masuk ke Anticeil untuk membuat acara dan agenda kalender.'),
          );
          return;
        }
        createCalendarEvent(event);
      }}
      onUpdateEvent={(id, event) => {
        if (!currentUser && requireAuth) {
          requireAuth(
            () => updateCalendarEvent?.(id, event),
            t('Ubah Agenda'),
            t('Masuk ke Anticeil untuk mengubah acara kalender.'),
          );
          return;
        }
        updateCalendarEvent?.(id, event);
      }}
      onDeleteEvent={(id) => {
        if (!currentUser && requireAuth) {
          requireAuth(
            () => deleteCalendarEvent?.(id),
            t('Hapus Agenda'),
            t('Masuk ke Anticeil untuk mengelola acara kalender.'),
          );
          return;
        }
        deleteCalendarEvent?.(id);
      }}
      horizontalPadding={CHANNEL_HORIZONTAL_PADDING}
    />
  );
}
