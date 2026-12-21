import { useEffect, useRef, useState } from 'react';
import { Languages, Settings2, Volume2, X } from 'lucide-react';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { EmptyState } from '@/shared/ui/empty';
import { ScrollArea } from '@/shared/ui/scroll-area';
import { useTranslation } from '@/core/i18n';
import { cn } from '@/shared/utils';
import type { AudioCaptureSource } from '@/shared/contracts/voice/audio-capture';
import type { CopilotTargetApp } from '@/shared/api/copilot/copilot-api';
import { CopilotHudControls } from './copilot-hud-controls';
import { TARGET_APP_LABELS, type CopilotDubSubtitleEntry } from './copilot-hud-types';

const MAX_HISTORY = 50;

export interface LiveDubHudProps {
  targetApp: CopilotTargetApp;
  dewMinutesRemaining: number;
  isTauriDesktop: boolean;
  wsConnected: boolean;
  isRecording: boolean;
  isProcessing: boolean;
  activeSource: AudioCaptureSource;
  audioLevel: number;
  autoVad: boolean;
  bypassDubAudio: boolean;
  latestSubtitle: CopilotDubSubtitleEntry | null;
  hasVirtualMicDetected?: boolean;
  injectToVirtualMic?: boolean;
  onOpenLauncher: () => void;
  onToggleRecording: (source?: AudioCaptureSource) => void;
  onChangeSource: (src: AudioCaptureSource) => void;
  onToggleAutoVad: () => void;
  onToggleBypassDub: () => void;
  onToggleInjectToVirtualMic?: () => void;
  onSubmitManualPrompt: (role: 'interviewer' | 'applicant', text: string) => void;
  onClose?: () => void;
  isFloating?: boolean;
}

export function LiveDubHud({
  targetApp,
  dewMinutesRemaining,
  isTauriDesktop,
  wsConnected,
  isRecording,
  isProcessing,
  activeSource,
  audioLevel,
  autoVad,
  bypassDubAudio,
  latestSubtitle,
  hasVirtualMicDetected,
  injectToVirtualMic,
  onOpenLauncher,
  onToggleRecording,
  onChangeSource,
  onToggleAutoVad,
  onToggleBypassDub,
  onToggleInjectToVirtualMic,
  onSubmitManualPrompt,
  onClose,
  isFloating = false,
}: LiveDubHudProps) {
  const { t } = useTranslation();
  const [history, setHistory] = useState<CopilotDubSubtitleEntry[]>([]);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!latestSubtitle) return;
    setHistory((previous) =>
      previous[previous.length - 1]?.id === latestSubtitle.id
        ? previous
        : [...previous.slice(-(MAX_HISTORY - 1)), latestSubtitle],
    );
  }, [latestSubtitle]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [history.length]);

  return (
    <div className="flex h-full flex-col overflow-hidden bg-background text-foreground select-text">
      <div className="flex items-center justify-between gap-2 border-b border-border px-3.5 py-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex size-7 shrink-0 items-center justify-center rounded-lg border border-border/70 bg-muted/50 text-muted-foreground">
            <Languages className="size-4" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold leading-tight">{t('Live Dub')}</p>
            <p className="flex items-center gap-1 truncate text-xss leading-tight text-muted-foreground">
              <span
                className={cn(
                  'size-1.5 shrink-0 rounded-full',
                  wsConnected ? 'bg-success-solid' : 'bg-muted-foreground/40',
                )}
              />
              {wsConnected ? t('Terhubung') : t('Belum terhubung')} ·{' '}
              {t(TARGET_APP_LABELS[targetApp] || targetApp)}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <Badge variant="outline" className="text-xss tabular-nums">
            {dewMinutesRemaining} {t('menit')}
          </Badge>
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={onOpenLauncher}
            aria-label={t('Pengaturan Live Dub')}
          >
            <Settings2 />
          </Button>
          {!isFloating && onClose && (
            <Button variant="ghost" size="icon-sm" onClick={onClose} aria-label={t('Tutup')}>
              <X />
            </Button>
          )}
        </div>
      </div>

      <ScrollArea className="min-h-0 flex-1">
        {history.length === 0 ? (
          <div className="p-3">
            <EmptyState
              compact
              icon={<Languages />}
              title={t('Belum ada transkrip')}
              description={t('Tekan Dengar lalu bicara - transkripsi dan terjemahan muncul otomatis di sini.')}
            />
          </div>
        ) : (
          <div className="divide-y divide-border/50">
            {history.map((entry) => (
              <article key={entry.id} className="space-y-1 px-3.5 py-2.5">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="min-w-0 text-2xs leading-relaxed text-muted-foreground">
                    {entry.sourceText}
                  </p>
                  <span className="shrink-0 text-3xs tabular-nums text-muted-foreground/60">
                    {new Date(entry.createdAt).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
                <p className="flex items-start gap-1.5 text-sm leading-relaxed text-foreground">
                  <Volume2 className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
                  <span className="min-w-0">{entry.translatedText}</span>
                </p>
                {entry.ttsProvider && (
                  <span className="text-3xs text-muted-foreground/60">{entry.ttsProvider}</span>
                )}
              </article>
            ))}
            <div ref={endRef} />
          </div>
        )}
      </ScrollArea>

      <CopilotHudControls
        effectiveMode="live_dub"
        targetApp={targetApp}
        isTauriDesktop={isTauriDesktop}
        activeSource={activeSource}
        audioLevel={audioLevel}
        autoVad={autoVad}
        bypassDubAudio={bypassDubAudio}
        isRecording={isRecording}
        isProcessing={isProcessing}
        latestSubtitle={latestSubtitle}
        hasVirtualMicDetected={hasVirtualMicDetected}
        injectToVirtualMic={injectToVirtualMic}
        onToggleRecording={onToggleRecording}
        onChangeSource={onChangeSource}
        onToggleAutoVad={onToggleAutoVad}
        onToggleBypassDub={onToggleBypassDub}
        onToggleInjectToVirtualMic={onToggleInjectToVirtualMic}
        onSubmitManualPrompt={onSubmitManualPrompt}
      />
    </div>
  );
}
