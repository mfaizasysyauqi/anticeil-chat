import { Calendar, ListTodo, Clock } from 'lucide-react';
import dayjs from 'dayjs';
import { ScrollArea } from '@/shared/ui/scroll-area';
import { CalendarEvent } from '@/shared/contracts/calendar/index';;
import { AssignmentItem } from '@/shared/contracts/assignments/assignment';;
import { useTranslation } from '@/core/i18n/index';
import { cn } from '@/shared/utils/index';

export interface InboxScheduledTabProps {
  calendarEvents: CalendarEvent[];
  assignments: AssignmentItem[];
  isTaskCompleted: (assignment: AssignmentItem) => boolean;
}

export function InboxScheduledTab({ calendarEvents, assignments, isTaskCompleted }: InboxScheduledTabProps) {
  const { t } = useTranslation();
  return (
    <ScrollArea className="flex-1 h-full">
      {calendarEvents.length === 0 && assignments.length === 0 ? (
        <div className="py-16 px-4 flex flex-col items-center justify-center text-center">
          <div className="size-12 rounded-2xl bg-warning/10 border border-warning/20 flex items-center justify-center text-warning-text mb-3 shadow-2xs">
            <Calendar className="w-6 h-6 stroke-[2]" />
          </div>
          <h3 className="text-sm font-bold text-foreground">{t('Tidak Ada Jadwal Tertunda')}</h3>
          <p className="text-xs text-muted-foreground mt-1 max-w-xs leading-relaxed">
            {t('Semua tugas dan agenda operasional komunitas telah selesai.')}
          </p>
        </div>
      ) : (
        <div className="p-2 space-y-3">
          {calendarEvents.length > 0 && (
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 px-1 text-2xs font-bold text-muted-foreground uppercase tracking-wider">
                <Calendar className="w-3.5 h-3.5 text-primary" />
                <span>{t('Agenda Mendatang')} ({calendarEvents.length})</span>
              </div>
              {calendarEvents.slice(0, 5).map((ev) => (
                <div
                  key={ev.id}
                  className="p-2.5 rounded-xl bg-card border border-border/50 flex items-center justify-between gap-2 shadow-2xs"
                >
                  <div className="min-w-0">
                    <span className="text-xs font-semibold text-foreground truncate block">
                      {ev.title}
                    </span>
                    <div className="flex items-center gap-1.5 text-xss text-muted-foreground mt-0.5">
                      <Clock className="w-3 h-3 text-primary" />
                      <span>{dayjs(ev.startTime).format('DD MMM, HH:mm')}</span>
                      {ev.channelName && (
                        <>
                          <span>•</span>
                          <span>#{ev.channelName}</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {assignments.length > 0 && (
            <div className="space-y-1.5 pt-1">
              <div className="flex items-center gap-1.5 px-1 text-2xs font-bold text-muted-foreground uppercase tracking-wider">
                <ListTodo className="w-3.5 h-3.5 text-success-text" />
                <span>{t('Tugas Saya')} ({assignments.length})</span>
              </div>
              {assignments.slice(0, 5).map((asg) => {
                const isDone = isTaskCompleted(asg);
                return (
                  <div
                    key={asg.id}
                    className="p-2.5 rounded-xl bg-card border border-border/50 flex items-center justify-between gap-2 shadow-2xs"
                  >
                    <div className="min-w-0">
                      <span
                        className={cn(
                          'text-xs font-semibold truncate block',
                          isDone ? 'line-through text-muted-foreground' : 'text-foreground'
                        )}
                      >
                        {asg.title}
                      </span>
                      {asg.dueDate && (
                        <span className="text-xss text-muted-foreground block mt-0.5">
                          {t('Tenggat')}: {dayjs(asg.dueDate).format('DD MMM YYYY')}
                        </span>
                      )}
                    </div>

                    <span
                      className={cn(
                        'text-[9px] font-bold px-1.5 py-0.5 rounded-[4px] uppercase tracking-wider shrink-0',
                        isDone
                          ? 'bg-success/10 text-success-text border border-success/20'
                          : 'bg-muted text-muted-foreground border border-border'
                      )}
                    >
                      {isDone ? t('Selesai') : t('Tertunda')}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </ScrollArea>
  );
}
