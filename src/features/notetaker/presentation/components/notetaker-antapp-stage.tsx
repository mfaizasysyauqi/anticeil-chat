import { useState } from 'react';
import { Loader2, Mic, NotebookPen, Sparkles, Square } from 'lucide-react';
import { LAYOUT_PAGE_SPACING } from '@/core/constants/layout';
import { useTranslation } from '@/core/i18n';
import { cn } from '@/shared/utils/index';
import { Button } from '@/shared/ui/button';
import { EmptyState } from '@/shared/ui/empty';
import { ScrollArea } from '@/shared/ui/scroll-area';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';
import type { CallParticipant } from '@/shared/contracts/voice/index';
import { notetakerTime } from '@/features/notetaker/domain/utils/notetaker-time';
import { useNotetaker } from '@/features/notetaker/presentation/hooks/use-notetaker';
import { NotetakerPanel } from '@/features/notetaker/presentation/components/notetaker-workspace';
import { TranscriptEntry } from '@/features/notetaker/presentation/components/notetaker-shared';

interface NotetakerAntAppStageProps {
  participants?: CallParticipant[];
}

export function NotetakerAntAppStage({ participants = [] }: NotetakerAntAppStageProps) {
  const { t } = useTranslation();
  const [view, setView] = useState<'record' | 'notes'>('record');
  const hasPeerAudio = participants.some((participant) => participant.stream && participant.hasAudio);
  const controller = useNotetaker({
    participants,
    defaultSource: hasPeerAudio ? 'peers' : 'tab',
  });
  const meeting = controller.activeMeeting;
  const segments = meeting?.segments ?? [];
  const displayMs = controller.isRecording ? controller.elapsedMs : meeting?.durationMs ?? 0;
  const isGenerating = meeting?.notesStatus === 'generating';

  return (
    <div className="flex h-full min-h-0 flex-col bg-background">
      <div
        className={cn(
          'flex w-full flex-wrap items-center gap-2 border-b border-border/70',
          LAYOUT_PAGE_SPACING.HORIZONTAL,
          LAYOUT_PAGE_SPACING.VERTICAL,
        )}
      >
        <Select
          value={controller.source}
          onValueChange={(value) => {
            if (value === 'mic' || value === 'tab' || value === 'peers') controller.setSource(value);
          }}
          disabled={controller.isRecording}
        >
          <SelectTrigger size="sm" className="w-[calc(50%-0.25rem)] min-w-0 sm:w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="peers" disabled={!hasPeerAudio}>
              {t('Peserta call')}
            </SelectItem>
            <SelectItem value="tab">{t('Audio tab meeting')}</SelectItem>
            <SelectItem value="mic">{t('Mikrofon')}</SelectItem>
          </SelectContent>
        </Select>

        <Select
          value={controller.language}
          onValueChange={(value) => {
            if (value === 'id' || value === 'en' || value === 'auto') controller.setLanguage(value);
          }}
          disabled={controller.isRecording}
        >
          <SelectTrigger size="sm" className="w-[calc(50%-0.25rem)] min-w-0 sm:w-36">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="id">{t('Indonesia')}</SelectItem>
            <SelectItem value="en">{t('Inggris')}</SelectItem>
            <SelectItem value="auto">{t('Deteksi otomatis')}</SelectItem>
          </SelectContent>
        </Select>

        <div className="flex shrink-0 items-center gap-2 rounded-lg border border-border/60 bg-card px-2.5 py-1.5">
          <span
            className={cn(
              'font-mono text-sm font-semibold tabular-nums',
              controller.isRecording ? 'text-destructive-text' : 'text-foreground',
            )}
          >
            {notetakerTime.formatDuration(displayMs)}
          </span>
          <span className="h-1.5 w-14 overflow-hidden rounded-full bg-muted" aria-hidden>
            <span
              className="block h-full rounded-full bg-primary transition-[width] duration-150"
              style={{ width: `${controller.audioLevel}%` }}
            />
          </span>
          {controller.isRecording && (
            <span className="size-1.5 animate-pulse rounded-full bg-destructive" aria-hidden />
          )}
        </div>

        {controller.pendingSegments > 0 && (
          <span className="flex items-center gap-1 text-2xs text-muted-foreground">
            <Loader2 className="size-3 animate-spin" />
            {t('Mentranskrip {{count}} potongan...', { count: controller.pendingSegments })}
          </span>
        )}

        <div className="ml-auto flex items-center gap-1.5">
          <Button
            variant={view === 'notes' ? 'secondary' : 'ghost'}
            size="sm"
            onClick={() => setView((current) => (current === 'notes' ? 'record' : 'notes'))}
          >
            <NotebookPen />
            {t('Catatan')}
          </Button>
          <Button
            variant={controller.isRecording ? 'destructive' : 'default'}
            size="sm"
            loading={controller.isStarting}
            disabled={controller.isStarting}
            onClick={() => {
              if (controller.isRecording) {
                controller.stopRecording();
              } else {
                void controller.startRecording();
              }
            }}
          >
            {controller.isRecording ? <Square /> : <Mic />}
            {controller.isRecording ? t('Stop rekam') : t('Mulai rekam')}
          </Button>
        </div>
      </div>

      {view === 'notes' ? (
        <div className="min-h-0 flex-1">
          <NotetakerPanel />
        </div>
      ) : (
        <>
      <ScrollArea className="min-h-0 flex-1">
        <div className={cn('w-full space-y-3', LAYOUT_PAGE_SPACING.BODY_HORIZONTAL, LAYOUT_PAGE_SPACING.VERTICAL)}>
          {segments.length === 0 && (
            <EmptyState
              compact
              icon={<NotebookPen />}
              title={t('Transkrip akan muncul di sini saat meeting berjalan.')}
              description={t('Pilih sumber audio, mulai merekam, lalu Atlas menyusun catatan setelahnya.')}
            />
          )}
          {segments.map((segment) => (
            <TranscriptEntry key={segment.id} offsetMs={segment.offsetMs} text={segment.text} />
          ))}
        </div>
      </ScrollArea>

      {!controller.isRecording && segments.length > 0 && (
        <div
          className={cn(
            'flex w-full flex-wrap justify-end gap-2 border-t border-border/70',
            LAYOUT_PAGE_SPACING.HORIZONTAL,
            LAYOUT_PAGE_SPACING.VERTICAL,
          )}
        >
          <Button variant="outline" size="sm" onClick={() => setView('notes')}>
            {t('Lihat detail')}
          </Button>
          <Button
            size="sm"
            loading={isGenerating}
            onClick={() => {
              if (meeting) void controller.generateNotes(meeting.id);
            }}
          >
            {!isGenerating && <Sparkles />}
            {t('Buat catatan AI')}
          </Button>
        </div>
      )}
        </>
      )}
    </div>
  );
}
