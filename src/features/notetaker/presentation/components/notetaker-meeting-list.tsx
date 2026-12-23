import { Loader2, Mic, NotebookPen } from 'lucide-react';
import { useTranslation } from '@/core/i18n';
import { Button } from '@/shared/ui/button';
import { EmptyState } from '@/shared/ui/empty';
import { ScrollArea } from '@/shared/ui/scroll-area';
import { cn } from '@/shared/utils';
import type { MeetingNote } from '@/features/notetaker/domain/entities/meeting-note';
import { notetakerTime } from '@/features/notetaker/domain/utils/notetaker-time';

interface NotetakerMeetingListProps {
  meetings: MeetingNote[];
  activeId: string | null;
  onSelect: (id: string) => void;
  onNew: () => void;
  onRecord: () => void;
}

export function NotetakerMeetingList({ meetings, activeId, onSelect, onNew, onRecord }: NotetakerMeetingListProps) {
  const { t } = useTranslation();

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="border-b border-border/70 p-3 space-y-1.5">
        <Button className="w-full" size="sm" onClick={onNew}>
          <NotebookPen />
          {t('Catatan baru')}
        </Button>
        <Button className="w-full" size="sm" variant="outline" onClick={onRecord}>
          <Mic />
          {t('Rekam meeting')}
        </Button>
      </div>

      <ScrollArea className="min-h-0 flex-1">
        <div className="space-y-1 p-2">
          {meetings.length === 0 && (
            <EmptyState
              compact
              icon={<NotebookPen />}
              title={t('Belum ada catatan meeting')}
              description={t('Buat catatan baru atau rekam meeting untuk mendapatkan transkrip dan ringkasan otomatis.')}
            />
          )}
          {meetings.map((meeting) => {
            const preview = meeting.notes?.summary || meeting.segments[0]?.text || '';
            const isActive = activeId === meeting.id;
            return (
              <button
                key={meeting.id}
                type="button"
                onClick={() => onSelect(meeting.id)}
                className={cn(
                  'group w-full rounded-lg border border-transparent px-3 py-2.5 text-left transition-colors',
                  'hover:bg-accent/60 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary',
                  isActive && 'border-primary/30 bg-primary/5 hover:bg-primary/10',
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className={cn('truncate text-sm font-medium', isActive ? 'text-primary' : 'text-foreground')}>
                    {meeting.title}
                  </span>
                  {meeting.notesStatus === 'generating' && (
                    <Loader2 className="size-3.5 shrink-0 animate-spin text-primary" />
                  )}
                  {meeting.notesStatus === 'error' && (
                    <span className="size-1.5 shrink-0 rounded-full bg-destructive" aria-hidden />
                  )}
                </div>
                <div className="mt-0.5 flex items-center gap-1.5 text-2xs text-muted-foreground tabular-nums">
                  <span>{notetakerTime.formatMeetingDate(meeting.createdAt)}</span>
                  {meeting.durationMs > 0 && (
                    <span>· {notetakerTime.formatDuration(meeting.durationMs)}</span>
                  )}
                </div>
                {preview ? (
                  <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{preview}</p>
                ) : (
                  <p className="mt-1 flex items-center gap-1 text-2xs text-muted-foreground">
                    <NotebookPen className="size-3" />
                    {t('Belum ada transkrip')}
                  </p>
                )}
              </button>
            );
          })}
        </div>
      </ScrollArea>
    </div>
  );
}
