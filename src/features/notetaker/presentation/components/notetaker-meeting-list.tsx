import { Loader2, Mic, NotebookPen } from 'lucide-react';
import { useTranslation } from '@/core/i18n';
import { Button } from '@/shared/ui/button';
import { ScrollArea } from '@/shared/ui/scroll-area';
import { cn } from '@/shared/utils';
import type { MeetingNote } from '@/features/notetaker/domain/entities/meeting-note';
import { notetakerTime } from '@/features/notetaker/domain/utils/notetaker-time';

interface NotetakerMeetingListProps {
  meetings: MeetingNote[];
  activeId: string | null;
  onSelect: (id: string) => void;
  onNew: () => void;
}

export function NotetakerMeetingList({ meetings, activeId, onSelect, onNew }: NotetakerMeetingListProps) {
  const { t } = useTranslation();

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="border-b p-3">
        <Button className="w-full" size="sm" onClick={onNew}>
          <Mic />
          {t('Rekam meeting baru')}
        </Button>
      </div>

      <ScrollArea className="min-h-0 flex-1">
        <div className="space-y-1.5 p-2">
          {meetings.length === 0 && (
            <p className="px-2 py-8 text-center text-xs text-muted-foreground">
              {t('Belum ada catatan meeting.')}
            </p>
          )}
          {meetings.map((meeting) => {
            const preview = meeting.notes?.summary || meeting.segments[0]?.text || '';
            return (
              <button
                key={meeting.id}
                type="button"
                onClick={() => onSelect(meeting.id)}
                className={cn(
                  'w-full rounded-lg border border-transparent px-3 py-2.5 text-left transition-colors hover:bg-accent/60',
                  activeId === meeting.id && 'border-primary/40 bg-primary/5',
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-sm font-medium text-foreground">{meeting.title}</span>
                  {meeting.notesStatus === 'generating' && (
                    <Loader2 className="size-3.5 shrink-0 animate-spin text-primary" />
                  )}
                </div>
                <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <span>{notetakerTime.formatMeetingDate(meeting.createdAt)}</span>
                  {meeting.durationMs > 0 && (
                    <span>· {notetakerTime.formatDuration(meeting.durationMs)}</span>
                  )}
                </div>
                {preview ? (
                  <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{preview}</p>
                ) : (
                  <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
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
