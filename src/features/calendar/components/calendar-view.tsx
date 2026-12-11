import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, Filter, Check } from 'lucide-react';
import dayjs from 'dayjs';
import { Button } from '@/shared/ui/button';
import { ScrollArea } from '@/shared/ui/scroll-area';
import { TopBarActionButton, TopBarIconButton } from '@/shared/ui/top-bar-action-button';
import { SidebarNavToggle } from '@/shared/ui/sidebar-nav-toggle';
import { Separator } from '@/shared/ui/separator';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu';
import { cn } from '@/shared/utils';
import { CHANNEL_HORIZONTAL_PADDING, CHANNEL_VERTICAL_PADDING, LAYOUT_PAGE_SPACING } from '@/lib/layout-constants';
import type { CalendarEvent, CalendarViewMode, CalendarFilterType } from '../types';
import type { Colony, ColonyChannel } from '@/chat/chat-types';
import { useTranslation } from '@/core/i18n';
import { CalendarMonthGrid } from './calendar-month-grid';
import { CalendarScheduleDialog } from './calendar-schedule-dialog';
import { CalendarSelectedDayAgenda } from './calendar-selected-day-agenda';
import { CalendarAgendaList } from './calendar-agenda-list';
import { CalendarEditEventDialog } from './calendar-edit-event-dialog';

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

  const startOfMonth = currentDate.startOf('month');
  const daysInMonth = currentDate.daysInMonth();
  const startDayOfWeek = (startOfMonth.day() + 6) % 7;

  const days: Array<{ dayNumber: number; dateStr: string; isCurrentMonth: boolean }> = [];

  const prevMonth = currentDate.subtract(1, 'month');
  const prevMonthDays = prevMonth.daysInMonth();
  for (let i = startDayOfWeek - 1; i >= 0; i--) {
    const d = prevMonthDays - i;
    days.push({
      dayNumber: d,
      dateStr: prevMonth.date(d).format('YYYY-MM-DD'),
      isCurrentMonth: false,
    });
  }

  for (let d = 1; d <= daysInMonth; d++) {
    days.push({
      dayNumber: d,
      dateStr: currentDate.date(d).format('YYYY-MM-DD'),
      isCurrentMonth: true,
    });
  }

  const remainingDays = (7 - (days.length % 7)) % 7;
  const nextMonth = currentDate.add(1, 'month');
  for (let d = 1; d <= remainingDays; d++) {
    days.push({
      dayNumber: d,
      dateStr: nextMonth.date(d).format('YYYY-MM-DD'),
      isCurrentMonth: false,
    });
  }

  const selectedDateStr = selectedDate.format('YYYY-MM-DD');
  const selectedDayEvents = filteredEvents.filter((ev) =>
    ev.startTime.startsWith(selectedDateStr)
  );

  const handlePrevMonth = () => setCurrentDate((prev) => prev.subtract(1, 'month'));
  const handleNextMonth = () => setCurrentDate((prev) => prev.add(1, 'month'));
  const handleToday = () => {
    const now = dayjs();
    setCurrentDate(now);
    setSelectedDate(now);
  };

  return (
    <div className="flex-1 flex flex-col h-full min-h-0 bg-background overflow-hidden select-none">
      <div
        className={cn(
          'sticky top-0 z-20 h-12 border-b border-sidebar-border flex items-center justify-between shrink-0 bg-background gap-2 overflow-hidden',
          horizontalPadding
        )}
      >
        <SidebarNavToggle onClick={onOpenSidebar} />

        <div className="flex-1 min-w-0 flex items-center gap-1.5 sm:gap-2 overflow-x-auto scrollbar-none">

          <div className="flex items-center gap-1 shrink-0">
            <button
              onClick={() => setViewMode('month')}
              className={cn(
                'px-2.5 py-1 rounded-[4px] text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5',
                viewMode === 'month'
                  ? 'bg-accent text-accent-foreground shadow-2xs font-bold'
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground'
              )}
            >
              <span>{t('Bulan')}</span>
            </button>

            <button
              onClick={() => setViewMode('agenda')}
              className={cn(
                'px-2.5 py-1 rounded-[4px] text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5',
                viewMode === 'agenda'
                  ? 'bg-accent text-accent-foreground shadow-2xs font-bold'
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground'
              )}
            >
              <span>{t('Agenda')}</span>
              {filteredEvents.length > 0 && (
                <span className="text-xss text-muted-foreground/70">({filteredEvents.length})</span>
              )}
            </button>
          </div>

          {viewMode === 'month' && (
            <>
              <Separator orientation="vertical" className="h-4 mx-1 shrink-0" />
              <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  onClick={handlePrevMonth}
                  className="h-6 w-6 p-0 text-muted-foreground hover:text-foreground hover:bg-muted"
                  title={t('Bulan Sebelumnya')}
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </Button>
                <span className="text-xs font-bold text-foreground px-1 whitespace-nowrap">
                  {currentDate.format('MMM YYYY')}
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  onClick={handleNextMonth}
                  className="h-6 w-6 p-0 text-muted-foreground hover:text-foreground hover:bg-muted"
                  title={t('Bulan Berikutnya')}
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  onClick={handleToday}
                  className="hidden sm:inline-flex text-2xs font-semibold text-muted-foreground hover:text-foreground px-1.5 py-0.5 h-6 rounded hover:bg-muted ml-0.5"
                >
                  {t('Hari Ini')}
                </Button>
              </div>
            </>
          )}
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <TopBarIconButton
                active={filterType !== 'all'}
                title={filterType === 'all' ? t('Filter Jadwal: Semua') : t('Filter: {{type}}', { type: t(filterType) })}
                aria-label={t('Filter Jadwal')}
              >
                <Filter className="w-3.5 h-3.5" />
                {filterType !== 'all' && (
                  <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-primary" />
                )}
              </TopBarIconButton>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-36">
              {[
                { id: 'all', label: t('Semua') },
                { id: 'meeting', label: t('Meeting') },
                { id: 'task', label: t('Tugas') },
                { id: 'activity', label: t('Aktivitas') },
              ].map((pill) => (
                <DropdownMenuItem
                  key={pill.id}
                  onClick={() => setFilterType(pill.id as any)}
                  className={cn(
                    'flex items-center justify-between text-xs',
                    filterType === pill.id && 'font-bold text-primary bg-primary/10'
                  )}
                >
                  <span>{pill.label}</span>
                  {filterType === pill.id && <Check className="w-3.5 h-3.5 text-primary stroke-[2.5]" />}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

          <TopBarActionButton
            onClick={handleOpenSchedule}
            icon={<Plus className="w-3.5 h-3.5 stroke-[2.5]" />}
            label={t('Jadwalkan Meeting')}
            shortLabel={t('Meeting')}
            iconOnlyTablet={true}
            title={t('Jadwalkan Meeting')}
            aria-label={t('Jadwalkan Meeting')}
          />
        </div>
      </div>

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
