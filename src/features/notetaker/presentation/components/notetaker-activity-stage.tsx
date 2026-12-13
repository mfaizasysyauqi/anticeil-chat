import { Loader2, Mic, NotebookPen, Sparkles, Square } from 'lucide-react';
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
import type { CallParticipant } from '@/shared/contracts/voice/index';
import { notetakerTime } from '@/features/notetaker/domain/utils/notetaker-time';
import { useNotetaker } from '@/features/notetaker/presentation/hooks/use-notetaker';
import { openNotetaker } from '@/features/notetaker/presentation/stores/notetaker-store';

interface NotetakerActivityStageProps {
  participants?: CallParticipant[];
}

export function NotetakerActivityStage({ participants = [] }: NotetakerActivityStageProps) {
  const { t } = useTranslation();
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
      <div className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3 md:px-6">
        <div className="flex items-center gap-2.5">
          <div className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <NotebookPen className="size-4.5" />
          </div>
          <div>
            <h2 className="text-sm font-semibold leading-tight">{t('Atlas Notetaker')}</h2>
            <p className="text-[11px] leading-tight text-muted-foreground">
              {t('Rekam dari panggilan suara atau tab meeting')}
            </p>
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={() => openNotetaker()}>
          <NotebookPen />
          {t('Buka library catatan')}
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-2 border-b px-4 py-3 md:px-6">
        <Select
          value={controller.source}
          onValueChange={(value) => {
            if (value === 'mic' || value === 'tab' || value === 'peers') controller.setSource(value);
          }}
          disabled={controller.isRecording}
        >
          <SelectTrigger size="sm" className="w-44">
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
          <SelectTrigger size="sm" className="w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="id">{t('Indonesia')}</SelectItem>
            <SelectItem value="en">{t('Inggris')}</SelectItem>
            <SelectItem value="auto">{t('Deteksi otomatis')}</SelectItem>
          </SelectContent>
        </Select>

        <div className="flex items-center gap-2">
          <span className="font-mono text-lg font-semibold tabular-nums">
            {notetakerTime.formatDuration(displayMs)}
          </span>
          <div className="h-2 w-20 overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-primary transition-[width] duration-150"
              style={{ width: `${controller.audioLevel}%` }}
            />
          </div>
        </div>

        <div className="ml-auto flex items-center gap-2">
          {controller.pendingSegments > 0 && (
            <span className="flex items-center gap-1 text-xs text-muted-foreground">
              <Loader2 className="size-3 animate-spin" />
              {t('Mentranskrip {{count}} potongan...', { count: controller.pendingSegments })}
            </span>
          )}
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

      <ScrollArea className="min-h-0 flex-1">
        <div className="space-y-3 p-4 md:p-6">
          {segments.length === 0 && (
            <div className="flex flex-col items-center gap-2 py-12 text-center">
              <NotebookPen className="size-8 text-muted-foreground/50" />
              <p className="text-sm font-medium">{t('Transkrip akan muncul di sini saat meeting berjalan.')}</p>
              <p className="max-w-sm text-xs text-muted-foreground">
                {t('Pilih sumber audio, mulai merekam, lalu Atlas menyusun catatan setelahnya.')}
              </p>
            </div>
          )}
          {segments.map((segment) => (
            <div key={segment.id} className="flex gap-3 text-sm">
              <span className="shrink-0 font-mono text-xs leading-5 text-muted-foreground">
                {notetakerTime.formatTimestamp(segment.offsetMs)}
              </span>
              <p className="leading-relaxed text-foreground">{segment.text}</p>
            </div>
          ))}
        </div>
      </ScrollArea>

      {!controller.isRecording && segments.length > 0 && (
        <div className="flex flex-wrap justify-end gap-2 border-t p-4">
          <Button variant="outline" size="sm" onClick={() => openNotetaker()}>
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
    </div>
  );
}
