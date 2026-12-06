import React from 'react';
import { cn } from '@/lib/utils';
import type { PaidPlanId, PlanPerkSpec } from '@/features/billing/lib/plan-entitlements';

const EMPHASIS_ICON_CLASS: Record<NonNullable<PlanPerkSpec['emphasis']>, string> = {
  pollen: 'text-tier-pollen-text font-bold',
  nectar: 'text-primary font-bold',
  royal: 'text-tier-royal-text font-bold',
  dew: 'text-currency-dew-text font-bold',
};

const EMPHASIS_TEXT_CLASS: Record<NonNullable<PlanPerkSpec['emphasis']>, string> = {
  pollen: 'font-semibold text-tier-pollen-text',
  nectar: 'font-semibold text-primary',
  royal: 'font-semibold text-tier-royal-text',
  dew: 'font-semibold text-currency-dew-text',
};

export function PlanPerkList({
  perks,
  t,
}: {
  perks: readonly PlanPerkSpec[];
  t: (key: string, params?: Record<string, any>) => string;
}) {
  return (
    <div className="space-y-2 text-xs text-foreground/80">
      {perks.map((perk) => (
        <div key={perk.text} className="flex items-start gap-2">
          <span
            className={cn(
              'shrink-0 leading-snug',
              perk.emphasis ? EMPHASIS_ICON_CLASS[perk.emphasis] : undefined,
            )}
          >
            {perk.icon}
          </span>
          <span
            className={cn(
              'leading-snug',
              perk.emphasis ? EMPHASIS_TEXT_CLASS[perk.emphasis] : undefined,
            )}
          >
            {t(perk.text)}
          </span>
        </div>
      ))}
    </div>
  );
}

export function PlanTierHighlightBox({
  planId,
  t,
  rewardSubtext,
  rewardActionLabel,
  onRewardClick,
}: {
  planId: PaidPlanId;
  t: (key: string, params?: Record<string, any>) => string;
  rewardSubtext?: string;
  rewardActionLabel?: string;
  onRewardClick?: () => void;
}) {
  if (planId === 'nectar_boost') {
    const content = (
      <div className="flex items-center justify-between gap-2.5 w-full">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="size-7 rounded-lg bg-success/20 border border-success/40 flex items-center justify-center text-sm shrink-0">
            🔮
          </div>
          <div className="min-w-0 text-left">
            <span className="text-[11px] font-bold text-foreground block">
              {t('Free Reward Choice')}
            </span>
            <span className="text-[9px] text-muted-foreground block truncate">
              {rewardSubtext ?? t('3 pilihan bonus tersedia')}
            </span>
          </div>
        </div>
        {rewardActionLabel && (
          <span className="text-[10px] font-bold text-primary shrink-0">{rewardActionLabel}</span>
        )}
      </div>
    );

    if (onRewardClick) {
      return (
        <button
          type="button"
          onClick={onRewardClick}
          className="w-full text-left p-2.5 rounded-xl bg-muted/40 hover:bg-muted/70 border border-border/50 hover:border-primary/40 flex items-center transition-colors cursor-pointer"
        >
          {content}
        </button>
      );
    }

    return (
      <div className="p-2.5 rounded-xl bg-muted/40 border border-border/50 flex items-center">
        {content}
      </div>
    );
  }

  if (planId === 'royal_enterprise') {
    return (
      <div className="p-2.5 rounded-xl bg-tier-royal/10 border border-tier-royal/25 flex items-center gap-2.5">
        <div className="size-7 rounded-lg bg-tier-royal/20 border border-tier-royal/30 flex items-center justify-center text-sm shrink-0">
          🏛️
        </div>
        <div>
          <span className="text-[11px] font-bold text-tier-royal-text block">
            {t('Sovereign Team Access')}
          </span>
          <span className="text-[9px] text-muted-foreground">
            {t('Full domain capture & SSO')}
          </span>
        </div>
      </div>
    );
  }

  return null;
}
