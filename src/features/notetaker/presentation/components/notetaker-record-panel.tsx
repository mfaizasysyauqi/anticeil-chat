import { useEffect, useRef } from 'react';
import { Loader2, Mic, Sparkles, Square } from 'lucide-react';
import { useTranslation } from '@/core/i18n';
import { Button } from '@/shared/ui/button';
import { ScrollArea } from '@/shared/ui/scroll-area';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';
import { notetakerTime } from '@/features/notetaker/domain/utils/notetaker-time';
import type { NotetakerController } from '@/features/notetaker/presentation/hooks/use-notetaker';
import {
  PanelHeader,
  TranscriptEntry,
} from '@/features/notetaker/presentation/components/notetaker-shared';

interface NotetakerRecordPanelProps {
  controller: NotetakerController;
  onDone: () => void;
  onBack: () => void;
}

export function NotetakerRecordPanel({ controller, onDone, onBack }: NotetakerRecordPanelProps) {
  const { t } = useTranslation();
  const meeting = controller.activeMeeting;
  const segments = meeting?.segments ?? [];
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ block: 'end' });
  }, [segments.length]);

  const isGenerating = meeting?.notesStatus === 'generating';
  const displayMs = controller.isRecording ? controller.elapsedMs : meeting?.durationMs ?? 0;

  const handleGenerate = async () => {
    if (!meeting) return;
    onDone();
    await controller.generateNotes(meeting.id);
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <PanelHeader
        title={t('Rekam meeting baru')}
        subtitle={t('Pilih sumber audio dan bahasa, lalu mulai merekam.')}
        onBack={onBack}
      />

      <div className="border-b border-border/70 px-3 py-3 sm:px-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <span className="text-2xs font-medium text-foreground">{t('Sumber audio')}</span>
            <Select
              value={controller.source}
              onValueChange={(value) => {
                if (value === 'mic' || value === 'tab') controller.setSource(value);
              }}
              disabled={controller.isRecording}
            >
              <SelectTrigger size="sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="tab">{t('Audio tab meeting')}</SelectItem>
                <SelectItem value="mic">{t('Mikrofon')}</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <span className="text-2xs font-medium text-foreground">{t('Bahasa transkrip')}</span>
            <Select
              value={controller.language}
              onValueChange={(value) => {
                if (value === 'id' || value === 'en' || value === 'auto') controller.setLanguage(value);
              }}
              disabled={controller.isRecording}
            >
              <SelectTrigger size="sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="id">{t('Indonesia')}</SelectItem>
                <SelectItem value="en">{t('Inggris')}</SelectItem>
                <SelectItem value="auto">{t('Deteksi otomatis')}</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {controller.source === 'tab' && (
          <p className="mt-3 rounded-lg border border-border/60 bg-muted/30 px-3 py-2 text-2xs leading-relaxed text-muted-foreground">
            {t('Saat memilih tab meeting, centang opsi bagikan audio tab agar suara meeting ikut terekam.')}
          </p>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 px-3 py-3 sm:px-4">
        <div className="flex items-center gap-3">
          <span
            className={`font-mono text-xl font-semibold tabular-nums ${
              controller.isRecording ? 'text-destructive-text' : 'text-foreground'
            }`}
          >
            {notetakerTime.formatDuration(displayMs)}
          </span>
          <div className="h-1.5 w-20 overflow-hidden rounded-full bg-muted" aria-hidden>
            <div
              className="h-full rounded-full bg-primary transition-[width] duration-150"
              style={{ width: `${controller.audioLevel}%` }}
            />
          </div>
          {controller.isRecording && (
            <span className="flex items-center gap-1.5 text-2xs font-medium text-destructive-text">
              <span className="size-1.5 animate-pulse rounded-full bg-destructive" />
              {t('Merekam')}
            </span>
          )}
          {controller.pendingSegments > 0 && (
            <span className="flex items-center gap-1 text-2xs text-muted-foreground">
              <Loader2 className="size-3 animate-spin" />
              {t('Mentranskrip {{count}} potongan...', { count: controller.pendingSegments })}
            </span>
          )}
        </div>

        <Button
          variant={controller.isRecording ? 'destructive' : 'default'}
          loading={controller.isStarting}
          disabled={controller.isStarting}
          className="w-full sm:w-auto"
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

      <ScrollArea className="min-h-0 flex-1">
        <div className="w-full space-y-3 p-3 sm:p-4">
          {segments.length === 0 && (
            <p className="py-10 text-center text-xs text-muted-foreground">
              {t('Transkrip akan muncul di sini saat meeting berjalan.')}
            </p>
          )}
          {segments.map((segment) => (
            <TranscriptEntry key={segment.id} offsetMs={segment.offsetMs} text={segment.text} />
          ))}
          <div ref={transcriptEndRef} />
        </div>
      </ScrollArea>

      {!controller.isRecording && segments.length > 0 && (
        <div className="flex flex-wrap justify-end gap-2 border-t border-border/70 px-3 py-3 sm:px-4">
          <Button variant="outline" onClick={onDone}>
            {t('Lihat detail')}
          </Button>
          <Button onClick={() => void handleGenerate()} loading={isGenerating}>
            {!isGenerating && <Sparkles />}
            {t('Buat catatan AI')}
          </Button>
        </div>
      )}
    </div>
  );
}
