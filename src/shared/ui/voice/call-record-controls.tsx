import { useState } from 'react';
import { Square, Video } from 'lucide-react';
import { useTranslation } from '@/core/i18n/index';
import type { CallRecorderControls } from '@/shared/hooks/use-call-recorder';
import { cn } from '@/shared/utils/index';
import { Button } from '@/shared/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/shared/ui/tooltip';
import { DownloadAppDialog } from '@/shared/ui/download-app-dialog';

function formatDuration(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function useCallRecordingPrompt(recorder?: CallRecorderControls | null) {
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [isUnavailableOpen, setIsUnavailableOpen] = useState(false);

  const handleToggleRecording = recorder
    ? () => {
        if (recorder.isRecording) {
          recorder.stop();
          return;
        }
        if (!recorder.isSupported) {
          setIsUnavailableOpen(true);
          return;
        }
        setIsConfirmOpen(true);
      }
    : undefined;

  return {
    isConfirmOpen,
    setIsConfirmOpen,
    isUnavailableOpen,
    setIsUnavailableOpen,
    handleToggleRecording,
  };
}

export function CallRecordButton({
  canRecord,
  isRecording,
  recordingSeconds = 0,
  onClick,
  className,
}: {
  canRecord: boolean;
  isRecording: boolean;
  recordingSeconds?: number;
  onClick: () => void;
  className?: string;
}) {
  const { t } = useTranslation();

  return (
    <TooltipProvider delayDuration={150}>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            onClick={onClick}
            aria-label={isRecording ? t('Hentikan Rekaman') : t('Rekam Video')}
            className={cn(
              'h-9 flex items-center justify-center gap-1.5 rounded-lg px-2 transition-colors cursor-pointer',
              className,
              isRecording
                ? 'bg-destructive/20 text-destructive hover:bg-destructive/30'
                : canRecord
                  ? 'text-foreground hover:bg-muted/60'
                  : 'text-muted-foreground hover:bg-muted/60',
            )}
          >
            {isRecording ? (
              <Square className="size-4 fill-current" />
            ) : (
              <span className="relative inline-flex items-center justify-center">
                <Video className="size-5" />
                <span className="absolute -top-0.5 -right-1 size-2 rounded-full bg-destructive ring-2 ring-background" />
              </span>
            )}
            {isRecording && (
              <span className="hidden sm:inline text-xss font-bold tabular-nums">
                {formatDuration(recordingSeconds)}
              </span>
            )}
          </button>
        </TooltipTrigger>
        <TooltipContent side="top" className="text-xs font-semibold">
          {isRecording ? t('Hentikan Rekaman') : t('Rekam Video')}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

export function PeerRecordingBanner({ peerRecordingNames }: { peerRecordingNames: string[] }) {
  const { t } = useTranslation();
  if (peerRecordingNames.length === 0) return null;

  return (
    <div className="pointer-events-none absolute right-3 top-14 z-20 flex items-center gap-1.5 rounded-full border border-border bg-card/90 px-2.5 py-1 text-2xs font-semibold text-foreground backdrop-blur-xs">
      <span className="size-2 animate-pulse rounded-full bg-destructive" />
      {t('{{names}} sedang merekam', { names: peerRecordingNames.join(', ') })}
    </div>
  );
}

export function CallRecordDialogs({
  isUnavailableOpen,
  onUnavailableOpenChange,
  isConfirmOpen,
  onConfirmOpenChange,
  onConfirmStart,
}: {
  isUnavailableOpen: boolean;
  onUnavailableOpenChange: (open: boolean) => void;
  isConfirmOpen: boolean;
  onConfirmOpenChange: (open: boolean) => void;
  onConfirmStart: () => void;
}) {
  const { t } = useTranslation();
  const [isDownloadOpen, setIsDownloadOpen] = useState(false);

  return (
    <>
      <Dialog open={isUnavailableOpen} onOpenChange={onUnavailableOpenChange}>
        <DialogContent size="sm">
          <DialogHeader>
            <DialogTitle>{t('Rekam Video')}</DialogTitle>
            <DialogDescription>
              {t('Rekaman video channel hanya tersedia di aplikasi mobile atau desktop.')}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              onClick={() => {
                onUnavailableOpenChange(false);
                setIsDownloadOpen(true);
              }}
            >
              {t('Unduh Aplikasi')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <DownloadAppDialog open={isDownloadOpen} onOpenChange={setIsDownloadOpen} />

      <Dialog open={isConfirmOpen} onOpenChange={onConfirmOpenChange}>
        <DialogContent size="sm">
          <DialogHeader>
            <DialogTitle>{t('Mulai merekam channel?')}</DialogTitle>
            <DialogDescription>
              {t('Rekaman video peserta akan disimpan di perangkat ini, bukan di server. Semua peserta akan melihat indikator rekaman, pastikan mereka menyetujuinya.')}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onConfirmOpenChange(false)}>
              {t('Batal')}
            </Button>
            <Button
              type="button"
              onClick={() => {
                onConfirmOpenChange(false);
                onConfirmStart();
              }}
            >
              {t('Mulai Rekam')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
