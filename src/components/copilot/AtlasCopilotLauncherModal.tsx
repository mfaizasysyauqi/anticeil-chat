import React, { useState, useRef } from 'react';
import {
  Sparkles,
  Briefcase,
  Languages,
  Layers,
  Upload,
  FileText,
  Droplet,
  Shield,
  Lock,
  Plus,
  Trash2,
  CheckCircle2,
  Loader2,
  Volume2,
  Radio,
  Monitor,
  Video,
  MessageSquare,
  Zap,
  ExternalLink,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { useTranslation } from '@/core/i18n';
import { toast } from 'sonner';
import {
  copilotApi,
  type CopilotEntitlementStateDto,
  type CopilotMode,
  type CopilotTargetApp,
  type ParsedCvSummary,
} from '@/features/copilot/api/copilot-api';

export interface AtlasCopilotLauncherModalProps {
  state: CopilotEntitlementStateDto | null;
  cvProfile: ParsedCvSummary | null;
  selectedMode: CopilotMode;
  selectedTargetApp: CopilotTargetApp;
  selectedVoiceId: string;
  targetRole: string;
  isStarting: boolean;
  isCompact?: boolean;
  hasActiveCall?: boolean;
  onSelectMode: (mode: CopilotMode) => void;
  onSelectTargetApp: (app: CopilotTargetApp) => void;
  onSelectVoiceId: (voiceId: string) => void;
  onTargetRoleChange: (role: string) => void;
  onCvUpdated: (cv: ParsedCvSummary | null) => void;
  onStateUpdated: (next: CopilotEntitlementStateDto) => void;
  onLaunch: (mode: CopilotMode) => void;
}

const PRESET_CARDS: Array<{
  mode: CopilotMode;
  titleKey: string;
  badgeKey: string;
  costKey: string;
  descKey: string;
  accentClass: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    mode: 'warm_up',
    titleKey: 'Warm-up',
    badgeKey: 'Practice',
    costKey: '15m Free / Day',
    descKey: 'Latihan wawancara AI pakai Web Speech lokal. Tanpa potong Dew.',
    accentClass: 'border-accent-teal/40 bg-accent-teal/5 hover:border-accent-teal',
    icon: Sparkles,
  },
  {
    mode: 'interview',
    titleKey: 'Interview',
    badgeKey: 'CV Copilot',
    costKey: '0.5 Dew / Min',
    descKey: 'Transkrip & terjemahan EN→ID + saran 2–3 poin jawaban CV (<400ms).',
    accentClass: 'border-accent-cyan/40 bg-accent-cyan/5 hover:border-accent-cyan',
    icon: Briefcase,
  },
  {
    mode: 'live_dub',
    titleKey: 'Live Dub',
    badgeKey: 'Voice Bridge',
    costKey: '1.0 Dew / Min',
    descKey: 'Bicara Indonesia → AI dubbing suara natural Inggris via Kokoro TTS.',
    accentClass: 'border-sky-500/40 bg-sky-500/5 hover:border-sky-400',
    icon: Languages,
  },
  {
    mode: 'full_assist',
    titleKey: 'Full Assist',
    badgeKey: 'Interview + Dub',
    costKey: '1.0 Dew / Min',
    descKey: 'Terjemahan pertanyaan + poin jawaban CV + dubbing suara Inggris real-time.',
    accentClass: 'border-primary/50 bg-primary/10 hover:border-primary',
    icon: Layers,
  },
];

const TARGET_APPS: Array<{
  id: CopilotTargetApp;
  labelKey: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'colony_voice', labelKey: 'Colony Voice', icon: Radio },
  { id: 'google_meet', labelKey: 'Google Meet', icon: Video },
  { id: 'zoom', labelKey: 'Zoom', icon: Monitor },
  { id: 'discord', labelKey: 'Discord', icon: MessageSquare },
];

