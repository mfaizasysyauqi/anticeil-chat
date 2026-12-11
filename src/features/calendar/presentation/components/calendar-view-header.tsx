import { ChevronLeft, ChevronRight, Plus, Filter, Check } from 'lucide-react';
import type dayjs from 'dayjs';
import { Button } from '@/shared/ui/button';
import { TopBarActionButton, TopBarIconButton } from '@/shared/ui/top-bar-action-button';
import { SidebarNavToggle } from '@/shared/ui/sidebar-nav-toggle';
import { Separator } from '@/shared/ui/separator';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu';
import { cn } from '@/shared/utils/index';
import type { CalendarEvent, CalendarViewMode, CalendarFilterType } from '@/features/calendar/domain/entities/index';
import { useTranslation } from '@/core/i18n/index';

export interface CalendarViewHeaderProps {
  viewMode: CalendarViewMode;
  setViewMode: (mode: CalendarViewMode) => void;
  filteredEvents: CalendarEvent[];
  currentDate: dayjs.Dayjs;
  handlePrevMonth: () => void;
  handleNextMonth: () => void;
  handleToday: () => void;
  filterType: CalendarFilterType;
  setFilterType: (type: CalendarFilterType) => void;
  handleOpenSchedule: () => void;
  onOpenSidebar: () => void;
  horizontalPadding: string;
}

export function CalendarViewHeader({
  viewMode,
  setViewMode,
  filteredEvents,
  currentDate,
  handlePrevMonth,
  handleNextMonth,
  handleToday,
  filterType,
  setFilterType,
  handleOpenSchedule,
  onOpenSidebar,
  horizontalPadding,
}: CalendarViewHeaderProps) {
  const { t } = useTranslation();

  return (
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
  );
}
