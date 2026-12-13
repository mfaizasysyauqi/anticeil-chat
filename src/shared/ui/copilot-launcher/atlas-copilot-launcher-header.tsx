import { Droplet, Plus, Sparkles, Zap } from 'lucide-react';
import { Badge } from '@/shared/ui/badge';
import { cn } from '@/shared/utils';
import { useTranslation } from '@/core/i18n';
import type { CopilotEntitlementStateDto } from '@/shared/api/copilot/copilot-api';

interface AtlasCopilotLauncherHeaderProps {
  state: CopilotEntitlementStateDto | null;
  planTier: string;
  dewMins: number;
  warmupLeft: number | null | undefined;
  isCompact: boolean;
  onOpenTopup: () => void;
}

function formatTimerShort(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined) return '∞';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function AtlasCopilotLauncherHeader({
  state,
  planTier,
  dewMins,
  warmupLeft,
  isCompact,
  onOpenTopup,
}: AtlasCopilotLauncherHeaderProps) {
  const { t } = useTranslation();

  return (
    <div className={cn('border-b border-border bg-muted/30 shrink-0', isCompact ? 'p-3 pr-16' : 'px-5 py-4')}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="size-8 rounded-lg bg-accent-cyan/15 border border-accent-cyan/40 flex items-center justify-center text-accent-cyan-text shrink-0">
            <Zap className="size-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold tracking-tight truncate">{t('Atlas Copilot')}</h2>
              <Badge
                variant="outline"
                className="text-xss label-caps font-bold border-accent-cyan/40 text-accent-cyan-text bg-accent-cyan/10"
              >
                {planTier}
              </Badge>
              {state?.ssoEnabled && (
                <Badge variant="outline" className="text-xss border-accent-teal/40 text-accent-teal-text">
                  SSO
                </Badge>
              )}
            </div>
            <p className="text-2xs text-muted-foreground truncate">
              {t('Pilih mode untuk membuka popup adaptif & pipeline audio terpadu')}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <div
            className="px-2 py-1 rounded-md bg-muted/60 border border-border text-2xs font-semibold flex items-center gap-1 text-accent-teal-text"
            title={t('Sisa kuota gratis Warm-up hari ini')}
          >
            <Sparkles className="size-3 shrink-0" />
            <span>
              {warmupLeft === null ? t('Warm-up ∞') : `${formatTimerShort(warmupLeft)}`}
            </span>
          </div>

          <button
            type="button"
            onClick={onOpenTopup}
            title={t('Saldo Dew Permanen (Klik untuk Top Up)')}
            className="px-2.5 py-1 rounded-md bg-currency-dew-paid/10 hover:bg-currency-dew-paid/20 border border-currency-dew-paid/40 text-2xs font-bold flex items-center gap-1 text-currency-dew-paid-text cursor-pointer transition-colors"
          >
            <Droplet className="size-3 shrink-0" />
            <span>{dewMins.toLocaleString()} Dew</span>
            <Plus className="size-3 ml-0.5" />
          </button>
        </div>
      </div>

      {(state?.seasonalDewBalance ?? 0) > 0 && dewMins < 1 && (
        <div className="mt-2 px-2.5 py-1.5 rounded-md bg-currency-dew/10 border border-currency-dew/30 text-2xs text-currency-dew-text">
          {t('Anda memiliki {{seasonal}} Dew Musiman (Misi) khusus untuk Toko Dew. Atlas Copilot menggunakan Dew Permanen.', {
            seasonal: (state?.seasonalDewBalance ?? 0).toLocaleString(),
          })}
        </div>
      )}

      {state?.circuitBreaker?.tripped && planTier === 'free' && (
        <div className="mt-2 px-2.5 py-1.5 rounded-md bg-amber-500/10 border border-amber-500/30 text-2xs text-amber-300">
          {t('Trafik uji coba gratis sedang padat — paket Dew tetap prioritas instan.')}
        </div>
      )}

      {state?.userCircuitBreaker?.tripped && (
        <div className="mt-2 px-2.5 py-1.5 rounded-md bg-destructive/10 border border-destructive/30 text-2xs text-destructive-text">
          {t('Batas pemakaian AI harian akunmu tercapai. Upgrade paket atau lanjutkan besok.')}
        </div>
      )}
    </div>
  );
}
