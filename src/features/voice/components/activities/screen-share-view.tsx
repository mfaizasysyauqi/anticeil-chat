import React, { useRef, useEffect } from 'react';
import { ScreenShare, StopCircle, Maximize2, Monitor, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { useTranslation } from '@/core/i18n';
import { cn } from '@/lib/utils';
import { isVoiceE2eeEnabled } from '@/lib/e2ee';
import { ColonyChannel } from '@/chat/chat-types';

export interface ScreenShareViewProps {
  channel: ColonyChannel;
  isScreenSharing?: boolean;
  screenStream?: MediaStream | null;
  currentUserName?: string;
  onToggleScreenShare?: () => void;
  onStopActivity?: () => void;
}

export function ScreenShareView({
  channel,
  isScreenSharing,
  screenStream,
  currentUserName,
  onToggleScreenShare,
  onStopActivity,
}: ScreenShareViewProps) {
  const { t } = useTranslation();
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (videoRef.current && screenStream) {
      videoRef.current.srcObject = screenStream;
    }
  }, [screenStream]);

  const handleStart = async () => {
    if (onToggleScreenShare) {
      onToggleScreenShare();
    } else {
      toast.error(t('Koneksi panggilan suara tidak aktif.'));
    }
  };

  const handleStop = () => {
    if (isScreenSharing && onToggleScreenShare) {
      onToggleScreenShare();
    }
    if (onStopActivity) {
      onStopActivity();
    }
  };

  const handleFullscreen = () => {
    if (videoRef.current) {
      if (videoRef.current.requestFullscreen) {
        videoRef.current.requestFullscreen();
      }
    }
  };

  return (
    <div className="h-full w-full flex flex-col items-center justify-center bg-background text-foreground overflow-hidden select-none rounded-none border-0">
      {screenStream ? (
        /* Active Screen Share Video Stage */
        <div className="relative w-full h-full flex flex-col items-center justify-center bg-scrim rounded-none overflow-hidden border-0 group">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            className="w-full h-full object-contain"
          />

          {/* Bottom Control Bar on Hover */}
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-2 bg-scrim/90 backdrop-blur-md px-4 py-2 rounded-full border border-scrim-border shadow-lg opacity-90 group-hover:opacity-100 transition-opacity">
            <Button
              variant="outline"
              size="sm"
              onClick={handleFullscreen}
              className="h-8 gap-1.5 text-xs bg-scrim/70 border-scrim-border hover:bg-scrim text-scrim-foreground"
            >
              <Maximize2 className="size-3.5" />
              {t('Layar Penuh')}
            </Button>
            <Button
              variant="destructive"
              size="sm"
              onClick={handleStop}
              className="h-8 gap-1.5 text-xs font-semibold"
            >
              <StopCircle className="size-3.5" />
              {t('Hentikan Berbagi')}
            </Button>
          </div>
        </div>
      ) : (
        /* Empty / Prompt Stage */
        <div className="max-w-md w-full flex flex-col items-center text-center p-6 lg:p-8 rounded-2xl bg-card border border-border shadow-2xl space-y-5">
          <div className="size-16 rounded-2xl bg-primary/10 border border-primary/20 text-primary flex items-center justify-center shadow-inner">
            <Monitor className="size-8" />
          </div>

          <div className="space-y-1.5">
            <h3 className="text-xl font-bold tracking-tight text-foreground">
              {t('Berbagi Layar (Share Screen)')}
            </h3>
            <p className="text-xs text-muted-foreground leading-relaxed">
              {t('Bagikan presentasi, jendela IDE kode, tab browser, atau seluruh layar monitor Anda secara real-time ke rekan satu channel #{{channel}}.', { channel: channel.name })}
            </p>
          </div>

          <div className="w-full flex flex-col gap-2 pt-2">
            <Button
              size="default"
              onClick={handleStart}
              className="w-full h-10 gap-2 text-xs font-bold bg-primary hover:bg-primary/90 text-primary-foreground shadow-md cursor-pointer"
            >
              <ScreenShare className="size-4" />
              {t('Mulai Bagikan Layar Sekarang')}
            </Button>

            <div className="flex items-center justify-center gap-2 text-[10px] text-muted-foreground pt-1">
              <ShieldCheck className="size-3.5 text-primary" />
              <span>
                {isVoiceE2eeEnabled()
                  ? t('Transmisi Go Live / Screen Share diproteksi E2EE (DAVE Protocol / DTLS-SRTP) tanpa rekaman colony')
                  : t('Transmisi Go Live / Screen Share memakai enkripsi transport DTLS-SRTP (DAVE E2EE nonaktif di Privasi)')}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
