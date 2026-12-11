import { Calendar as CalendarIcon, Video, CheckSquare, Clock, Sparkles, Users, Pencil, Trash2 } from 'lucide-react';
import dayjs from 'dayjs';
import { Button } from '@/shared/ui/button';
import { EmptyState } from '@/shared/ui/empty';
import { cn } from '@/shared/utils/index';
import { CommunityAvatar } from '@/features/chat/presentation/components/chat-avatar';
import type { CalendarEvent } from '@/features/calendar/domain/entities/index';
import { useTranslation } from '@/core/i18n/index';

export interface CalendarSelectedDayAgendaProps {
  selectedDate: dayjs.Dayjs;
  selectedDayEvents: CalendarEvent[];
  onJoinVoiceChannel: (channelId: string) => void;
  onOpenEdit: (ev: CalendarEvent) => void;
  onDelete: (id: string, title: string) => void;
  hasUpdateHandler: boolean;
  hasDeleteHandler: boolean;
}

export function CalendarSelectedDayAgenda({
  selectedDate,
  selectedDayEvents,
  onJoinVoiceChannel,
  onOpenEdit,
  onDelete,
  hasUpdateHandler,
  hasDeleteHandler,
}: CalendarSelectedDayAgendaProps) {
  const { t } = useTranslation();

  return (
    <div className="flex flex-col bg-card border border-border rounded-xl p-3 sm:p-4 shadow-xs lg:h-full min-h-0">
      <div className="flex items-center justify-between pb-3 border-b border-border shrink-0">
        <div>
          <h2 className="text-sm font-bold text-foreground">
            {selectedDate.format('dddd, D MMMM YYYY')}
          </h2>
          <p className="text-xs text-muted-foreground">
            {t('{{count}} jadwal tercatat', { count: selectedDayEvents.length })}
          </p>
        </div>
        {selectedDate.isSame(dayjs(), 'day') && (
          <span className="text-2xs font-semibold px-2 py-0.5 rounded-full bg-success/15 text-success-text border border-success/30">
            {t('Hari Ini')}
          </span>
        )}
      </div>

      <div
        className={cn(
          'flex-1 overflow-y-auto space-y-3 mt-3 pr-1 custom-scrollbar min-h-0',
          selectedDayEvents.length === 0 && 'flex items-center justify-center'
        )}
      >
        {selectedDayEvents.length === 0 ? (
          <EmptyState
            compact
            icon={<CalendarIcon className="w-6 h-6 stroke-[1.8] text-primary/80" />}
            title={t('Tidak ada jadwal pada tanggal ini')}
            description={t('Klik Jadwalkan Meeting untuk menambahkan jadwal baru.')}
          />
        ) : (
          selectedDayEvents.map((ev) => (
            <div
              key={ev.id}
              className="p-3 rounded-lg border border-border/80 bg-muted/30 hover:bg-muted/50 transition-all flex flex-col gap-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className={cn(
                      'size-7 rounded-md flex items-center justify-center shrink-0',
                      ev.type === 'meeting'
                        ? 'bg-info/15 text-info-text'
                        : ev.type === 'task'
                        ? 'bg-warning/15 text-warning-text'
                        : 'bg-accent-purple/15 text-accent-purple-text'
                    )}
                  >
                    {ev.type === 'meeting' ? (
                      <Video className="w-3.5 h-3.5" />
                    ) : ev.type === 'task' ? (
                      <CheckSquare className="w-3.5 h-3.5" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5" />
                    )}
                  </span>
                  <div>
                    <h3 className="text-xs font-bold text-foreground line-clamp-1">
                      {ev.title}
                    </h3>
                    <div className="flex items-center gap-1.5 text-2xs text-muted-foreground mt-0.5">
                      <Clock className="w-3 h-3" />
                      <span>{dayjs(ev.startTime).format('HH:mm')} WIB</span>
                      {ev.hubName && (
                        <>
                          <span>•</span>
                          <span className="truncate max-w-[120px]">{ev.hubName}</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {ev.type === 'meeting' && ev.channelId && (
                    <Button
                      size="sm"
                      onClick={() => onJoinVoiceChannel(ev.channelId!)}
                      className="h-7 px-2.5 text-xs font-semibold bg-success-solid hover:bg-success-solid/90 text-success-foreground shrink-0 cursor-pointer shadow-xs"
                    >
                      {t('Gabung Call')}
                    </Button>
                  )}
                  {hasUpdateHandler && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => onOpenEdit(ev)}
                      className="h-7 w-7 p-0 text-xs text-muted-foreground hover:text-foreground cursor-pointer"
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
                      className="h-7 w-7 p-0 text-xs text-destructive-text hover:text-destructive-text hover:border-destructive/50 cursor-pointer"
                      title={t('Hapus Agenda')}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  )}
                </div>
              </div>

              {ev.description && (
                <p className="text-xs text-muted-foreground/90 bg-background/50 p-2 rounded border border-border/40">
                  {ev.description}
                </p>
              )}

              {ev.attendees && ev.attendees.length > 0 && (
                <div className="flex items-center gap-2 pt-1 border-t border-border/40 text-2xs text-muted-foreground">
                  <Users className="w-3 h-3" />
                  <span>{t('Peserta:')}</span>
                  <div className="flex -space-x-1.5 overflow-hidden">
                    {ev.attendees.map((att) => (
                      <CommunityAvatar
                        key={att.id}
                        name={att.name}
                        imageUrl={att.avatar}
                        size={20}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
