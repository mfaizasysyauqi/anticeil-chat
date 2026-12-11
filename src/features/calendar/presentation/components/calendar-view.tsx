import React, { useState } from 'react';
import dayjs from 'dayjs';
import { ScrollArea } from '@/shared/ui/scroll-area';
import { cn } from '@/shared/utils/index';
import { CHANNEL_HORIZONTAL_PADDING, CHANNEL_VERTICAL_PADDING, LAYOUT_PAGE_SPACING } from '@/core/constants/layout';
import type { CalendarEvent, CalendarViewMode, CalendarFilterType } from '@/features/calendar/domain/entities/index';
import type { Colony, ColonyChannel } from '@/features/chat/domain/entities/chat-types';
import { useTranslation } from '@/core/i18n/index';
import { CalendarMonthGrid } from '@/features/calendar/presentation/components/calendar-month-grid';
import { CalendarScheduleDialog } from '@/features/calendar/presentation/components/calendar-schedule-dialog';
import { CalendarSelectedDayAgenda } from '@/features/calendar/presentation/components/calendar-selected-day-agenda';
import { CalendarAgendaList } from '@/features/calendar/presentation/components/calendar-agenda-list';
import { CalendarEditEventDialog } from '@/features/calendar/presentation/components/calendar-edit-event-dialog';
import { CalendarViewHeader } from '@/features/calendar/presentation/components/calendar-view-header';
import { useCalendarMonthDays } from '@/features/calendar/presentation/hooks/use-calendar-month-days';

export interface CalendarViewProps {
  events: CalendarEvent[];
  colonies: Colony[];
  channels: ColonyChannel[];
  currentUser?: any;
  requireAuth?: (action: () => void, title?: string, desc?: string) => void;
  onJoinChannel?: (channelId: string) => void;
  onOpenSidebar: () => void;
  onCreateEvent?: (event: Omit<CalendarEvent, 'id'>) => void;
  onUpdateEvent?: (id: string, updates: Partial<CalendarEvent>) => void;
  onDeleteEvent?: (id: string) => void;
  onNavigateToChannel?: (hubId: string, channelId: string) => void;
  horizontalPadding?: string;
  verticalPadding?: string;
}

