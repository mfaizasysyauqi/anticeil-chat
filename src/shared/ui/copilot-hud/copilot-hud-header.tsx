import { Check, ChevronDown, Droplet, Layers, Shield, ShieldOff, SlidersHorizontal, Sparkles, X } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu';
import { cn } from '@/shared/utils';
import { useTranslation } from '@/core/i18n';
import { formatCopilotCountdown } from '@/shared/contracts/copilot/format-copilot-countdown';
import type { CopilotMode } from '@/shared/api/copilot/copilot-api';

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

const MODES: CopilotMode[] = ['warm_up', 'interview', 'live_dub', 'full_assist'];

const MODE_LABELS: Record<CopilotMode, string> = {
  warm_up: 'Warm-up',
  interview: 'Interview',
  live_dub: 'Live Dub',
  full_assist: 'Full Assist',
};

const ghostButton =
  'flex size-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground cursor-pointer';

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
  const isConnected = wsConnected || effectiveMode === 'warm_up';

  return (
    <div className={cn('shrink-0 border-b border-border/70 bg-background px-3 pb-1 pt-2', isFloating && 'pr-16')}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span
            className={cn(
              'size-1.5 shrink-0 rounded-full',
              isConnected ? 'bg-success-solid' : 'bg-warning-solid',
            )}
            title={wsConnected ? t('WebSocket terhubung') : t('Mode HTTP / lokal')}
          />
          <span className="truncate text-xs font-semibold text-foreground">
            {t('Interview Copilot')}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-0.5">
          {effectiveMode === 'warm_up' ? (
            <span
              className="flex items-center gap-1 px-1.5 text-xss font-medium text-accent-teal-text tabular-nums"
              title={t('Sisa kuota harian Warm-up')}
            >
              <Sparkles className="size-3" />
              {warmupSecondsRemaining === null ? '∞' : formatCopilotCountdown(warmupSecondsRemaining)}
            </span>
          ) : isTrialSession && dewMinutesRemaining <= 0 ? (
            <span className="px-1.5 text-xss font-medium text-warning-text tabular-nums">
              {t('Trial')} {formatCopilotCountdown(freeTrialRemainingSeconds)}
            </span>
          ) : (
            <button
              type="button"
              onClick={onOpenTopup || onOpenLauncher}
              className="flex items-center gap-1 rounded-md px-1.5 py-1 text-xss font-medium text-currency-dew-paid-text tabular-nums transition-colors hover:bg-muted/60 cursor-pointer"
              title={t('Saldo Dew — klik untuk isi ulang')}
            >
              <Droplet className="size-3" />
              {dewMinutesRemaining.toLocaleString()}
            </button>
          )}

          <button
            type="button"
            onClick={onToggleStealth}
            className={cn(ghostButton, stealthEnabled && 'bg-accent-teal/15 text-accent-teal-text')}
            title={
              isTauriDesktop
                ? t('Screen-Share Stealth (set_content_protected)')
                : t('Mode HUD privat (tab terpisah dari screen share)')
            }
            aria-label={t('Stealth')}
          >
            {stealthEnabled ? <Shield className="size-3.5" /> : <ShieldOff className="size-3.5" />}
          </button>

          <button
            type="button"
            onClick={onOpenLauncher}
            className={ghostButton}
            title={t('Pengaturan / Ganti Preset & CV')}
            aria-label={t('Pengaturan')}
          >
            <SlidersHorizontal className="size-3.5" />
          </button>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className={ghostButton}
              title={t('Tutup HUD')}
              aria-label={t('Tutup')}
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>
      </div>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            className="mt-1.5 flex h-7 w-full cursor-pointer items-center justify-between rounded-lg border border-border/60 bg-muted/30 px-2.5 text-2xs font-medium text-foreground transition-colors hover:bg-muted/50"
          >
            <span className="flex items-center gap-1.5">
              <Layers className="size-3.5 text-muted-foreground" />
              {t(MODE_LABELS[activeTab])}
            </span>
            <ChevronDown className="size-3.5 text-muted-foreground" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-52">
          {MODES.map((mode) => (
            <DropdownMenuItem
              key={mode}
              onClick={() => onTabChange(mode)}
              className="flex items-center justify-between text-xs"
            >
              {t(MODE_LABELS[mode])}
              {activeTab === mode && <Check className="size-3.5 text-primary" />}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