function formatTimerShort(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined) return '∞';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function AtlasCopilotLauncherModal({
  state,
  cvProfile,
  selectedMode,
  selectedTargetApp,
  selectedVoiceId,
  targetRole,
  isStarting,
  isCompact = false,
  onSelectMode,
  onSelectTargetApp,
  onSelectVoiceId,
  onTargetRoleChange,
  onCvUpdated,
  onStateUpdated,
  onLaunch,
}: AtlasCopilotLauncherModalProps) {
  const { t } = useTranslation();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isParsingCv, setIsParsingCv] = useState(false);
  const [showPasteCv, setShowPasteCv] = useState(false);
  const [rawCvText, setRawCvText] = useState('');
  const [isDragging, setIsDragging] = useState(false);

  const [isTopupOpen, setIsTopupOpen] = useState(false);
  const [topupBusyPack, setTopupBusyPack] = useState<string | null>(null);
  const [pendingOrder, setPendingOrder] = useState<{
    orderId: string;
    paymentId?: string;
    paymentUrl?: string;
  } | null>(null);

  const [cloneName, setCloneName] = useState('');
  const [cloneBaseVoice, setCloneBaseVoice] = useState('bm_daniel');
  const [cloneTimbreStyle, setCloneTimbreStyle] = useState<'balanced' | 'warm' | 'crisp'>('balanced');
  const [isCloningVoice, setIsCloningVoice] = useState(false);

  const planTier = state?.wallet?.planTier || 'free';
  const dewMins = state?.dewMinutesRemaining ?? 0;
  const warmupLeft = state?.warmupSecondsRemaining;

  const handleCvFile = async (file: File) => {
    if (!file) return;
    if (file.size > 6 * 1024 * 1024) {
      toast.error(t('Ukuran file CV maksimal 6 MB.'));
      return;
    }
    setIsParsingCv(true);
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Read failed'));
        reader.readAsDataURL(file);
      });
      const parsed = await copilotApi.parseCv({
        fileName: file.name,
        mimeType: file.type,
        fileBase64: base64,
        roleHint: targetRole,
      });
      onCvUpdated(parsed);
      toast.success(t('CV berhasil diringkas untuk konteks Copilot!'));
    } catch (err: any) {
      toast.error(err?.message || t('Gagal mengekstrak CV.'));
    } finally {
      setIsParsingCv(false);
    }
  };

  const handleParseRawCv = async () => {
    if (!rawCvText.trim() || rawCvText.trim().length < 20) {
      toast.error(t('Tempel minimal 20 karakter teks CV Anda.'));
      return;
    }
    setIsParsingCv(true);
    try {
      const parsed = await copilotApi.parseCv({
        rawText: rawCvText.trim(),
        roleHint: targetRole,
      });
      onCvUpdated(parsed);
      setShowPasteCv(false);
      setRawCvText('');
      toast.success(t('Ringkasan CV diperbarui!'));
    } catch (err: any) {
      toast.error(err?.message || t('Gagal memproses teks CV.'));
    } finally {
      setIsParsingCv(false);
    }
  };

  const handleTopupCheckout = async (packId: string, gateway: 'mayar' | 'midtrans') => {
    setTopupBusyPack(`${packId}:${gateway}`);
    try {
      const res = await copilotApi.topupCheckout({
        packId,
        gateway,
        redirectUrl: typeof window !== 'undefined' ? window.location.href : undefined,
      });
      if (!res.configured) {
        toast.info(res.message || t('Gateway pembayaran belum dikonfigurasi pada server.'));
        return;
      }
      setPendingOrder({
        orderId: res.orderId,
        paymentId: res.paymentId,
        paymentUrl: res.paymentUrl,
      });
      if (res.paymentUrl) {
        window.open(res.paymentUrl, '_blank', 'noopener,noreferrer');
      }
    } catch (err: any) {
      toast.error(err?.message || t('Gagal memulai checkout Interview Pass.'));
    } finally {
      setTopupBusyPack(null);
    }
  };

  const handleVerifyPendingTopup = async () => {
    if (!pendingOrder) return;
    setTopupBusyPack('verify');
    try {
      const res = await copilotApi.topupVerify({
        orderId: pendingOrder.orderId,
        paymentId: pendingOrder.paymentId,
      });
      if (res.ok && res.status === 'settlement') {
        if (res.state) onStateUpdated(res.state);
        toast.success(t('Saldo Dew berhasil ditambahkan!'));
        setPendingOrder(null);
        setIsTopupOpen(false);
      } else {
        toast.info(res.message || t('Pembayaran masih menunggu penyelesaian.'));
      }
    } catch (err: any) {
      toast.error(err?.message || t('Gagal memverifikasi top-up Dew.'));
    } finally {
      setTopupBusyPack(null);
    }
  };

  const handleAddCloneVoice = async () => {
    if (!cloneName.trim()) return;
    setIsCloningVoice(true);
    try {
      const res = await copilotApi.cloneVoice({
        name: cloneName.trim(),
        language: 'en',
        baseVoiceId: cloneBaseVoice,
        timbreStyle: cloneTimbreStyle,
      });
      onStateUpdated(res.state);
      onSelectVoiceId(res.id);
      setCloneName('');
      toast.success(t('Profil suara kustom Royal berhasil dibuat.'));
    } catch (err: any) {
      toast.error(err?.message || t('Gagal membuat profil suara kustom.'));
    } finally {
      setIsCloningVoice(false);
    }
  };

  const handleDeleteCloneVoice = async (voiceId: string) => {
    try {
      const res = await copilotApi.deleteClonedVoice(voiceId);
      onStateUpdated(res.state);
      if (selectedVoiceId === voiceId) onSelectVoiceId('kokoro_af_heart');
      toast.success(t('Profil suara dihapus.'));
    } catch (err: any) {
      toast.error(err?.message || t('Gagal menghapus profil suara.'));
    }
  };

  return (
    <div className="flex flex-col h-full bg-card text-foreground overflow-hidden">
      {/* Header Status Strip */}
      <div className={cn('border-b border-border bg-muted/30 shrink-0', isCompact ? 'p-3 pr-16' : 'px-5 py-4')}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-accent-cyan/15 border border-accent-cyan/40 flex items-center justify-center text-accent-cyan-text shrink-0">
              <Zap className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold tracking-tight truncate">{t('Atlas Copilot')}</h2>
                <Badge
                  variant="outline"
                  className="text-[10px] uppercase font-bold border-accent-cyan/40 text-accent-cyan-text bg-accent-cyan/10"
                >
                  {planTier}
                </Badge>
                {state?.ssoEnabled && (
                  <Badge variant="outline" className="text-[10px] border-accent-teal/40 text-accent-teal-text">
                    SSO
                  </Badge>
                )}
              </div>
              <p className="text-[11px] text-muted-foreground truncate">
                {t('Pilih mode untuk membuka popup adaptif & pipeline audio terpadu')}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <div
              className="px-2 py-1 rounded-md bg-muted/60 border border-border text-[11px] font-semibold flex items-center gap-1 text-accent-teal-text"
              title={t('Sisa kuota gratis Warm-up hari ini')}
            >
              <Sparkles className="w-3 h-3 shrink-0" />
              <span>
                {warmupLeft === null ? t('Warm-up ∞') : `${formatTimerShort(warmupLeft)}`}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setIsTopupOpen(true)}
              className="px-2.5 py-1 rounded-md bg-accent-cyan/10 hover:bg-accent-cyan/20 border border-accent-cyan/40 text-[11px] font-bold flex items-center gap-1 text-currency-dew-text cursor-pointer transition-colors"
            >
              <Droplet className="w-3 h-3 shrink-0" />
              <span>{dewMins.toLocaleString()} Dew</span>
              <Plus className="w-3 h-3 ml-0.5" />
            </button>
          </div>
        </div>

        {state?.circuitBreaker?.tripped && planTier === 'free' && (
          <div className="mt-2 px-2.5 py-1.5 rounded-md bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-300">
            {t('Trafik uji coba gratis sedang padat — paket Dew tetap prioritas instan.')}
          </div>
        )}
      </div>

      <ScrollArea className="flex-1 min-h-0">
        <div className={cn('space-y-4', isCompact ? 'p-3' : 'p-5 max-w-4xl mx-auto')}>
          {/* 4 Preset Mode Cards */}
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground mb-2">
              {t('1. Pilih Preset Mode (4 in 1)')}
            </div>
            <div className={cn('grid gap-2.5', isCompact ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1 sm:grid-cols-2')}>
              {PRESET_CARDS.map((card) => {
                const Icon = card.icon;
                const isSelected = selectedMode === card.mode;
                const costText =
                  card.mode === 'warm_up' && planTier !== 'free'
                    ? t('Unlimited')
                    : t(card.costKey);

                return (
                  <button
                    key={card.mode}
                    type="button"
                    onClick={() => onSelectMode(card.mode)}
                    onDoubleClick={() => onLaunch(card.mode)}
                    className={cn(
                      'text-left rounded-xl border p-3 transition-all cursor-pointer flex flex-col gap-1.5 min-h-[84px]',
                      isSelected
                        ? `${card.accentClass} ring-2 ring-accent-cyan/60 shadow-sm`
                        : 'border-border bg-muted/20 hover:bg-muted/40'
                    )}
                  >
                    <div className="flex items-center justify-between gap-2 w-full">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={cn(
                            'w-7 h-7 rounded-lg flex items-center justify-center shrink-0',
                            isSelected ? 'bg-accent-cyan/20 text-accent-cyan-text' : 'bg-muted text-muted-foreground'
                          )}
                        >
                          <Icon className="w-4 h-4" />
                        </span>
                        <span className="font-bold text-xs sm:text-sm truncate">{t(card.titleKey)}</span>
                      </div>
                      <Badge
                        variant="outline"
                        className={cn(
                          'text-[10px] shrink-0 font-semibold',
                          card.mode === 'warm_up'
                            ? 'border-accent-teal/40 text-accent-teal-text'
                            : 'border-accent-cyan/30 text-accent-cyan-text'
                        )}
                      >
                        {costText}
                      </Badge>
                    </div>
                    <p className="text-[11px] text-muted-foreground leading-snug">{t(card.descKey)}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Target App Selector */}
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground mb-2">
              {t('2. Target Aplikasi Audio / Meeting')}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {TARGET_APPS.map((appItem) => {
                const AppIcon = appItem.icon;
                const active = selectedTargetApp === appItem.id;
                return (
                  <button
                    key={appItem.id}
                    type="button"
                    onClick={() => onSelectTargetApp(appItem.id)}
                    className={cn(
                      'h-9 px-2.5 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors',
                      active
                        ? 'bg-accent-cyan/15 border-accent-cyan text-accent-cyan-text'
                        : 'bg-muted/20 border-border text-muted-foreground hover:text-foreground hover:bg-muted/40'
                    )}
                  >
                    <AppIcon className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{t(appItem.labelKey)}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* CV Dropzone & Target Role */}
          <div className="rounded-xl border border-border bg-muted/20 p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                {t('3. Konteks CV & Posisi Target (Opsional untuk Live Dub)')}
              </div>
              <button
                type="button"
                onClick={() => setShowPasteCv((v) => !v)}
                className="text-[11px] font-semibold text-accent-cyan-text hover:underline cursor-pointer"
              >
                {showPasteCv ? t('Tutup input teks') : t('Tempel teks CV')}
              </button>
            </div>

            <Input
              value={targetRole}
              onChange={(e) => onTargetRoleChange(e.target.value)}
              placeholder={t('Posisi dilamar, mis. Senior Backend Engineer (Node/Postgres)...')}
              className="h-8 text-xs bg-background/70 border-border"
            />

            {showPasteCv ? (
              <div className="space-y-2">
                <textarea
                  value={rawCvText}
                  onChange={(e) => setRawCvText(e.target.value)}
                  rows={3}
                  placeholder={t('Tempel ringkasan pengalaman, proyek, dan angka metrik Anda...')}
                  className="w-full rounded-lg border border-border bg-background/70 p-2 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-accent-cyan"
                />
                <div className="flex justify-end gap-2">
                  <Button
                    type="button"
                    size="sm"
                    onClick={handleParseRawCv}
                    disabled={isParsingCv}
                    className="h-7 text-xs bg-accent-cyan text-accent-cyan-foreground hover:bg-accent-cyan/90"
                  >
                    {isParsingCv ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" /> : null}
                    {t('Simpan & Ringkas CV')}
                  </Button>
                </div>
              </div>
            ) : (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  const f = e.dataTransfer?.files?.[0];
                  if (f) void handleCvFile(f);
                }}
                onClick={() => fileInputRef.current?.click()}
                className={cn(
                  'rounded-lg border border-dashed p-3 text-center cursor-pointer transition-colors',
                  isDragging
                    ? 'border-accent-cyan bg-accent-cyan/10'
                    : 'border-border hover:border-accent-cyan/50 hover:bg-muted/30'
                )}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.docx,.txt,.md,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleCvFile(f);
                    e.currentTarget.value = '';
                  }}
                />
                {isParsingCv ? (
                  <div className="flex items-center justify-center gap-2 text-xs text-accent-cyan-text py-1">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>{t('Mengekstrak & meringkas CV dengan Llama 3.3 70B...')}</span>
                  </div>
                ) : cvProfile ? (
                  <div className="text-left space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-foreground flex items-center gap-1.5 truncate">
                        <FileText className="w-3.5 h-3.5 text-accent-cyan-text shrink-0" />
                        <span className="truncate">{cvProfile.fileName || cvProfile.headline}</span>
                      </span>
                      <span className="text-[10px] text-accent-teal-text font-semibold shrink-0 flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" />
                        {t('Siap (<400ms)')}
                      </span>
                    </div>
                    <p className="text-[11px] text-muted-foreground line-clamp-2">{cvProfile.summaryText}</p>
                    {cvProfile.skills.length > 0 && (
                      <div className="flex flex-wrap gap-1 pt-0.5">
                        {cvProfile.skills.slice(0, 6).map((s) => (
                          <Badge key={s} variant="secondary" className="text-[10px] px-1.5 py-0">
                            {s}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-1 py-1 text-muted-foreground">
                    <Upload className="w-4 h-4 text-accent-cyan-text" />
                    <span className="text-xs font-medium text-foreground">
                      {t('Drop CV PDF / DOCX / TXT di sini atau klik untuk pilih')}
                    </span>
                    <span className="text-[10px]">
                      {t('Diekstrak menjadi ringkasan JSON ringkas agar respons copilot super cepat')}
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Kokoro Voice Selector + Royal Cloning */}
          <div className="rounded-xl border border-border bg-muted/20 p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <Volume2 className="w-3.5 h-3.5 text-accent-cyan-text" />
                {t('Suara Output Kokoro-82M TTS')}
              </span>
              <span className="text-[10px] text-muted-foreground">
                {planTier === 'royal'
                  ? t('{{used}}/2 Custom Clone aktif', { used: state?.customCloneUsedSlots || 0 })
                  : t('Upgrade untuk Voice Pack & Clone')}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {(state?.voices || []).map((v) => {
                const active = selectedVoiceId === v.id;
                return (
                  <div
                    key={v.id}
                    className={cn(
                      'flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border text-xs transition-colors',
                      active
                        ? 'bg-accent-cyan/15 border-accent-cyan text-foreground'
                        : v.unlocked
                        ? 'bg-background/50 border-border hover:bg-muted/40'
                        : 'bg-background/20 border-border/60 opacity-65'
                    )}
                  >
                    <button
                      type="button"
                      disabled={!v.unlocked}
                      onClick={() => onSelectVoiceId(v.id)}
                      className="flex-1 text-left flex items-center gap-1.5 min-w-0 cursor-pointer disabled:cursor-not-allowed"
                    >
                      {!v.unlocked ? <Lock className="w-3 h-3 shrink-0 text-muted-foreground" /> : null}
                      <span className="truncate font-medium">{v.name}</span>
                    </button>
                    <div className="flex items-center gap-1 shrink-0">
                      <Badge variant="outline" className="text-[9px] uppercase">
                        {v.provider === 'custom_clone' ? 'Clone' : v.requiredTier}
                      </Badge>
                      {v.provider === 'custom_clone' && v.ownerUserId === state?.wallet?.userId && (
                        <button
                          type="button"
                          onClick={() => void handleDeleteCloneVoice(v.id)}
                          className="p-0.5 text-muted-foreground hover:text-destructive cursor-pointer"
                          title={t('Hapus clone')}
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {planTier === 'royal' && (state?.customCloneUsedSlots || 0) < 2 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <Input
                  value={cloneName}
                  onChange={(e) => setCloneName(e.target.value)}
                  placeholder={t('Nama suara custom clone (Slot Royal)...')}
                  className="h-7 text-xs bg-background/70 flex-1 min-w-[140px]"
                />
                <select
                  value={cloneBaseVoice}
                  onChange={(e) => setCloneBaseVoice(e.target.value)}
                  className="h-7 px-2 rounded-md border border-border bg-background/70 text-[11px] text-foreground cursor-pointer"
                  title={t('Basis Timbre Kokoro')}
                >
                  <option value="bm_daniel">Daniel (UK Exec)</option>
                  <option value="am_michael">Michael (US Exec)</option>
                  <option value="af_bella">Bella (US Warm)</option>
                  <option value="af_heart">Heart (Clear Neutral)</option>
                  <option value="bm_george">George (UK Deep)</option>
                </select>
                <select
                  value={cloneTimbreStyle}
                  onChange={(e) => setCloneTimbreStyle(e.target.value as 'balanced' | 'warm' | 'crisp')}
                  className="h-7 px-2 rounded-md border border-border bg-background/70 text-[11px] text-foreground cursor-pointer"
                  title={t('Karakter Kecepatan & Nada')}
                >
                  <option value="balanced">{t('Balanced')}</option>
                  <option value="warm">{t('Warm (-6%)')}</option>
                  <option value="crisp">{t('Crisp (+6%)')}</option>
                </select>
                <Button
                  type="button"
                  size="sm"
                  onClick={handleAddCloneVoice}
                  disabled={isCloningVoice || !cloneName.trim()}
                  className="h-7 text-xs bg-accent-teal text-accent-teal-foreground hover:bg-accent-teal/90 shrink-0"
                >
                  {isCloningVoice ? <Loader2 className="w-3 h-3 animate-spin" /> : t('+ Clone')}
                </Button>
              </div>
            )}
          </div>
        </div>
      </ScrollArea>

      {/* Footer Launch Bar */}
      <div className="border-t border-border bg-muted/30 px-4 py-3 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground min-w-0">
          <Shield className="w-3.5 h-3.5 text-accent-teal-text shrink-0" />
          <span className="truncate">
            {selectedMode === 'warm_up'
              ? t('Mode lokal 0 Dew · Kuota harian')
              : selectedMode === 'interview'
              ? t('0.5 Dew/mnt · Tanpa dubbing suara')
              : t('1.0 Dew/mnt · Kokoro-82M aktif')}
          </span>
        </div>
        <Button
          type="button"
          onClick={() => onLaunch(selectedMode)}
          disabled={isStarting}
          className="h-9 px-4 text-xs font-bold bg-accent-cyan text-accent-cyan-foreground hover:bg-accent-cyan/90 shrink-0 cursor-pointer"
        >
          {isStarting ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" /> : null}
          {t('Buka Atlas Copilot')}
        </Button>
      </div>

      {/* Pay-as-you-go Interview Pass / Dew Top-Up Dialog */}
      <Dialog open={isTopupOpen} onOpenChange={setIsTopupOpen}>
        <DialogContent className="bg-card border-border text-foreground max-w-md z-[220]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base">
              <Droplet className="w-4 h-4 text-currency-dew-text" />
              <span>{t('Isi Saldo Dew (Interview Pass)')}</span>
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              {t('Bayar per pemakaian tanpa wajib langganan bulanan. Nectar & Royal mendapat diskon 15%.')}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2.5 py-2">
            {(state?.topupPacks || []).map((pack) => (
              <div
                key={pack.id}
                className="rounded-xl border border-border bg-muted/25 p-3 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold">{pack.name}</div>
                    <div className="text-[11px] text-muted-foreground">{pack.tagline}</div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs font-bold text-accent-cyan-text">
                      Rp {pack.finalPriceIdr.toLocaleString('id-ID')}
                    </div>
                    {pack.finalPriceIdr < pack.priceIdr && (
                      <div className="text-[10px] line-through text-muted-foreground">
                        Rp {pack.priceIdr.toLocaleString('id-ID')}
                      </div>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={Boolean(topupBusyPack)}
                    onClick={() => void handleTopupCheckout(pack.id, 'mayar')}
                    className="flex-1 h-7 text-[11px] border-accent-cyan/40 hover:bg-accent-cyan/10"
                  >
                    {topupBusyPack === `${pack.id}:mayar` ? (
                      <Loader2 className="w-3 h-3 animate-spin mr-1" />
                    ) : (
                      <ExternalLink className="w-3 h-3 mr-1" />
                    )}
                    Mayar QRIS
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={Boolean(topupBusyPack)}
                    onClick={() => void handleTopupCheckout(pack.id, 'midtrans')}
                    className="flex-1 h-7 text-[11px] border-accent-teal/40 hover:bg-accent-teal/10"
                  >
                    {topupBusyPack === `${pack.id}:midtrans` ? (
                      <Loader2 className="w-3 h-3 animate-spin mr-1" />
                    ) : (
                      <ExternalLink className="w-3 h-3 mr-1" />
                    )}
                    Midtrans Snap
                  </Button>
                </div>
              </div>
            ))}

            {pendingOrder && (
              <div className="rounded-lg border border-accent-cyan/40 bg-accent-cyan/10 p-3 flex items-center justify-between gap-2">
                <div className="text-[11px]">
                  <div className="font-bold">{t('Pembayaran dibuat:')} {pendingOrder.orderId}</div>
                  <div className="text-muted-foreground">{t('Klik verifikasi setelah selesai membayar.')}</div>
                </div>
                <Button
                  type="button"
                  size="sm"
                  onClick={handleVerifyPendingTopup}
                  disabled={topupBusyPack === 'verify'}
                  className="h-7 text-xs bg-accent-cyan text-accent-cyan-foreground"
                >
                  {topupBusyPack === 'verify' ? <Loader2 className="w-3 h-3 animate-spin mr-1" /> : null}
                  {t('Verifikasi')}
                </Button>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
