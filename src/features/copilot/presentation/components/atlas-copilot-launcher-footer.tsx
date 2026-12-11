import { Droplet, Loader2 } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { useTranslation } from '@/core/i18n';
import type { CopilotMode } from '@/features/copilot/data/datasources/copilot-api';

interface AtlasCopilotLauncherFooterProps {
  selectedMode: CopilotMode;
  isStarting: boolean;
  onLaunch: (mode: CopilotMode) => void;
}

export function AtlasCopilotLauncherFooter({
  selectedMode,
  isStarting,
  onLaunch,
}: AtlasCopilotLauncherFooterProps) {
  const { t } = useTranslation();

  return (
    <div className="border-t border-border bg-muted/30 px-4 py-3 flex items-center justify-between gap-3 shrink-0">
      <div className="flex items-center gap-1.5 text-2xs text-muted-foreground min-w-0">
        <Droplet className="w-3.5 h-3.5 text-currency-dew-paid-text shrink-0" />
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
  );
}
