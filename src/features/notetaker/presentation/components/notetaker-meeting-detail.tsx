import { useEffect, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronLeft,
  Copy,
  HelpCircle,
  Lightbulb,
  ListChecks,
  Loader2,
  NotebookPen,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import { useTranslation } from '@/core/i18n';
import { toast } from 'sonner';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Checkbox } from '@/shared/ui/checkbox';
import { Input } from '@/shared/ui/input';
import { ScrollArea } from '@/shared/ui/scroll-area';
import { cn } from '@/shared/utils';
import type { MeetingNote, NoteBlock } from '@/features/notetaker/domain/entities/meeting-note';
import { LAYOUT_PAGE_SPACING } from '@/core/constants/layout';
import { notetakerTime } from '@/features/notetaker/domain/utils/notetaker-time';
import {
  MeetingMeta,
  NotesSection,
  TranscriptEntry,
} from '@/features/notetaker/presentation/components/notetaker-shared';
import { NoteBlockEditor } from '@/features/notetaker/presentation/components/note-block-editor';
import { NoteCollaborationPanel } from '@/features/notetaker/presentation/components/note-collaboration-panel';
import { useNoteRealtime } from '@/features/notetaker/presentation/hooks/use-note-realtime';

interface NotetakerMeetingDetailProps {
  meeting: MeetingNote;
  onGenerate: (id: string) => void;
  onDelete: (id: string) => void;
  onRename: (id: string, title: string) => void;
  onToggleAction: (meetingId: string, actionId: string) => void;
  onUpdateBlocks: (meetingId: string, blocks: NoteBlock[]) => void;
  onRemoteNote: (note: MeetingNote) => void;
  onBack: () => void;
}

function formatBlock(block: NoteBlock): string {
  switch (block.type) {
    case 'heading':
      return `### ${block.text}`;
    case 'checklist':
      return `- [${block.checked ? 'x' : ' '}] ${block.text}`;
    case 'code':
      return `\`\`\`\n${block.text}\n\`\`\``;
    case 'quote':
      return `> ${block.text}`;
    case 'divider':
      return '---';
    default:
      return block.text;
  }
}

function buildMeetingMarkdown(meeting: MeetingNote): string {
  const lines: string[] = [
    `# ${meeting.title}`,
    '',
    `Tanggal: ${notetakerTime.formatMeetingDate(meeting.createdAt)}`,
    `Durasi: ${notetakerTime.formatDuration(meeting.durationMs)}`,
    '',
  ];
  const notes = meeting.notes;
  if (notes) {
    lines.push('## Ringkasan', notes.summary, '');
    if (notes.topics.length > 0) {
      lines.push('## Topik', ...notes.topics.map((topic) => `- ${topic}`), '');
    }
    if (notes.decisions.length > 0) {
      lines.push('## Keputusan', ...notes.decisions.map((decision) => `- ${decision}`), '');
    }
    if (notes.actionItems.length > 0) {
      lines.push(
        '## Action Items',
        ...notes.actionItems.map((item) => {
          const meta = [item.owner, item.dueDate].filter(Boolean).join(' · ');
          return `- [${item.done ? 'x' : ' '}] ${item.text}${meta ? ` (${meta})` : ''}`;
        }),
        '',
      );
    }
    if (notes.openQuestions.length > 0) {
      lines.push('## Pertanyaan Terbuka', ...notes.openQuestions.map((question) => `- ${question}`), '');
    }
    if (notes.blocks && notes.blocks.length > 0) {
      lines.push('## Catatan Blok', ...notes.blocks.map(formatBlock), '');
    }
  }
  if (meeting.segments.length > 0) {
    lines.push(
      '## Transkrip',
      ...meeting.segments.map(
        (segment) => `- [${notetakerTime.formatTimestamp(segment.offsetMs)}] ${segment.text}`,
      ),
    );
  }
  return lines.join('\n');
}

