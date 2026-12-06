import React, { useState } from 'react';
import {
  Mic,
  MicOff,
  Radio,
  Monitor,
  Users,
  Shield,
  ShieldOff,
  ChevronDown,
  ChevronUp,
  Copy,
  Check,
  Droplet,
  Sparkles,
  Volume2,
  VolumeX,
  Send,
  SlidersHorizontal,
  X,
  Languages,
  ArrowRight,
  Loader2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ScrollArea } from '@/components/ui/scroll-area';
import { cn } from '@/lib/utils';
import { useTranslation } from '@/core/i18n';
import type { AudioCaptureSource } from '@/features/voice/hooks/use-audio-capture-recorder';
import type { CopilotMode, CopilotTargetApp } from '@/features/copilot/api/copilot-api';

export interface CopilotTurnEntry {
  id: string;
  originalQuestion: string;
  translatedQuestionId: string;
  bullets: string[];
  warmupFeedback?: string;
  latencyMs?: number;
  createdAt: string;
}

export interface CopilotDubSubtitleEntry {
  id: string;
  sourceText: string;
  translatedText: string;
  ttsProvider?: string;
  createdAt: string;
}

export interface CopilotFloatingHudProps {
  activeTab: 'warm_up' | 'interview' | 'live_dub';
  liveDubToggle: boolean;
  effectiveMode: CopilotMode;
  targetApp: CopilotTargetApp;
  planTier: string;
  dewMinutesRemaining: number;
  warmupSecondsRemaining: number | null;
  freeTrialRemainingSeconds: number;
  isTrialSession: boolean;
  isTauriDesktop: boolean;
  stealthEnabled: boolean;
  wsConnected: boolean;
  isRecording: boolean;
  isProcessing: boolean;
  activeSource: AudioCaptureSource;
  audioLevel: number;
  autoVad: boolean;
  bypassDubAudio: boolean;
  answerLanguage: 'id' | 'en';
  latestQuestion: CopilotTurnEntry | null;
  historyTurns: CopilotTurnEntry[];
  latestSubtitle: CopilotDubSubtitleEntry | null;
  hasVirtualMicDetected?: boolean;
  onTabChange: (tab: 'warm_up' | 'interview' | 'live_dub') => void;
  onLiveDubToggleChange: (enabled: boolean) => void;
  onToggleStealth: () => void;
  onOpenLauncher: () => void;
  onOpenTopup?: () => void;
  onToggleRecording: (source?: AudioCaptureSource) => void;
  onChangeSource: (src: AudioCaptureSource) => void;
  onToggleAutoVad: () => void;
  onToggleBypassDub: () => void;
  onToggleAnswerLanguage: () => void;
  onSubmitManualPrompt: (role: 'interviewer' | 'applicant', text: string) => void;
  onRequestNextWarmup?: () => void;
  onClose?: () => void;
  isFloating?: boolean;
}