export function CalendarView({
  events: initialEvents,
  colonies,
  channels,
  currentUser,
  requireAuth,
  onJoinChannel,
  onOpenSidebar,
  onCreateEvent,
  onUpdateEvent,
  onDeleteEvent,
  onNavigateToChannel,
  horizontalPadding = CHANNEL_HORIZONTAL_PADDING,
  verticalPadding = CHANNEL_VERTICAL_PADDING,
}: CalendarViewProps) {
  const { t } = useTranslation();
  const [currentDate, setCurrentDate] = useState(dayjs());
  const [selectedDate, setSelectedDate] = useState(dayjs());
  const [viewMode, setViewMode] = useState<CalendarViewMode>('month');
  const [filterType, setFilterType] = useState<CalendarFilterType>('all');
  const [isScheduleOpen, setIsScheduleOpen] = useState(false);

  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editType, setEditType] = useState<'meeting' | 'task' | 'activity'>('meeting');
  const [editDate, setEditDate] = useState('');
  const [editTime, setEditTime] = useState('14:00');

  const handleOpenSchedule = () => {
    if (!currentUser && requireAuth) {
      requireAuth(
        () => setIsScheduleOpen(true),
        t('Jadwalkan Meeting'),
        t('Masuk ke Anticeil untuk membuat dan menjadwalkan agenda meeting.'),
      );
      return;
    }
    setIsScheduleOpen(true);
  };

  const handleOpenEdit = (ev: CalendarEvent) => {
    if (!currentUser && requireAuth) {
      requireAuth(
        () => handleOpenEdit(ev),
        t('Edit Agenda'),
        t('Masuk ke Anticeil untuk mengubah acara kalender.'),
      );
      return;
    }
    setEditingEvent(ev);
    setEditTitle(ev.title || '');
    setEditDescription(ev.description || '');
    setEditType((ev.type as any) || 'meeting');
    const d = ev.startTime ? dayjs(ev.startTime) : dayjs();
    setEditDate(d.format('YYYY-MM-DD'));
    setEditTime(d.format('HH:mm'));
    setIsEditDialogOpen(true);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEvent || !editTitle.trim()) return;
    if (!currentUser && requireAuth) {
      requireAuth(
        () => handleSaveEdit(e),
        t('Ubah Agenda'),
        t('Masuk ke Anticeil untuk mengubah acara kalender.'),
      );
      return;
    }
    onUpdateEvent?.(editingEvent.id, {
      title: editTitle.trim(),
      description: editDescription.trim() || undefined,
      type: editType,
      startTime: `${editDate}T${editTime}:00`,
    });
    setIsEditDialogOpen(false);
    setEditingEvent(null);
  };

  const handleDelete = (id: string, title: string) => {
    if (!currentUser && requireAuth) {
      requireAuth(
        () => handleDelete(id, title),
        t('Hapus Agenda'),
        t('Masuk ke Anticeil untuk mengelola dan menghapus agenda kalender.'),
      );
      return;
    }
    if (window.confirm(`Hapus agenda "${title}"?`)) {
      onDeleteEvent?.(id);
    }
  };

  const handleJoinVoiceChannel = (channelId: string) => {
    if (!currentUser && requireAuth) {
      requireAuth(
        () => onJoinChannel?.(channelId),
        t('Gabung Saluran'),
        t('Masuk ke Anticeil untuk bergabung ke panggilan saluran.'),
      );
      return;
    }
    onJoinChannel?.(channelId);
  };

  const filteredEvents = initialEvents.filter((ev) => {
    if (filterType === 'all') return true;
    return ev.type === filterType;
  });

  const {
    days,
    selectedDateStr,
    selectedDayEvents,
    handlePrevMonth,
    handleNextMonth,
    handleToday,
  } = useCalendarMonthDays({
    currentDate,
    setCurrentDate,
    selectedDate,
    setSelectedDate,
    filteredEvents,
  });

  return (
    <div className="flex-1 flex flex-col h-full min-h-0 bg-background overflow-hidden select-none">
      <CalendarViewHeader
        viewMode={viewMode}
        setViewMode={setViewMode}
        filteredEvents={filteredEvents}
        currentDate={currentDate}
        handlePrevMonth={handlePrevMonth}
        handleNextMonth={handleNextMonth}
        handleToday={handleToday}
        filterType={filterType}
        setFilterType={setFilterType}
        handleOpenSchedule={handleOpenSchedule}
        onOpenSidebar={onOpenSidebar}
        horizontalPadding={horizontalPadding}
      />

      <ScrollArea
        className="flex-1 min-h-0"
        viewportClassName="[&>div]:!min-h-full lg:[&>div]:!h-full [&>div]:!flex [&>div]:!flex-col"
      >
        <div className={cn(LAYOUT_PAGE_SPACING.BODY_HORIZONTAL, verticalPadding, 'flex-1 flex flex-col min-h-0')}>
        {viewMode === 'month' ? (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-2.5 sm:gap-3 flex-1 min-h-0 lg:h-full">
            <CalendarMonthGrid
              days={days}
              selectedDateStr={selectedDateStr}
              filteredEvents={filteredEvents}
              onSelectDate={setSelectedDate}
            />

            <CalendarSelectedDayAgenda
              selectedDate={selectedDate}
              selectedDayEvents={selectedDayEvents}
              onJoinVoiceChannel={handleJoinVoiceChannel}
              onOpenEdit={handleOpenEdit}
              onDelete={handleDelete}
              hasUpdateHandler={Boolean(onUpdateEvent)}
              hasDeleteHandler={Boolean(onDeleteEvent)}
            />
          </div>
        ) : (
          <CalendarAgendaList
            filteredEvents={filteredEvents}
            onNavigateToChannel={onNavigateToChannel}
            onJoinChannel={onJoinChannel}
            onJoinVoiceChannel={handleJoinVoiceChannel}
            onOpenEdit={handleOpenEdit}
            onDelete={handleDelete}
            hasUpdateHandler={Boolean(onUpdateEvent)}
            hasDeleteHandler={Boolean(onDeleteEvent)}
          />
        )}
        </div>
      </ScrollArea>

      <CalendarScheduleDialog
        isOpen={isScheduleOpen}
        onOpenChange={setIsScheduleOpen}
        colonies={colonies}
        channels={channels}
        onCreateEvent={onCreateEvent}
      />

      <CalendarEditEventDialog
        isOpen={isEditDialogOpen}
        onOpenChange={setIsEditDialogOpen}
        editTitle={editTitle}
        setEditTitle={setEditTitle}
        editDescription={editDescription}
        setEditDescription={setEditDescription}
        editType={editType}
        setEditType={setEditType}
        editDate={editDate}
        setEditDate={setEditDate}
        editTime={editTime}
        setEditTime={setEditTime}
        onSubmit={handleSaveEdit}
      />
    </div>
  );
}
