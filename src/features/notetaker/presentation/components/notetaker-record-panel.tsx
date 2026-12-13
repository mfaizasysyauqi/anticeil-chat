import { useEffect, useRef } from 'react';
import { ChevronLeft, Loader2, Mic, Sparkles, Square } from 'lucide-react';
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
      <div className="border-b p-4 md:p-6">
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="icon-sm" className="md:hidden" onClick={onBack} aria-label={t('Kembali')}>
            <ChevronLeft />
          </Button>
          <div>
            <h2 className="text-base font-semibold">{t('Rekam meeting baru')}</h2>
            <p className="text-xs text-muted-foreground">
              {t('Pilih sumber audio dan bahasa, lalu mulai merekam.')}
            </p>
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <span className="text-xs font-medium text-foreground">{t('Sumber audio')}</span>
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
            <span className="text-xs font-medium text-foreground">{t('Bahasa transkrip')}</span>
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
          <p className="mt-3 rounded-md bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
            {t('Saat memilih tab meeting, centang opsi bagikan audio tab agar suara meeting ikut terekam.')}
          </p>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3 md:px-6">
        <div className="flex items-center gap-3">
          <span className="font-mono text-2xl font-semibold tabular-nums">
            {notetakerTime.formatDuration(displayMs)}
          </span>
          <div className="h-2 w-24 overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-primary transition-[width] duration-150"
              style={{ width: `${controller.audioLevel}%` }}
            />
          </div>
          {controller.pendingSegments > 0 && (
            <span className="flex items-center gap-1 text-xs text-muted-foreground">
              <Loader2 className="size-3 animate-spin" />
              {t('Mentranskrip {{count}} potongan...', { count: controller.pendingSegments })}
            </span>
          )}
        </div>

        <Button
          variant={controller.isRecording ? 'destructive' : 'default'}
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

      <ScrollArea className="min-h-0 flex-1">
        <div className="space-y-3 p-4 md:p-6">
          {segments.length === 0 && (
            <p className="py-10 text-center text-xs text-muted-foreground">
              {t('Transkrip akan muncul di sini saat meeting berjalan.')}
            </p>
          )}
          {segments.map((segment) => (
            <div key={segment.id} className="flex gap-3 text-sm">
              <span className="shrink-0 font-mono text-xs leading-5 text-muted-foreground">
                {notetakerTime.formatTimestamp(segment.offsetMs)}
              </span>
              <p className="leading-relaxed text-foreground">{segment.text}</p>
            </div>
          ))}
          <div ref={transcriptEndRef} />
        </div>
      </ScrollArea>

      {!controller.isRecording && segments.length > 0 && (
        <div className="flex flex-wrap justify-end gap-2 border-t p-4">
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
