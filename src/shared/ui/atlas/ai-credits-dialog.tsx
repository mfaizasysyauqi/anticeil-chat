import { useState } from 'react';
import { AlertCircle, ArrowRight, Crown, Droplet, Plus, Sparkles, Zap } from 'lucide-react';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { DewTopupDialog } from '@/shared/ui/dew-topup-dialog';
import { useTranslation } from '@/core/i18n/index';
import { cn } from '@/shared/utils/index';
import {
  getAiCreditsStatus,
  openUpgradeSubscription,
  PLAN_CREDITS_CONFIG,
  setCachedDewBalance,
  type AiCreditsStatus,
} from '@/shared/api/atlas-agent/ai-credits-service';
import {
  formatPlanIdr,
  PAID_PLAN_CATALOG,
} from '@/shared/contracts/billing/plan-entitlements';

export interface AiCreditsPanelProps {
  status?: AiCreditsStatus;
  onTopUp?: () => void;
}

export function AiCreditsPanel({ status: initialStatus, onTopUp }: AiCreditsPanelProps) {
  const { t, locale } = useTranslation();
  const numberLocale = locale === 'id' ? 'id-ID' : 'en-US';
  const [isTopupOpen, setIsTopupOpen] = useState(false);
  const status = initialStatus || getAiCreditsStatus();
  const isExhausted = !status.isUnlimited && status.remainingToday === 0 && status.dewBalance < 1;
  const paidDew = Math.floor(status.dewBalance);
  const seasonalDew = Math.floor(status.seasonalDewBalance);
  const totalDew = paidDew + seasonalDew;
  const paidShare = totalDew > 0 ? (paidDew / totalDew) * 100 : 0;
  const seasonalShare = totalDew > 0 ? (seasonalDew / totalDew) * 100 : 0;
  const usedPercent = status.isUnlimited
    ? 0
    : Math.min(100, Math.max(0, status.percentageUsed));

  const handleUpgradeClick = (plan: 'nectar_basic' | 'nectar_boost' | 'royal_enterprise') => {
    openUpgradeSubscription(plan);
  };

  return (
    <div className="space-y-4">
      <section className="overflow-hidden rounded-xl border border-border bg-card">
        <header className="flex items-start justify-between gap-3 border-b border-border/60 p-4 sm:p-5">
          <div className="flex min-w-0 items-start gap-3">
            <div className="grid size-9 shrink-0 place-items-center rounded-lg border border-primary/25 bg-primary/10 text-primary">
              <Zap className="size-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-foreground">
                {isExhausted ? t('Kredit AI & Saldo Dew Habis') : t('Kredit AI & Saldo Dew')}
              </h2>
              <p className="mt-0.5 truncate text-2xs text-muted-foreground">
                {t('Paket {{plan}}', { plan: t(status.planName) })} · {t('Reset 00:00 WIB')}
              </p>
            </div>
          </div>
          {status.isUnlimited ? (
            <Badge variant="accent" className="shrink-0 px-2 py-0.5 text-2xs font-bold">
              <Crown className="size-3" />
              {t('Tanpa batas')}
            </Badge>
          ) : (
            <Badge
              variant={isExhausted ? 'destructive' : 'success'}
              className="shrink-0 px-2 py-0.5 text-2xs font-bold tabular-nums"
            >
              {status.remainingToday.toLocaleString(numberLocale)}/
              {status.dailyLimit.toLocaleString(numberLocale)}
            </Badge>
          )}
        </header>

        <div className="grid grid-cols-2 divide-x divide-border/60 border-b border-border/60">
          <div className="flex min-w-0 flex-col p-4">
            <div className="flex h-5 items-center gap-1.5 text-2xs font-semibold text-muted-foreground">
              <Zap className="size-3.5 shrink-0 text-primary" />
              <span className="truncate">{t('Kredit AI hari ini')}</span>
            </div>
            <div className="mt-2 flex h-7 items-baseline gap-1">
              {status.isUnlimited ? (
                <span className="text-xl font-black leading-none text-foreground">∞</span>
              ) : (
                <>
                  <span className="text-xl font-black leading-none tabular-nums text-foreground">
                    {status.remainingToday.toLocaleString(numberLocale)}
                  </span>
                  <span className="text-2xs tabular-nums text-muted-foreground">
                    / {status.dailyLimit.toLocaleString(numberLocale)}
                  </span>
                </>
              )}
            </div>
            <div
              className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={status.isUnlimited ? 100 : usedPercent}
            >
              <div
                className={cn(
                  'h-full rounded-full transition-all',
                  status.isUnlimited
                    ? 'bg-success'
                    : usedPercent >= 100
                      ? 'bg-destructive'
                      : usedPercent >= 80
                        ? 'bg-warning'
                        : 'bg-primary',
                )}
                style={{ width: status.isUnlimited ? '100%' : `${usedPercent}%` }}
              />
            </div>
            <p className="mt-1.5 truncate text-2xs text-muted-foreground">
              {status.isUnlimited
                ? t('Fair use')
                : t('{{used}} terpakai', { used: status.usedToday.toLocaleString(numberLocale) })}
            </p>
          </div>

          <div className="flex min-w-0 flex-col p-4">
            <div className="flex h-5 items-center justify-between gap-1.5">
              <div className="flex min-w-0 items-center gap-1.5 text-2xs font-semibold text-muted-foreground">
                <Droplet className="size-3.5 shrink-0 text-currency-dew-paid-text" />
                <span className="truncate">{t('Saldo Dew')}</span>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="xs"
                onClick={() => (onTopUp ? onTopUp() : setIsTopupOpen(true))}
                className="h-5 shrink-0 px-1.5 text-2xs font-bold text-currency-dew-paid-text hover:bg-currency-dew-paid/10 hover:text-currency-dew-paid-text"
              >
                <Plus className="size-3" />
                {t('Top Up')}
              </Button>
            </div>
            <div className="mt-2 flex h-7 items-baseline gap-1">
              <span className="text-xl font-black leading-none tabular-nums text-currency-dew-paid-text">
                {paidDew.toLocaleString(numberLocale)}
              </span>
              <span className="text-2xs text-muted-foreground">Dew</span>
            </div>
            <div className="mt-2 flex h-1.5 gap-px overflow-hidden rounded-full bg-muted">
              {paidShare > 0 && (
                <div className="h-full bg-currency-dew-paid" style={{ width: `${paidShare}%` }} />
              )}
              {seasonalShare > 0 && (
                <div className="h-full bg-currency-dew" style={{ width: `${seasonalShare}%` }} />
              )}
            </div>
            <p className="mt-1.5 truncate text-2xs text-muted-foreground">
              {seasonalDew > 0
                ? t('{{seasonal}} Dew musiman', { seasonal: seasonalDew.toLocaleString(numberLocale) })
                : t('1 Dew / pesan AI')}
            </p>
          </div>
        </div>

        <div className="space-y-3 p-4">
          {(isExhausted || status.usingDewFallback) && (
            <div
              className={cn(
                'flex items-start gap-2 rounded-lg border p-2.5 text-2xs leading-relaxed',
                isExhausted
                  ? 'border-destructive/30 bg-destructive/10 text-destructive-text'
                  : 'border-currency-dew-paid/30 bg-currency-dew-paid/10 text-currency-dew-paid-text',
              )}
            >
              <AlertCircle className="mt-px size-3.5 shrink-0" />
              <p className="min-w-0">
                {isExhausted
                  ? t('Kuota harian dan saldo Dew habis. Isi saldo Dew atau upgrade paket untuk lanjut.')
                  : t('Kuota harian habis. Pesan berikutnya memakai saldo Dew (1 Dew/pesan).')}
              </p>
            </div>
          )}

          <div className="flex items-center justify-between gap-2">
            <span className="text-2xs font-bold label-caps text-muted-foreground">
              {t('Paket Langganan')}
            </span>
            <span className="truncate text-2xs text-muted-foreground">
              {t('Kredit harian lebih besar')}
            </span>
          </div>

          <div className="space-y-2">
            {PAID_PLAN_CATALOG.map((plan) => {
              const isFeatured = plan.id === 'nectar_boost';
              const isRoyal = plan.id === 'royal_enterprise';
              const dailyCredits = PLAN_CREDITS_CONFIG[plan.id]?.dailyCredits ?? 0;
              const creditsLabel =
                dailyCredits === 0
                  ? t(plan.aiCreditsTag)
                  : Number.isFinite(dailyCredits)
                    ? t('{{credits}} Kredit AI / hari', {
                        credits: dailyCredits.toLocaleString(numberLocale),
                      })
                    : t('Kredit AI tanpa batas');
              return (
                <div
                  key={plan.id}
                  className={cn(
                    'flex items-center justify-between gap-3 rounded-lg border p-3 transition-colors',
                    isFeatured
                      ? 'border-primary/40 bg-primary/[0.04]'
                      : 'border-border bg-background/40',
                  )}
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs font-bold text-foreground">
                        {t(plan.landingTitle)}
                      </span>
                      {isFeatured && (
                        <Badge
                          variant="accent"
                          className="px-1.5 py-0 text-3xs font-bold"
                        >
                          <Sparkles className="size-2.5" />
                          {t('Paling Populer')}
                        </Badge>
                      )}
                    </div>
                    <p className="truncate text-2xs text-muted-foreground">
                      <span className="font-semibold text-foreground">
                        {formatPlanIdr(plan.monthlyPriceIdr)}
                      </span>
                      {t('/bulan')} · {creditsLabel}
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant={isFeatured ? 'default' : 'outline'}
                    onClick={() => handleUpgradeClick(plan.id)}
                    className="h-8 w-[120px] shrink-0 cursor-pointer rounded-lg px-0 text-xs font-semibold"
                  >
                    {isRoyal ? (
                      <Crown className="size-3.5" />
                    ) : isFeatured ? (
                      <Sparkles className="size-3.5" />
                    ) : (
                      <ArrowRight className="size-3.5" />
                    )}
                    {t(isFeatured ? 'Upgrade' : 'Pilih')}
                  </Button>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <DewTopupDialog
        open={isTopupOpen}
        onOpenChange={setIsTopupOpen}
        onStateUpdated={(st) => {
          setCachedDewBalance(st.dewMinutesRemaining);
        }}
      />
    </div>
  );
}
