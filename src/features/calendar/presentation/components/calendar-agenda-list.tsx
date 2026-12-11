import { Calendar as CalendarIcon, Video, CheckSquare, Compass, Pencil, Trash2, ExternalLink } from 'lucide-react';
import dayjs from 'dayjs';
import { Button } from '@/shared/ui/button';
import { EmptyState } from '@/shared/ui/empty';
import { PageSectionHeader } from '@/shared/ui/page-section-header';
import { cn } from '@/shared/utils/index';
import type { CalendarEvent } from '@/features/calendar/domain/entities/index';
import { useTranslation } from '@/core/i18n/index';

export interface CalendarAgendaListProps {
  filteredEvents: CalendarEvent[];
  onNavigateToChannel?: (hubId: string, channelId: string) => void;
  onJoinChannel?: (channelId: string) => void;
  onJoinVoiceChannel: (channelId: string) => void;
  onOpenEdit: (ev: CalendarEvent) => void;
  onDelete: (id: string, title: string) => void;
  hasUpdateHandler: boolean;
  hasDeleteHandler: boolean;
}

export function CalendarAgendaList({
  filteredEvents,
  onNavigateToChannel,
  onJoinChannel,
  onJoinVoiceChannel,
  onOpenEdit,
  onDelete,
  hasUpdateHandler,
  hasDeleteHandler,
}: CalendarAgendaListProps) {
  const { t } = useTranslation();

  return (
    <div className="w-full space-y-4">
      <PageSectionHeader
        icon={CalendarIcon}
        title={t('Semua Agenda Mendatang')}
        count={filteredEvents.length}
      />

      <div className="space-y-3">
        {filteredEvents.length === 0 ? (
          <EmptyState
            icon={<CalendarIcon className="w-8 h-8 stroke-[1.8] text-primary/80" />}
            title={t('Belum ada agenda meeting atau tugas')}
            description={t('Jadwalkan rapat komunitas atau buat tugas di Kanban channel.')}
          />
        ) : (
          filteredEvents.map((ev) => (
            <div
              key={ev.id}
              className="p-4 rounded-xl border border-border bg-card hover:border-primary/50 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs"
            >
              <div className="flex items-start gap-3">
                <div
                  className={cn(
                    'size-10 rounded-lg flex items-center justify-center shrink-0 mt-0.5',
                    ev.type === 'meeting'
                      ? 'bg-info/15 text-info-text'
                      : ev.type === 'task'
                      ? 'bg-warning/15 text-warning-text'
                      : 'bg-accent-purple/15 text-accent-purple-text'
                  )}
                >
                  {ev.type === 'meeting' ? (
                    <Video className="w-5 h-5" />
                  ) : ev.type === 'task' ? (
                    <CheckSquare className="w-5 h-5" />
                  ) : (
                    <Compass className="w-5 h-5" />
                  )}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold text-foreground">{ev.title}</h3>
                    <span
                      className={cn(
                        'text-xss font-semibold px-2 py-0.5 rounded-full uppercase tracking-wider',
                        ev.type === 'meeting'
                          ? 'bg-info/15 text-info-text'
                          : ev.type === 'task'
                          ? 'bg-warning/15 text-warning-text'
                          : 'bg-accent-purple/15 text-accent-purple-text'
                      )}
                    >
                      {ev.type}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground mt-1">
                    <span className="font-medium text-foreground">
                      {dayjs(ev.startTime).format('dddd, D MMMM YYYY - HH:mm')} WIB
                    </span>
                    {ev.hubName && (
                      <>
                        <span>•</span>
                        <span>{ev.hubName}</span>
                      </>
                    )}
                    {ev.channelName && (
                      <>
                        <span>•</span>
                        <span className="font-medium">#{ev.channelName}</span>
                      </>
                    )}
                  </div>
                  {ev.description && (
                    <p className="text-xs text-muted-foreground mt-2 line-clamp-2">
                      {ev.description}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {ev.channelId && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      const targetColonyId = ev.colonyId || ev.hubId;
                      if (onNavigateToChannel && targetColonyId) {
                        onNavigateToChannel(targetColonyId, ev.channelId!);
                      } else if (onJoinChannel) {
                        onJoinChannel(ev.channelId!);
                      }
                    }}
                    className="h-8 px-2.5 text-xs text-muted-foreground hover:text-foreground hover:border-primary/50 cursor-pointer"
                    title={t('Buka Saluran')}
                  >
                    <ExternalLink className="w-3.5 h-3.5 mr-1.5" />
                    <span>{t('Buka Saluran')}</span>
                  </Button>
                )}

                {ev.type === 'meeting' && ev.channelId && (
                  <Button
                    size="sm"
                    onClick={() => onJoinVoiceChannel(ev.channelId!)}
                    className="h-8 px-3 text-xs font-semibold bg-success-solid hover:bg-success-solid/90 text-success-foreground shrink-0 cursor-pointer shadow-xs"
                  >
                    <Video className="w-3.5 h-3.5 mr-1.5" />
                    {t('Gabung Call')}
                  </Button>
                )}
                {hasUpdateHandler && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => onOpenEdit(ev)}
                    className="h-8 px-2.5 text-xs text-muted-foreground hover:text-foreground cursor-pointer"
                    title={t('Edit Agenda')}
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </Button>
                )}
                {hasDeleteHandler && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => onDelete(ev.id, ev.title)}
                    className="h-8 px-2.5 text-xs text-destructive-text hover:text-destructive-text hover:border-destructive/50 cursor-pointer"
                    title={t('Hapus Agenda')}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
