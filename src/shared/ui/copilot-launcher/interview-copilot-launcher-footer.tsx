import { Droplet, Loader2 } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { useTranslation } from '@/core/i18n';
import type { CopilotMode } from '@/shared/api/copilot/copilot-api';

interface InterviewCopilotLauncherFooterProps {
  selectedMode: CopilotMode;
  lockedMode?: CopilotMode;
  isStarting: boolean;
  onLaunch: (mode: CopilotMode) => void;
}

export function InterviewCopilotLauncherFooter({
  selectedMode,
  lockedMode,
  isStarting,
  onLaunch,
}: InterviewCopilotLauncherFooterProps) {
  const { t } = useTranslation();

  const costLabel =
    selectedMode === 'warm_up'
      ? t('Gratis · Kuota harian')
      : selectedMode === 'interview'
        ? t('0.5 Dew/mnt')
        : t('1.0 Dew/mnt');

  const appLabel = lockedMode === 'live_dub' ? t('Live Dub') : t('Interview Copilot');

  return (
    <div className="flex shrink-0 items-center justify-between gap-3 border-t border-border/70 bg-muted/20 px-4 py-3">
      <div className="flex min-w-0 items-center gap-1.5 text-2xs text-muted-foreground">
        <Droplet className="size-3.5 shrink-0 text-currency-dew-paid-text" />
        <span className="truncate">{costLabel}</span>
      </div>
      <Button
        type="button"
        onClick={() => onLaunch(selectedMode)}
        disabled={isStarting}
        className="h-9 shrink-0 px-4 text-xs font-bold"
      >
        {isStarting ? <Loader2 className="mr-1.5 size-3.5 animate-spin" /> : null}
        {t('Buka {{app}}', { app: appLabel })}
      </Button>
    </div>
  );
}
