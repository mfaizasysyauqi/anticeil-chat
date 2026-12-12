import React from 'react';
import { Check, Crown, Flower2, Heart, Sparkles, type LucideIcon } from 'lucide-react';
import { cn } from '@/shared/utils/index';
import type {
  PaidPlanDefinition,
  PaidPlanId,
  PlanPerkSpec,
} from '@/shared/contracts/billing/plan-entitlements';

const TIER_CHECK_CLASS: Record<PaidPlanId, string> = {
  nectar_basic: 'text-info-text',
  nectar_boost: 'text-info-text',
  royal_enterprise: 'text-foreground/80',
};

const TIER_ICONS: Record<PaidPlanId, LucideIcon> = {
  nectar_basic: Flower2,
  nectar_boost: Sparkles,
  royal_enterprise: Crown,
};

export function PlanPerkList({
  perks,
  tierId,
  t,
}: {
  perks: readonly PlanPerkSpec[];
  tierId?: PaidPlanId;
  t: (key: string, params?: Record<string, any>) => string;
}) {
  const checkClass = tierId ? TIER_CHECK_CLASS[tierId] : 'text-info-text';

  return (
    <ul className="space-y-2 text-[11.5px] text-foreground/85">
      {perks.map((perk) => (
        <li key={perk.text} className="flex items-start gap-2">
          <Check className={cn('w-3.5 h-3.5 shrink-0 mt-0.5', checkClass)} strokeWidth={2} />
          <span className="leading-snug">{t(perk.text)}</span>
        </li>
      ))}
    </ul>
  );
}

export interface PlanTierCardProps {
  plan: PaidPlanDefinition;
  price: string;
  priceSuffix: string;
  subtitle: React.ReactNode;
  primaryLabel: string;
  onPrimaryClick: () => void;
  primaryDisabled?: boolean;
  isCurrentPlan?: boolean;
  isWishlisted?: boolean;
  wishlistDisabled?: boolean;
  wishlistTitle?: string;
  onWishlistToggle?: () => void;
  secondaryAction?: React.ReactNode;
  t: (key: string, params?: Record<string, any>) => string;
}

export function PlanTierCard({
  plan,
  price,
  priceSuffix,
  subtitle,
  primaryLabel,
  onPrimaryClick,
  primaryDisabled = false,
  isCurrentPlan = false,
  isWishlisted = false,
  wishlistDisabled = false,
  wishlistTitle,
  onWishlistToggle,
  secondaryAction,
  t,
}: PlanTierCardProps) {
  const isPollen = plan.id === 'nectar_basic';
  const isNectar = plan.id === 'nectar_boost';
  const isRoyal = plan.id === 'royal_enterprise';
  const TierIcon = TIER_ICONS[plan.id];

  const shellClass = isNectar
    ? 'border-info/40 bg-primary/[0.05]'
    : isRoyal
      ? 'border-border bg-card'
      : 'border-border/80 bg-card';

  const iconWrapClass = isNectar
    ? 'bg-primary/15 border-info/35 text-info-text'
    : isRoyal
      ? 'bg-muted/60 border-border text-foreground'
      : 'bg-muted/40 border-border/80 text-info-text';

  const ctaClass = isNectar
    ? 'bg-primary hover:bg-primary/90 text-primary-foreground shadow-xs'
    : isRoyal
      ? 'bg-foreground hover:bg-foreground/90 text-background shadow-xs'
      : 'bg-secondary hover:bg-secondary/80 text-secondary-foreground border border-border/70';

  const iconContent = (
    <>
      <TierIcon
        className={cn(
          'w-4 h-4',
          onWishlistToggle && (isWishlisted ? 'hidden' : 'group-hover/wish:hidden'),
        )}
        strokeWidth={1.65}
      />
      {onWishlistToggle && (
        <Heart
          className={cn(
            'w-4 h-4 transition-transform group-hover/wish:scale-110',
            isWishlisted
              ? 'block text-accent-pink-text fill-accent-pink-text'
              : 'hidden group-hover/wish:block text-accent-pink-text',
          )}
        />
      )}
    </>
  );

  return (
    <div
      className={cn(
        'rounded-2xl border p-5 flex flex-col justify-between transition-colors',
        shellClass,
      )}
    >
      <div className="flex-1 flex flex-col">
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2 min-h-[36px]">
            <div className="flex items-center gap-1.5 flex-wrap">
              {isPollen ? (
                <span className="text-xss font-mono uppercase tracking-wider text-muted-foreground">
                  {plan.badgeLabel}
                </span>
              ) : (
                <span
                  className={cn(
                    'text-xss font-mono px-2.5 py-0.5 rounded-full border whitespace-nowrap',
                    isNectar
                      ? 'bg-primary/15 text-info-text border-info/35'
                      : 'bg-muted/60 text-foreground/85 border-border',
                  )}
                >
                  {t(plan.badgeLabel)}
                </span>
              )}

              {isCurrentPlan && (
                <span className="text-xss font-mono uppercase px-2 py-0.5 rounded-full border bg-success/15 text-success-text border-success/35 whitespace-nowrap">
                  {t('PAKET AKTIF')}
                </span>
              )}
            </div>

            {onWishlistToggle ? (
              <button
                type="button"
                onClick={onWishlistToggle}
                disabled={wishlistDisabled}
                title={wishlistTitle}
                className={cn(
                  'group/wish size-9 rounded-xl border flex items-center justify-center shrink-0 transition-colors cursor-pointer hover:border-accent-pink/50 hover:bg-accent-pink/10',
                  iconWrapClass,
                )}
              >
                {iconContent}
              </button>
            ) : (
              <div
                className={cn(
                  'size-9 rounded-xl border flex items-center justify-center shrink-0',
                  iconWrapClass,
                )}
              >
                {iconContent}
              </div>
            )}
          </div>

          <div>
            <h3
              className={cn(
                'text-base font-bold tracking-tight',
                isNectar ? 'text-info-text' : 'text-foreground',
              )}
            >
              {t(plan.landingTitle)}
            </h3>

            <div className="mt-1 flex items-baseline gap-1 tabular-nums whitespace-nowrap">
              <span className="text-2xl font-bold tracking-tight text-foreground">{price}</span>
              <span className="text-xs text-muted-foreground">{priceSuffix}</span>
            </div>

            <p className="mt-1.5 text-xs text-muted-foreground leading-snug min-h-[32px]">
              {subtitle}
            </p>
          </div>
        </div>

        <div className="my-4 w-full h-px bg-border/60" />

        <PlanPerkList perks={plan.perks} tierId={plan.id} t={t} />
      </div>

      <div className="pt-6 mt-auto flex flex-col gap-2">
        <button
          type="button"
          onClick={onPrimaryClick}
          disabled={primaryDisabled}
          className={cn(
            'w-full h-9 px-4 rounded-xl text-xs font-semibold transition-colors active:scale-[0.99] disabled:opacity-50 cursor-pointer',
            ctaClass,
          )}
        >
          {primaryLabel}
        </button>
        {secondaryAction}
      </div>
    </div>
  );
}