export function NotetakerMeetingDetail({
  meeting,
  onGenerate,
  onDelete,
  onRename,
  onToggleAction,
  onUpdateBlocks,
  onRemoteNote,
  onBack,
}: NotetakerMeetingDetailProps) {
  const { t } = useTranslation();
  const [titleDraft, setTitleDraft] = useState(meeting.title);
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const [isTranscriptOpen, setIsTranscriptOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const realtime = useNoteRealtime({
    noteId: meeting.id,
    onRemoteNote: (note) => onRemoteNote(note),
  });

  useEffect(() => {
    setTitleDraft(meeting.title);
    setIsConfirmingDelete(false);
    setCopied(false);
  }, [meeting.id, meeting.title]);

  const notes = meeting.notes;
  const isGenerating = meeting.notesStatus === 'generating';

  const commitTitle = () => {
    onRename(meeting.id, titleDraft);
  };

  const copyMarkdown = async () => {
    try {
      await navigator.clipboard.writeText(buildMeetingMarkdown(meeting));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
      toast.success(t('Catatan meeting disalin.'));
    } catch {
      toast.error(t('Gagal menyalin catatan.'));
    }
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div
        className={cn(
          'border-b border-border/70 bg-card/40',
          LAYOUT_PAGE_SPACING.HORIZONTAL,
          LAYOUT_PAGE_SPACING.VERTICAL,
        )}
      >
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="icon-sm"
            className="md:hidden"
            onClick={onBack}
            aria-label={t('Kembali')}
          >
            <ChevronLeft />
          </Button>
          <Input
            id="notetaker-meeting-title"
            name="notetaker-meeting-title"
            value={titleDraft}
            onChange={(event) => setTitleDraft(event.target.value)}
            onBlur={commitTitle}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.currentTarget.blur();
              }
            }}
            className="h-8 flex-1 border-transparent bg-transparent px-1 text-sm font-semibold shadow-none focus-visible:ring-0"
          />
        </div>
        <div className="mt-0.5 pl-1">
          <MeetingMeta
            createdAt={meeting.createdAt}
            durationMs={meeting.durationMs}
            segments={meeting.segments.length}
          />
        </div>
        {realtime.peers.length > 0 && (
          <div className="mt-1 flex items-center gap-1.5 pl-1 text-2xs text-muted-foreground">
            <Users className="size-3" />
            {t('{{count}} orang melihat', { count: realtime.peers.length + 1 })}
          </div>
        )}
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <Button size="sm" onClick={() => onGenerate(meeting.id)} loading={isGenerating}>
            {!isGenerating && <Sparkles />}
            {notes ? t('Buat ulang catatan') : t('Buat catatan AI')}
          </Button>
          <Button size="sm" variant="outline" onClick={() => void copyMarkdown()}>
            {copied ? <Check /> : <Copy />}
            {t('Salin')}
          </Button>
          <div className="ml-auto flex items-center gap-1.5">
            {isConfirmingDelete ? (
              <>
                <Button size="sm" variant="destructive" onClick={() => onDelete(meeting.id)}>
                  {t('Hapus permanen')}
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setIsConfirmingDelete(false)}>
                  {t('Batal')}
                </Button>
              </>
            ) : (
              <Button
                size="sm"
                variant="ghost"
                className="text-destructive-text hover:text-destructive-text"
                onClick={() => setIsConfirmingDelete(true)}
              >
                <Trash2 />
                {t('Hapus')}
              </Button>
            )}
          </div>
        </div>
      </div>

      <ScrollArea className="min-h-0 flex-1">
        <div
          className={cn(
            'w-full space-y-4',
            LAYOUT_PAGE_SPACING.BODY_HORIZONTAL,
            LAYOUT_PAGE_SPACING.VERTICAL,
          )}
        >
          {isGenerating && (
            <div className="flex items-center gap-2.5 rounded-xl border border-primary/20 bg-primary/5 p-4 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin text-primary" />
              {t('Atlas sedang menyusun catatan dari transkrip...')}
            </div>
          )}

          {!isGenerating && meeting.notesStatus === 'error' && (
            <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm">
              <p className="font-medium text-destructive-text">{t('Gagal menyusun catatan.')}</p>
              {meeting.notesError && (
                <p className="mt-1 text-xs text-muted-foreground">{meeting.notesError}</p>
              )}
              <Button size="sm" variant="outline" className="mt-3" onClick={() => onGenerate(meeting.id)}>
                <Sparkles />
                {t('Coba lagi')}
              </Button>
            </div>
          )}

          {!isGenerating && !notes && meeting.notesStatus !== 'error' && (
            <div className="rounded-xl border border-dashed border-border/80 bg-muted/20 p-6 text-center">
              <NotebookPen className="mx-auto size-8 text-muted-foreground/60" />
              <p className="mt-2 text-sm font-medium">{t('Belum ada catatan AI untuk meeting ini.')}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {t('Atlas merangkum poin penting, keputusan, action item, dan pertanyaan terbuka dari transkrip.')}
              </p>
              <Button size="sm" className="mt-3" onClick={() => onGenerate(meeting.id)}>
                <Sparkles />
                {t('Buat catatan AI')}
              </Button>
            </div>
          )}

          {notes && !isGenerating && (
            <div className="space-y-6">
              {notes.summary && (
                <NotesSection title={t('Ringkasan')} icon={<Lightbulb />}>
                  <p className="text-sm leading-relaxed text-foreground">{notes.summary}</p>
                </NotesSection>
              )}

              {notes.topics.length > 0 && (
                <NotesSection title={t('Topik')} icon={<NotebookPen />}>
                  <div className="flex flex-wrap gap-1.5">
                    {notes.topics.map((topic) => (
                      <Badge key={topic} variant="secondary">
                        {topic}
                      </Badge>
                    ))}
                  </div>
                </NotesSection>
              )}

              {notes.decisions.length > 0 && (
                <NotesSection title={t('Keputusan')} icon={<Check />}>
                  <ul className="divide-y divide-border/60 overflow-hidden rounded-xl border border-border/60 bg-card">
                    {notes.decisions.map((decision) => (
                      <li key={decision} className="flex gap-2.5 px-3.5 py-2.5 text-sm text-foreground">
                        <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-primary" />
                        {decision}
                      </li>
                    ))}
                  </ul>
                </NotesSection>
              )}

              {notes.actionItems.length > 0 && (
                <NotesSection title={t('Action Items')} icon={<ListChecks />}>
                  <ul className="divide-y divide-border/60 overflow-hidden rounded-xl border border-border/60 bg-card">
                    {notes.actionItems.map((item) => (
                      <li
                        key={item.id}
                        className="flex items-start gap-2.5 px-3.5 py-2.5 transition-colors hover:bg-muted/30"
                      >
                        <Checkbox
                          checked={item.done}
                          onCheckedChange={() => onToggleAction(meeting.id, item.id)}
                          className="mt-0.5"
                        />
                        <div className="min-w-0">
                          <p
                            className={cn(
                              'text-sm text-foreground',
                              item.done && 'text-muted-foreground line-through',
                            )}
                          >
                            {item.text}
                          </p>
                          {(item.owner || item.dueDate) && (
                            <p className="mt-0.5 text-2xs text-muted-foreground">
                              {[item.owner, item.dueDate].filter(Boolean).join(' · ')}
                            </p>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                </NotesSection>
              )}

              {notes.openQuestions.length > 0 && (
                <NotesSection title={t('Pertanyaan Terbuka')} icon={<HelpCircle />}>
                  <ul className="divide-y divide-border/60 overflow-hidden rounded-xl border border-border/60 bg-card">
                    {notes.openQuestions.map((question) => (
                      <li key={question} className="px-3.5 py-2.5 text-sm text-foreground">
                        {question}
                      </li>
                    ))}
                  </ul>
                </NotesSection>
              )}
            </div>
          )}

          <section className="overflow-hidden rounded-xl border border-border/60 bg-card">
            <div className="flex items-center justify-between gap-2 border-b border-border/70 px-3 py-2.5">
              <h3 className="text-2xs font-semibold uppercase tracking-wider text-muted-foreground">
                {t('Catatan blok')}
              </h3>
            </div>
            <div className="p-3">
              <NoteBlockEditor
                blocks={meeting.notes?.blocks || []}
                onChange={(blocks) => {
                  const next: MeetingNote = {
                    ...meeting,
                    notes: {
                      summary: meeting.notes?.summary || '',
                      topics: meeting.notes?.topics || [],
                      decisions: meeting.notes?.decisions || [],
                      actionItems: meeting.notes?.actionItems || [],
                      openQuestions: meeting.notes?.openQuestions || [],
                      blocks,
                    },
                    updatedAt: new Date().toISOString(),
                  };

                  onUpdateBlocks(meeting.id, blocks);
                  realtime.sendUpdate(next);
                }}
              />
            </div>
          </section>

          <NoteCollaborationPanel noteId={meeting.id} />

          <section className="overflow-hidden rounded-xl border border-border/60 bg-card">
            <button
              type="button"
              onClick={() => setIsTranscriptOpen((open) => !open)}
              className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              <span className="flex items-center gap-1.5">
                <NotebookPen className="size-3.5" />
                {t('Transkrip')} ({meeting.segments.length})
              </span>
              <ChevronDown
                className={cn('size-4 transition-transform', isTranscriptOpen && 'rotate-180')}
              />
            </button>
            {isTranscriptOpen && (
              <div className="space-y-2.5 border-t border-border/60 p-4">
                {meeting.segments.length === 0 && (
                  <p className="text-xs text-muted-foreground">{t('Belum ada transkrip')}</p>
                )}
                {meeting.segments.map((segment) => (
                  <TranscriptEntry key={segment.id} offsetMs={segment.offsetMs} text={segment.text} />
                ))}
              </div>
            )}
          </section>
        </div>
      </ScrollArea>
    </div>
  );
}
