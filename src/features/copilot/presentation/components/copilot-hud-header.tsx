import { Droplet, Shield, ShieldOff, SlidersHorizontal, Sparkles, X } from 'lucide-react';
import { Badge } from '@/shared/ui/badge';
import { Tabs, TabsList, TabsTrigger } from '@/shared/ui/tabs';
import { cn } from '@/shared/utils';
import { useTranslation } from '@/core/i18n';
import type { CopilotMode } from '@/features/copilot/data/datasources/copilot-api';

interface CopilotHudHeaderProps {
  activeTab: CopilotMode;
  effectiveMode: CopilotMode;
  wsConnected: boolean;
  warmupSecondsRemaining: number | null;
  freeTrialRemainingSeconds: number;
  isTrialSession: boolean;
  dewMinutesRemaining: number;
  isTauriDesktop: boolean;
  stealthEnabled: boolean;
  isFloating: boolean;
  onTabChange: (tab: CopilotMode) => void;
  onToggleStealth: () => void;
  onOpenLauncher: () => void;
  onOpenTopup?: () => void;
  onClose?: () => void;
}

function fmtCountdown(sec: number | null | undefined): string {
  if (sec === null || sec === undefined) return '∞';
  const clamped = Math.max(0, Math.floor(sec));
  const m = Math.floor(clamped / 60);
  const s = clamped % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function CopilotHudHeader({
  activeTab,
  effectiveMode,
  wsConnected,
  warmupSecondsRemaining,
  freeTrialRemainingSeconds,
  isTrialSession,
  dewMinutesRemaining,
  isTauriDesktop,
  stealthEnabled,
  isFloating,
  onTabChange,
  onToggleStealth,
  onOpenLauncher,
  onOpenTopup,
  onClose,
}: CopilotHudHeaderProps) {
  const { t } = useTranslation();

  return (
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
          {effectiveMode === 'warm_up' ? (
            <div
              className="px-2 py-0.5 rounded-md bg-accent-teal/10 border border-accent-teal/40 text-xss font-bold text-accent-teal-text flex items-center gap-1"
              title={t('Sisa kuota harian Warm-up')}
            >
              <Sparkles className="w-3 h-3" />
              <span>{warmupSecondsRemaining === null ? '∞' : fmtCountdown(warmupSecondsRemaining)}</span>
            </div>
          ) : isTrialSession && dewMinutesRemaining <= 0 ? (
            <div className="px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/40 text-xss font-bold text-amber-300">
              {t('Trial')} {fmtCountdown(freeTrialRemainingSeconds)}
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenTopup || onOpenLauncher}
              className="px-2 py-0.5 rounded-md bg-currency-dew-paid/10 hover:bg-currency-dew-paid/20 border border-currency-dew-paid/40 text-xss font-bold text-currency-dew-paid-text flex items-center gap-1 cursor-pointer"
              title={t('Saldo Dew — klik untuk isi ulang')}
            >
              <Droplet className="w-3 h-3" />
              <span>{dewMinutesRemaining.toLocaleString()} Dew</span>
            </button>
          )}

          <button
            type="button"
            onClick={onToggleStealth}
            className={cn(
              'h-6 px-1.5 rounded-md border text-xss font-semibold flex items-center gap-1 cursor-pointer transition-colors',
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

      <Tabs
        value={activeTab}
        onValueChange={(v) => {
          onTabChange(v as CopilotMode);
        }}
      >
        <TabsList className="h-8 w-full max-w-md flex items-center bg-background/70 border border-border p-0.5 flex-nowrap">
          <TabsTrigger value="warm_up" className="flex-1 h-6.5 px-2 text-2xs font-semibold">
            {t('Warm-up')}
          </TabsTrigger>
          <TabsTrigger value="interview" className="flex-1 h-6.5 px-2 text-2xs font-semibold">
            {t('Interview')}
          </TabsTrigger>
          <TabsTrigger value="live_dub" className="flex-1 h-6.5 px-2 text-2xs font-semibold">
            {t('Live Dub')}
          </TabsTrigger>
          <TabsTrigger value="full_assist" className="flex-1 h-6.5 px-2 text-2xs font-semibold">
            {t('Full Assist')}
          </TabsTrigger>
        </TabsList>
      </Tabs>
    </div>
  );
}
