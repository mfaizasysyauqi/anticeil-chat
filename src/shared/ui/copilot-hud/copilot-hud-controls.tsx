import React, { useState } from 'react';
import {
  ArrowRight,
  Cable,
  Loader2,
  Mic,
  MicOff,
  Monitor,
  Radio,
  Send,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Badge } from '@/shared/ui/badge';
import { Input } from '@/shared/ui/input';
import { cn } from '@/shared/utils';
import { useTranslation } from '@/core/i18n';
import type { AudioCaptureSource } from '@/shared/contracts/voice/audio-capture';
import type { CopilotMode, CopilotTargetApp } from '@/shared/api/copilot/copilot-api';
import { TARGET_APP_LABELS, type CopilotDubSubtitleEntry } from './copilot-hud-types';
import { CopilotPlatformGuide } from './copilot-platform-guide';

interface CopilotHudControlsProps {
  effectiveMode: CopilotMode;
  targetApp: CopilotTargetApp;
  isTauriDesktop: boolean;
  activeSource: AudioCaptureSource;
  audioLevel: number;
  autoVad: boolean;
  bypassDubAudio: boolean;
  isRecording: boolean;
  isProcessing: boolean;
  latestSubtitle: CopilotDubSubtitleEntry | null;
  hasVirtualMicDetected?: boolean;
  injectToVirtualMic?: boolean;
  onToggleRecording: (source?: AudioCaptureSource) => void;
  onChangeSource: (src: AudioCaptureSource) => void;
  onToggleAutoVad: () => void;
  onToggleBypassDub: () => void;
  onToggleInjectToVirtualMic?: () => void;
  onSubmitManualPrompt: (role: 'interviewer' | 'applicant', text: string) => void;
}

