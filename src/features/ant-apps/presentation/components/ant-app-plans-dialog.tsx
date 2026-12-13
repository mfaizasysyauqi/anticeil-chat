import { useState } from 'react';
import { Check, Minus, Sparkles } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import { formatPlanIdr } from '@/shared/contracts/billing/plan-entitlements';
import {
  catalogForApp,
  type AntAppPlan,
  type AntAppPlanCell,
  type AntAppPlanTier,
} from '@/shared/contracts/ant-apps/app-plans';
import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';

export interface AntAppPlansDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  appId: string;
  appTitle: string;
  currentPlanId?: AntAppPlanTier;
  onManageSubscription?: () => void;
}

type BillingCycle = 'month' | 'year';

export function AntAppPlansDialog({
  open,
  onOpenChange,
  appId,
  appTitle,
  currentPlanId,
  onManageSubscription,
}: AntAppPlansDialogProps) {
  const { t } = useTranslation();
  const [cycle, setCycle] = useState<BillingCycle>('month');
  const catalog = catalogForApp(appId);
  const plans = catalog?.plans ?? [];
  const hasYearly = plans.some((plan) => typeof plan.yearlyPriceIdr === 'number');

  const monthlyEquivalent = (plan: AntAppPlan): number =>
    cycle === 'year' && plan.yearlyPriceIdr ? Math.round(plan.yearlyPriceIdr / 12) : plan.priceIdr;

  const ctaLabel = (plan: AntAppPlan): string => {
    if (currentPlanId === plan.planId) return t('Paket saat ini');
    if (plan.planId === 'free') {
      return currentPlanId ? t('Turunkan versi ke Gratis') : t('Mulai Gratis');
    }
    if (plan.planId === 'enterprise') return t('Hubungi Sales');
    return t('Beli Sekarang');
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        size="wide"
        overlayClassName="z-[220]"
        className="bg-card border-border text-foreground max-w-4xl z-[220] max-h-[90dvh] overflow-y-auto custom-scrollbar"
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <Sparkles className="size-4 text-primary" />
            <span>{t('Jelajahi paket')} · {appTitle}</span>
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            {t('Bandingkan paket AntApp dan kelola langganan Anda langsung dari Anticeil.')}
          </DialogDescription>
        </DialogHeader>

        <div className="inline-flex items-center rounded-lg border border-border/70 bg-muted/40 p-0.5 text-2xs font-semibold">
          <button
            type="button"
            onClick={() => setCycle('month')}
            className={cn(
              'px-3 py-1 rounded-md transition-colors cursor-pointer',
              cycle === 'month' ? 'bg-background text-foreground shadow-xs' : 'text-muted-foreground',
            )}
          >
            {t('Bulanan')}
          </button>
          <button
            type="button"
            onClick={() => hasYearly && setCycle('year')}
            disabled={!hasYearly}
            title={hasYearly ? undefined : t('Harga tahunan belum tersedia.')}
            className={cn(
              'px-3 py-1 rounded-md transition-colors',
              hasYearly ? 'cursor-pointer' : 'cursor-not-allowed opacity-50',
              cycle === 'year' ? 'bg-background text-foreground shadow-xs' : 'text-muted-foreground',
            )}
          >
            {t('Setiap tahun')}
          </button>
        </div>

        <div className="overflow-x-auto custom-scrollbar -mx-1 px-1">
          <table className="w-full min-w-[620px] border-collapse text-left align-top">
            <thead>
              <tr>
                <th className="w-[30%] pb-2" />
                {plans.map((plan) => (
                  <th key={plan.planId} className="pb-2 px-2 text-center font-normal">
                    <div className="flex flex-col items-center gap-1">
                      <span className="text-xs font-bold text-foreground flex items-center gap-1">
                        {plan.name}
                        {plan.popular && (
                          <span className="text-4xs font-bold px-1.5 py-0.5 rounded-full bg-primary/15 text-primary border border-primary/30">
                            {t('Populer')}
                          </span>
                        )}
                      </span>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr className="border-t border-border/60">
                <td className="py-2 text-2xs font-semibold text-muted-foreground">{t('Harga')}</td>
                {plans.map((plan) => (
                  <td key={plan.planId} className="py-2 px-2 text-center align-top">
                    <div className="text-xs font-black text-foreground">
                      {formatPlanIdr(monthlyEquivalent(plan))}
                      <span className="text-3xs font-medium text-muted-foreground">/bln</span>
                    </div>
                    {cycle === 'year' && plan.yearlyPriceIdr !== undefined && (
                      <div className="text-4xs font-medium text-muted-foreground leading-tight">
                        {t('2 bulan gratis · ditagih {{total}}/tahun', {
                          total: formatPlanIdr(plan.yearlyPriceIdr),
                        })}
                      </div>
                    )}
                  </td>
                ))}
              </tr>

              <tr className="border-t border-border/60">
                <td />
                {plans.map((plan) => (
                  <td key={plan.planId} className="py-2 px-2 text-center">
                    <Button
                      type="button"
                      size="sm"
                      variant={plan.popular ? 'default' : 'outline'}
                      disabled={currentPlanId === plan.planId}
                      onClick={onManageSubscription}
                      className="h-7 text-2xs w-full max-w-[150px] cursor-pointer"
                    >
                      {ctaLabel(plan)}
                    </Button>
                  </td>
                ))}
              </tr>

              {catalog?.features.map((row) => (
                <tr key={row.id} className="border-t border-border/60">
                  <td className="py-1.5 text-2xs font-medium text-foreground/90">{row.label}</td>
                  {plans.map((plan) => (
                    <td key={plan.planId} className="py-1.5 px-2 text-center">
                      <PlanCell value={row.values[plan.planId]} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function PlanCell({ value }: { value: AntAppPlanCell }) {
  if (value === true) {
    return <Check className="size-3.5 text-success-text inline-block" />;
  }
  if (value === false) {
    return <Minus className="size-3.5 text-muted-foreground/40 inline-block" />;
  }
  return <span className="text-3xs font-semibold text-muted-foreground">{value}</span>;
}