function fmtCountdown(sec: number | null | undefined): string {
  if (sec === null || sec === undefined) return '∞';
  const clamped = Math.max(0, Math.floor(sec));
  const m = Math.floor(clamped / 60);
  const s = clamped % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function CopilotFloatingHud({
  activeTab,
  liveDubToggle,
  effectiveMode,
  targetApp,
  dewMinutesRemaining,
  warmupSecondsRemaining,
  freeTrialRemainingSeconds,
  isTrialSession,
  isTauriDesktop,
  stealthEnabled,
  wsConnected,
  isRecording,
  isProcessing,
  activeSource,
  audioLevel,
  autoVad,
  bypassDubAudio,
  answerLanguage,
  latestQuestion,
  latestSubtitle,
  hasVirtualMicDetected,
  onTabChange,
  onLiveDubToggleChange,
  onToggleStealth,
  onOpenLauncher,
  onOpenTopup,
  onToggleRecording,
  onChangeSource,
  onToggleAutoVad,
  onToggleBypassDub,
  onToggleAnswerLanguage,
  onSubmitManualPrompt,
  onRequestNextWarmup,
  onClose,
  isFloating = false,
}: CopilotFloatingHudProps) {
  const { t } = useTranslation();
  const [showOriginalEn, setShowOriginalEn] = useState(false);
  const [isCvExpandedManual, setIsCvExpandedManual] = useState<boolean | null>(null);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [quickInput, setQuickInput] = useState('');
  const [manualRole, setManualRole] = useState<'interviewer' | 'applicant'>(
    effectiveMode === 'live_dub' ? 'applicant' : 'interviewer'
  );

  // Zone 2 auto-collapses in pure Live Dub mode unless user explicitly opens it
  const showCvZone =
    isCvExpandedManual !== null
      ? isCvExpandedManual
      : effectiveMode !== 'live_dub';

  const handleCopyBullet = (text: string, idx: number) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedIdx(idx);
    setTimeout(() => setCopiedIdx(null), 1400);
  };

  const handleSendManual = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickInput.trim()) return;
    const role = effectiveMode === 'live_dub' ? 'applicant' : effectiveMode === 'warm_up' ? 'applicant' : manualRole;
    onSubmitManualPrompt(role, quickInput.trim());
    setQuickInput('');
  };

  return (
    <div className="flex flex-col h-full bg-card text-foreground select-text overflow-hidden">
      {/* HEADER: 3 Tabs + Live Dub Toggle + Quotas + Stealth */}
      <div className={cn('border-b border-border bg-muted/40 px-3 py-2 space-y-2 shrink-0', isFloating && 'pr-16')}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <span
              className={cn(
                'w-2 h-2 rounded-full shrink-0',
                wsConnected || effectiveMode === 'warm_up' ? 'bg-accent-teal animate-pulse' : 'bg-amber-400'
              )}
              title={wsConnected ? t('WebSocket terhubung') : t('Mode HTTP / lokal')}
            />
            <span className="text-xs font-bold truncate">{t('Atlas Copilot')}</span>
            <Badge
              variant="outline"
              className="text-[9px] uppercase border-accent-cyan/40 text-accent-cyan-text px-1.5 py-0"
            >
              {effectiveMode === 'full_assist'
                ? 'Full Assist'
                : effectiveMode === 'live_dub'
                ? 'Live Dub'
                : effectiveMode === 'warm_up'
                ? 'Warm-up'
                : 'Interview'}
            </Badge>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {/* Warm-up timer OR Dew balance / Trial countdown */}
            {effectiveMode === 'warm_up' ? (
              <div
                className="px-2 py-0.5 rounded-md bg-accent-teal/10 border border-accent-teal/40 text-[10px] font-bold text-accent-teal-text flex items-center gap-1"
                title={t('Sisa kuota harian Warm-up')}
              >
                <Sparkles className="w-3 h-3" />
                <span>{warmupSecondsRemaining === null ? '∞' : fmtCountdown(warmupSecondsRemaining)}</span>
              </div>
            ) : isTrialSession && dewMinutesRemaining <= 0 ? (
              <div className="px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/40 text-[10px] font-bold text-amber-300">
                {t('Trial')} {fmtCountdown(freeTrialRemainingSeconds)}
              </div>
            ) : (
              <button
                type="button"
                onClick={onOpenTopup || onOpenLauncher}
                className="px-2 py-0.5 rounded-md bg-accent-cyan/10 hover:bg-accent-cyan/20 border border-accent-cyan/40 text-[10px] font-bold text-currency-dew-text flex items-center gap-1 cursor-pointer"
                title={t('Saldo Dew — klik untuk isi ulang')}
              >
                <Droplet className="w-3 h-3" />
                <span>{dewMinutesRemaining.toLocaleString()} Dew</span>
              </button>
            )}

            {/* Screen-Share Stealth Indicator */}
            <button
              type="button"
              onClick={onToggleStealth}
              className={cn(
                'h-6 px-1.5 rounded-md border text-[10px] font-semibold flex items-center gap-1 cursor-pointer transition-colors',
                stealthEnabled
                  ? 'bg-accent-teal/15 border-accent-teal/40 text-accent-teal-text'
                  : 'bg-muted/60 border-border text-muted-foreground hover:text-foreground'
              )}
              title={
                isTauriDesktop
                  ? t('Screen-Share Stealth (set_content_protected)')
                  : t('Mode HUD privat (tab terpisah dari screen share)')
              }
            >
              {stealthEnabled ? <Shield className="w-3 h-3" /> : <ShieldOff className="w-3 h-3" />}
              <span className="hidden sm:inline">{t('Stealth')}</span>
            </button>

            <button
              type="button"
              onClick={onOpenLauncher}
              className="w-6 h-6 rounded-md bg-muted/60 hover:bg-muted border border-border flex items-center justify-center text-muted-foreground hover:text-foreground cursor-pointer"
              title={t('Pengaturan / Ganti Preset & CV')}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
            </button>

            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="w-6 h-6 rounded-md hover:bg-muted flex items-center justify-center text-muted-foreground hover:text-foreground cursor-pointer"
                title={t('Tutup HUD')}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* 3 Single-Row Tabs + Live Dub Toggle Switch */}
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <Tabs
            value={activeTab}
            onValueChange={(v) => {
              setIsCvExpandedManual(null);
              onTabChange(v as 'warm_up' | 'interview' | 'live_dub');
            }}
          >
            <TabsList className="h-8 bg-background/70 border border-border p-0.5 flex-nowrap">
              <TabsTrigger value="warm_up" className="h-6.5 px-2.5 text-[11px] font-semibold">
                {t('Warm-up')}
              </TabsTrigger>
              <TabsTrigger value="interview" className="h-6.5 px-2.5 text-[11px] font-semibold">
                {t('Interview')}
              </TabsTrigger>
              <TabsTrigger value="live_dub" className="h-6.5 px-2.5 text-[11px] font-semibold">
                {t('Live Dub')}
              </TabsTrigger>
            </TabsList>
          </Tabs>

          {activeTab !== 'warm_up' && (
            <label className="flex items-center gap-1.5 text-[11px] font-semibold cursor-pointer select-none px-2 py-1 rounded-md bg-background/60 border border-border">
              <Languages className="w-3 h-3 text-accent-cyan-text" />
              <span className="text-muted-foreground">{t('Live Dub')}</span>
              <Switch
                size="sm"
                checked={liveDubToggle}
                onCheckedChange={(checked) => {
                  setIsCvExpandedManual(null);
                  onLiveDubToggleChange(checked);
                }}
                aria-label={t('Toggle Live Dub TTS')}
              />
            </label>
          )}
        </div>
      </div>

      {/* BODY: ZONE 1 + ZONE 2 */}
      <ScrollArea className="flex-1 min-h-0">
        <div className="p-3 space-y-2.5">
          {/* ZONE 1 (Top): Interviewer Translated Question Bubble / Warm-up Prompt */}
          <div className="rounded-xl border border-border bg-muted/25 p-3 space-y-2" aria-live="polite">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-accent-cyan-text">
                  {activeTab === 'warm_up' ? t('AI Mock Interviewer') : t('Pertanyaan Pewawancara (ID)')}
                </span>
                {latestQuestion?.latencyMs ? (
                  <Badge variant="outline" className="text-[9px] px-1 py-0 border-accent-teal/40 text-accent-teal-text">
                    {latestQuestion.latencyMs}ms
                  </Badge>
                ) : null}
              </div>

              <div className="flex items-center gap-1.5">
                {activeTab === 'warm_up' && onRequestNextWarmup && (
                  <button
                    type="button"
                    onClick={onRequestNextWarmup}
                    disabled={isProcessing}
                    className="px-2 py-0.5 rounded bg-accent-teal/15 hover:bg-accent-teal/25 border border-accent-teal/40 text-[10px] font-bold text-accent-teal-text cursor-pointer"
                  >
                    {t('Pertanyaan Berikutnya')}
                  </button>
                )}
                {latestQuestion?.originalQuestion && (
                  <button
                    type="button"
                    onClick={() => setShowOriginalEn((v) => !v)}
                    className={cn(
                      'px-1.5 py-0.5 rounded border text-[10px] font-bold cursor-pointer',
                      showOriginalEn
                        ? 'bg-accent-cyan/15 border-accent-cyan text-accent-cyan-text'
                        : 'bg-background/60 border-border text-muted-foreground hover:text-foreground'
                    )}
                  >
                    {showOriginalEn ? t('Sembunyikan EN') : t('Lihat EN')}
                  </button>
                )}
              </div>
            </div>

            {latestQuestion ? (
              <div className="space-y-1.5">
                <p className="text-xs sm:text-[13px] font-medium leading-relaxed text-foreground">
                  {latestQuestion.translatedQuestionId || latestQuestion.originalQuestion}
                </p>
                {showOriginalEn && latestQuestion.originalQuestion && (
                  <p className="text-[11px] text-muted-foreground italic border-l-2 border-accent-cyan/40 pl-2">
                    {latestQuestion.originalQuestion}
                  </p>
                )}
                {latestQuestion.warmupFeedback && (
                  <div className="rounded-lg bg-accent-teal/10 border border-accent-teal/30 px-2.5 py-1.5 text-[11px] text-accent-teal-text">
                    <span className="font-bold">{t('Feedback:')} </span>
                    {latestQuestion.warmupFeedback}
                  </div>
                )}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                {activeTab === 'warm_up'
                  ? t('Klik Rekam atau "Pertanyaan Berikutnya" untuk mulai latihan wawancara tanpa memotong Dew.')
                  : t('Mulai dengarkan pewawancara (Tab Audio / Mic) atau ketik pertanyaan di bawah.')}
              </p>
            )}
          </div>

          {/* ZONE 2 (Middle - Collapsible CV Bullets): Auto-collapses in pure Live Dub */}
          <div className="rounded-xl border border-border bg-muted/20 overflow-hidden">
            <button
              type="button"
              onClick={() => setIsCvExpandedManual(!showCvZone)}
              className="w-full px-3 py-2 flex items-center justify-between gap-2 text-left hover:bg-muted/30 cursor-pointer"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-[10px] font-bold uppercase tracking-wider text-accent-cyan-text truncate">
                  {t('Poin Jawaban Berbasis CV')}
                </span>
                {effectiveMode === 'live_dub' && !showCvZone && (
                  <Badge variant="outline" className="text-[9px] text-muted-foreground">
                    {t('Ringkas (Live Dub)')}
                  </Badge>
                )}
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {showCvZone && (
                  <span
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleAnswerLanguage();
                    }}
                    className="px-1.5 py-0.5 rounded bg-background/70 border border-border text-[9px] font-bold uppercase text-foreground hover:border-accent-cyan"
                  >
                    {answerLanguage}
                  </span>
                )}
                {showCvZone ? (
                  <ChevronUp className="w-3.5 h-3.5 text-muted-foreground" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />
                )}
              </div>
            </button>

            {showCvZone && (
              <div className="px-3 pb-3 pt-1 space-y-1.5 border-t border-border/60">
                {latestQuestion?.bullets && latestQuestion.bullets.length > 0 ? (
                  latestQuestion.bullets.map((b, i) => (
                    <div
                      key={`${i}-${b.slice(0, 12)}`}
                      className="flex items-start justify-between gap-2 rounded-lg border border-accent-cyan/25 bg-accent-cyan/5 px-2.5 py-2"
                    >
                      <p className="text-xs leading-snug text-foreground">
                        <span className="text-accent-cyan-text font-bold mr-1.5">•</span>
                        {b}
                      </p>
                      <button
                        type="button"
                        onClick={() => handleCopyBullet(b, i)}
                        className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground shrink-0 cursor-pointer"
                        title={t('Salin poin')}
                      >
                        {copiedIdx === i ? (
                          <Check className="w-3 h-3 text-accent-teal-text" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                      </button>
                    </div>
                  ))
                ) : (
                  <p className="text-[11px] text-muted-foreground py-1">
                    {t('2–3 poin jawaban ringkas (<400ms) yang disesuaikan dengan CV Anda akan muncul di sini.')}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </ScrollArea>

      {/* ZONE 3 (Bottom): Live Mic / VAD, Bypass / Mute, & Dubbed Subtitles */}
      <div className="border-t border-border bg-muted/35 p-3 space-y-2 shrink-0">
        {/* Dubbed Subtitle Strip */}
        {(effectiveMode === 'live_dub' || effectiveMode === 'full_assist' || latestSubtitle) && (
          <div
            className="rounded-lg border border-accent-teal/35 bg-accent-teal/10 px-2.5 py-2 space-y-1"
            aria-live="polite"
          >
            <div className="flex items-center justify-between gap-2 text-[10px]">
              <span className="font-bold text-accent-teal-text flex items-center gap-1">
                <Volume2 className="w-3 h-3" />
                {t('Subtitle Dubbing Keluar')} ({targetApp.replace('_', ' ')})
              </span>
              {hasVirtualMicDetected && (
                <Badge variant="outline" className="text-[9px] border-accent-teal/40 text-accent-teal-text px-1 py-0">
                  VB-Cable Ready
                </Badge>
              )}
            </div>
            {latestSubtitle ? (
              <div className="text-xs space-y-0.5">
                <div className="text-[11px] text-muted-foreground flex items-center gap-1 truncate">
                  <span>{latestSubtitle.sourceText}</span>
                  <ArrowRight className="w-3 h-3 shrink-0" />
                </div>
                <div className="font-semibold text-foreground">{latestSubtitle.translatedText}</div>
              </div>
            ) : (
              <p className="text-[11px] text-muted-foreground">
                {t('Bicara bahasa Indonesia — suara terjemahan Inggris Kokoro-82M siap dikirim.')}
              </p>
            )}
          </div>
        )}

        {/* Controls Row: Mic/Tab/Peers + VAD + Bypass/Mute + Record CTA */}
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
                    'h-7 px-2 rounded-md border text-[11px] font-semibold flex items-center gap-1 cursor-pointer transition-colors',
                    selected
                      ? 'bg-accent-cyan/15 border-accent-cyan text-accent-cyan-text'
                      : 'bg-background/60 border-border text-muted-foreground hover:text-foreground'
                  )}
                >
                  <Icon className="w-3 h-3 shrink-0" />
                  <span>{src.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5">
            {/* VU Bar */}
            <div className="w-12 h-2 rounded-full bg-background border border-border overflow-hidden" title={t('Level Audio / VAD')}>
              <div
                className="h-full bg-accent-cyan transition-all duration-75"
                style={{ width: `${Math.min(100, Math.round(audioLevel))}%` }}
              />
            </div>

            <button
              type="button"
              onClick={onToggleAutoVad}
              className={cn(
                'h-7 px-2 rounded-md border text-[10px] font-bold cursor-pointer',
                autoVad
                  ? 'bg-accent-teal/15 border-accent-teal/40 text-accent-teal-text'
                  : 'bg-background/60 border-border text-muted-foreground'
              )}
              title={t('Segmentasi kalimat otomatis (VAD)')}
            >
              VAD
            </button>

            <button
              type="button"
              onClick={onToggleBypassDub}
              className={cn(
                'h-7 w-7 rounded-md border flex items-center justify-center cursor-pointer',
                bypassDubAudio
                  ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                  : 'bg-background/60 border-border text-muted-foreground hover:text-foreground'
              )}
              title={bypassDubAudio ? t('Audio dubbing di-mute/bypass') : t('Audio dubbing aktif')}
            >
              {bypassDubAudio ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            </button>

            <Button
              type="button"
              size="sm"
              onClick={() => onToggleRecording()}
              className={cn(
                'h-7 px-3 text-[11px] font-bold cursor-pointer',
                isRecording
                  ? 'bg-destructive text-destructive-foreground hover:bg-destructive/90'
                  : 'bg-accent-cyan text-accent-cyan-foreground hover:bg-accent-cyan/90'
              )}
            >
              {isProcessing ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" />
              ) : isRecording ? (
                <MicOff className="w-3.5 h-3.5 mr-1" />
              ) : (
                <Radio className="w-3.5 h-3.5 mr-1" />
              )}
              {isRecording ? t('Stop') : t('Dengar')}
            </Button>
          </div>
        </div>

        {/* Manual prompt / text fallback input */}
        <form onSubmit={handleSendManual} className="flex items-center gap-1.5">
          {effectiveMode !== 'live_dub' && effectiveMode !== 'warm_up' && (
            <button
              type="button"
              onClick={() => setManualRole((r) => (r === 'interviewer' ? 'applicant' : 'interviewer'))}
              className="h-7 px-2 rounded-md border border-border bg-background/70 text-[10px] font-bold shrink-0 cursor-pointer hover:border-accent-cyan"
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
            className="h-7 w-7 p-0 shrink-0"
          >
            <Send className="w-3 h-3" />
          </Button>
        </form>
      </div>
    </div>
  );
}