export function CopilotHudControls({
  effectiveMode,
  targetApp,
  isTauriDesktop,
  activeSource,
  audioLevel,
  autoVad,
  bypassDubAudio,
  isRecording,
  isProcessing,
  latestSubtitle,
  hasVirtualMicDetected,
  injectToVirtualMic,
  onToggleRecording,
  onChangeSource,
  onToggleAutoVad,
  onToggleBypassDub,
  onToggleInjectToVirtualMic,
  onSubmitManualPrompt,
}: CopilotHudControlsProps) {
  const { t } = useTranslation();
  const [quickInput, setQuickInput] = useState('');
  const [manualRole, setManualRole] = useState<'interviewer' | 'applicant'>(
    effectiveMode === 'live_dub' ? 'applicant' : 'interviewer'
  );

  const selectedAccent =
    effectiveMode === 'live_dub'
      ? 'bg-muted border-foreground/30 text-foreground'
      : 'bg-primary/10 border-primary/50 text-primary';

  const handleSendManual = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickInput.trim()) return;
    const role = effectiveMode === 'live_dub' ? 'applicant' : effectiveMode === 'warm_up' ? 'applicant' : manualRole;
    onSubmitManualPrompt(role, quickInput.trim());
    setQuickInput('');
  };

  return (
    <div className="shrink-0 border-t border-border/70 bg-muted/20">
      <div className="mx-auto w-full max-w-3xl space-y-2 p-3">
        {(effectiveMode === 'live_dub' || effectiveMode === 'full_assist' || latestSubtitle) && (
          <div
            className="space-y-1 rounded-lg border border-border/70 bg-muted/40 px-2.5 py-2"
            aria-live="polite"
          >
            <div className="flex items-center justify-between gap-2 text-xss">
              <span className="flex items-center gap-1 font-bold text-foreground">
                <Volume2 className="size-3" />
                {t('Subtitle Dubbing Keluar')} ({t(TARGET_APP_LABELS[targetApp] || targetApp)})
              </span>
              {hasVirtualMicDetected && (
                <Badge variant="outline" className="border-border px-1 py-0 text-3xs text-muted-foreground">
                  VB-Cable Ready
                </Badge>
              )}
            </div>
            {latestSubtitle ? (
              <div className="space-y-0.5 text-xs">
                <div className="flex items-center gap-1 truncate text-2xs text-muted-foreground">
                  <span>{latestSubtitle.sourceText}</span>
                  <ArrowRight className="size-3 shrink-0" />
                </div>
                <div className="font-semibold text-foreground">{latestSubtitle.translatedText}</div>
              </div>
            ) : (
              <p className="text-2xs text-muted-foreground">
                {t('Bicara bahasa Indonesia — suara terjemahan Inggris Kokoro-82M siap dikirim.')}
              </p>
            )}
            <CopilotPlatformGuide
              isTauriDesktop={isTauriDesktop}
              targetApp={targetApp}
              hasVirtualMicDetected={hasVirtualMicDetected}
            />
          </div>
        )}

      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-1">
          {([
            { id: 'mic' as AudioCaptureSource, label: t('Mic'), icon: Mic },
            { id: 'tab' as AudioCaptureSource, label: isTauriDesktop ? t('Loopback') : t('Tab'), icon: Monitor },
            { id: 'peers' as AudioCaptureSource, label: t('Colony'), icon: Users },
          ]).map((src) => {
            const Icon = src.icon;
            const selected = activeSource === src.id;
            return (
              <button
                key={src.id}
                type="button"
                onClick={() => onChangeSource(src.id)}
                className={cn(
                  'h-7 px-2 rounded-md border text-2xs font-semibold flex items-center gap-1 cursor-pointer transition-colors',
                  selected
                    ? selectedAccent
                    : 'bg-background/60 border-border text-muted-foreground hover:text-foreground'
                )}
              >
                <Icon className="size-3 shrink-0" />
                <span>{src.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5">
          <div className="h-2 w-12 overflow-hidden rounded-full border border-border bg-background" title={t('Level Audio / VAD')}>
            <div
              className="h-full bg-primary transition-all duration-75"
              style={{ width: `${Math.min(100, Math.round(audioLevel))}%` }}
            />
          </div>

          <button
            type="button"
            onClick={onToggleAutoVad}
            className={cn(
              'h-7 px-2 rounded-md border text-xss font-bold cursor-pointer',
              autoVad
                ? selectedAccent
                : 'bg-background/60 border-border text-muted-foreground'
            )}
            title={t('Segmentasi kalimat otomatis (VAD)')}
          >
            VAD
          </button>

          {(isTauriDesktop || targetApp === 'colony_voice') && (
            <button
              type="button"
              onClick={onToggleInjectToVirtualMic}
              disabled={isTauriDesktop && targetApp !== 'colony_voice' && !hasVirtualMicDetected}
              className={cn(
                'h-7 px-2 rounded-md border text-xss font-bold flex items-center gap-1 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed',
                injectToVirtualMic
                  ? selectedAccent
                  : 'bg-background/60 border-border text-muted-foreground hover:text-foreground'
              )}
              title={
                targetApp === 'colony_voice'
                  ? injectToVirtualMic
                    ? t('Kirim Dub aktif ke room')
                    : t('Kirim suara terjemahan ke room Colony')
                  : hasVirtualMicDetected
                    ? injectToVirtualMic
                      ? t('Injeksi ke Virtual Mic aktif - mic fisik dibisukan')
                      : t('Injeksi suara dub ke Virtual Mic')
                    : t('Pasang VB-Cable / virtual audio cable untuk injeksi suara ke meeting')
              }
            >
              <Cable className="size-3.5" />
              {targetApp === 'colony_voice' ? t('Kirim Dub') : t('VMic')}
            </button>
          )}

          <button
            type="button"
            onClick={onToggleBypassDub}
            className={cn(
              'size-7 rounded-md border flex items-center justify-center cursor-pointer',
              bypassDubAudio
                ? 'bg-warning-solid/15 border-warning-solid/40 text-warning-text'
                : 'bg-background/60 border-border text-muted-foreground hover:text-foreground'
            )}
            title={bypassDubAudio ? t('Audio dubbing di-mute/bypass') : t('Audio dubbing aktif')}
          >
            {bypassDubAudio ? <VolumeX className="size-3.5" /> : <Volume2 className="size-3.5" />}
          </button>

          <Button
            type="button"
            size="sm"
            onClick={() => onToggleRecording()}
            className={cn(
              'h-7 px-3 text-2xs font-bold cursor-pointer',
              isRecording
                ? 'bg-destructive text-destructive-foreground hover:bg-destructive/90'
                : 'bg-primary text-primary-foreground hover:bg-primary/90'
            )}
          >
            {isProcessing ? (
              <Loader2 className="size-3.5 animate-spin mr-1" />
            ) : isRecording ? (
              <MicOff className="size-3.5 mr-1" />
            ) : (
              <Radio className="size-3.5 mr-1" />
            )}
            {isRecording ? t('Stop') : t('Dengar')}
          </Button>
        </div>
      </div>

      <form onSubmit={handleSendManual} className="flex items-center gap-1.5">
        {effectiveMode !== 'live_dub' && effectiveMode !== 'warm_up' && (
          <button
            type="button"
            onClick={() => setManualRole((r) => (r === 'interviewer' ? 'applicant' : 'interviewer'))}
            className="h-7 px-2 rounded-md border border-border bg-background/70 text-xss font-bold shrink-0 cursor-pointer hover:border-accent-cyan"
            title={t('Klik untuk tukar pembicara teks manual')}
          >
            {manualRole === 'interviewer' ? t('Pewawancara') : t('Saya')}
          </button>
        )}
        <Input
          value={quickInput}
          onChange={(e) => setQuickInput(e.target.value)}
          placeholder={
            effectiveMode === 'live_dub'
              ? t('Ketik kalimat Indonesia untuk didubbing instan...')
              : t('Ketik teks manual / uji pertanyaan copilot...')
          }
          className="h-7 text-xs bg-background/70 border-border flex-1"
        />
        <Button
          type="submit"
          size="sm"
          variant="outline"
          disabled={!quickInput.trim() || isProcessing}
          className="size-7 shrink-0 p-0"
        >
          <Send className="size-3" />
        </Button>
      </form>
      </div>
    </div>
  );
}
