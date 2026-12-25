import { Button } from '@/shared/ui/button';
import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import { isDevLoginEnabled } from '@/shared/hooks/auth-session-config';
import type { UserSubscription } from '@/shared/api/billing/subscriptions-api';
import {
  formatPlanIdr,
  PAID_PLAN_CATALOG,
  type PaidPlanId,
  type SubscriptionPlanId,
} from '@/shared/contracts/billing/plan-entitlements';
import { PlanTierCard } from '@/shared/ui/plan-perk-list';

interface NectarPlanGridProps {
  billingCycle: 'month' | 'year';
  onChangeBillingCycle: (cycle: 'month' | 'year') => void;
  activePlanId: SubscriptionPlanId;
  currentSub: UserSubscription | null;
  subscribing: string | null;
  wishlistedPlanIds: Set<string>;
  togglingPlanId: string | null;
  onSubscribe: (plan: PaidPlanId) => void;
  onDebugSetPlan: (planId: 'free' | 'nectar_basic' | 'nectar_boost' | 'royal_enterprise') => void;
  onTogglePlanWishlist: (planId: PaidPlanId) => void;
  onOpenGift: () => void;
  onOpenSales: () => void;
  onOpenReward: () => void;
  onGiftCheckout: (tier: 'pollen' | 'nectar' | 'royal' | 'nitro' | 'nitro_basic') => void;
}

export function NectarPlanGrid({
  billingCycle,
  onChangeBillingCycle,
  activePlanId,
  currentSub,
  subscribing,
  wishlistedPlanIds,
  togglingPlanId,
  onSubscribe,
  onDebugSetPlan,
  onTogglePlanWishlist,
  onOpenGift,
  onOpenSales,
  onOpenReward,
  onGiftCheckout,
}: NectarPlanGridProps) {
  const { t } = useTranslation();

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-foreground">
            {t('Pilih Paket Langganan')}
          </h3>
          {activePlanId !== 'free' && (
            <div className="flex flex-wrap items-center gap-2 mt-0.5">
              <p className="text-2xs text-success-text font-semibold">
                {t('Paket aktif saat ini:')}{' '}
                {activePlanId === 'royal_enterprise'
                  ? 'Royal'
                  : activePlanId === 'nectar_boost'
                    ? 'Nectar'
                    : 'Pollen'}
              </p>
              {(activePlanId === 'nectar_boost' || activePlanId === 'royal_enterprise') &&
                currentSub?.rewardChoice && (
                  <button
                    type="button"
                    onClick={onOpenReward}
                    className="text-2xs font-medium text-info-text hover:underline cursor-pointer"
                  >
                    • {t('Free Reward Choice')}:{' '}
                    {currentSub.rewardChoice.claimedChoiceId ? t('Diklaim') : t('Pilih →')}
                  </button>
                )}
            </div>
          )}
        </div>
        <div
          className="inline-flex items-center rounded-xl bg-muted/60 border border-border p-1"
          role="group"
          aria-label={t('Siklus Tagihan')}
        >
          <button
            type="button"
            onClick={() => onChangeBillingCycle('month')}
            className={cn(
              'px-3 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer',
              billingCycle === 'month'
                ? 'bg-primary text-primary-foreground shadow-xs'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {t('Bulanan')}
          </button>
          <button
            type="button"
            onClick={() => onChangeBillingCycle('year')}
            className={cn(
              'px-3 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5',
              billingCycle === 'year'
                ? 'bg-primary text-primary-foreground shadow-xs'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            <span>{t('Tahunan')}</span>
            <span
              className={cn(
                'text-3xs font-black label-caps px-1.5 py-0.5 rounded',
                billingCycle === 'year'
                  ? 'bg-primary-foreground/20 text-primary-foreground'
                  : 'bg-success/20 text-success-text',
              )}
            >
              -17%
            </span>
          </button>
        </div>
      </div>

      <div className="mt-3 rounded-xl border border-border/70 bg-muted/30 px-3 py-2 text-2xs leading-relaxed text-muted-foreground">
        {t('Media Chat gratis di semua plan: file tersimpan 90 hari lalu dihapus otomatis - unduh untuk permanen. Antapps Storage adalah kuota untuk hasil Studio & arsip sesuai plan Anda. Countdown 90 hari dijeda selama plan aktif atau Colony Boost Level 1 (minimal 2 Boost).')}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch">
        {isDevLoginEnabled && (
          <div className="md:col-span-3 flex flex-wrap items-center gap-2 rounded-xl border border-dashed border-warning/50 bg-warning/5 px-3 py-2">
            <span className="text-2xs font-black label-caps text-warning-text">
              {t('Debug plan aktif')}
            </span>
            {(['free', 'nectar_basic', 'nectar_boost', 'royal_enterprise'] as const).map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => onDebugSetPlan(id)}
                className={cn(
                  'px-2 py-0.5 rounded-md text-2xs font-bold border transition-colors cursor-pointer',
                  activePlanId === id
                    ? 'bg-warning/20 border-warning/50 text-warning-text'
                    : 'border-border text-muted-foreground hover:text-foreground',
                )}
              >
                {id === 'free'
                  ? 'Free'
                  : id === 'nectar_basic'
                    ? 'Pollen'
                    : id === 'nectar_boost'
                      ? 'Nectar'
                      : 'Royal'}
              </button>
            ))}
          </div>
        )}
        {PAID_PLAN_CATALOG.map((plan) => {
          const isNectar = plan.id === 'nectar_boost';
          const isRoyal = plan.id === 'royal_enterprise';
          const isCurrentPlan = activePlanId === plan.id;
          const isWishlisted = wishlistedPlanIds.has(plan.id);
          const displayedPrice = formatPlanIdr(
            billingCycle === 'year' ? plan.yearlyPriceIdr : plan.monthlyPriceIdr,
          );
          const secondaryLine =
            billingCycle === 'year'
              ? t('Setara {{price}}/bulan', {
                  price: formatPlanIdr(plan.yearlyMonthlyEquivalentIdr),
                })
              : `${formatPlanIdr(plan.yearlyPriceIdr)}${t('/tahun')}`;

          const subscribeLabel =
            subscribing === plan.id
              ? t('Mengaktifkan...')
              : isCurrentPlan
                ? t('Plan saat ini')
                : isRoyal
                  ? t('Dapatkan Royal')
                  : isNectar
                    ? t('Get Nectar')
                    : t('Get Pollen');

          const secondaryButton = isRoyal ? (
            <Button
              variant="outline"
              size="sm"
              onClick={onOpenSales}
              className="w-full text-xs font-medium h-8 rounded-xl border-border text-muted-foreground hover:text-foreground cursor-pointer"
            >
              {t('Contact Sales')}
            </Button>
          ) : isNectar ? (
            <Button
              variant="outline"
              size="sm"
              disabled={subscribing !== null}
              onClick={onOpenGift}
              className="w-full text-xs font-medium h-8 rounded-xl border-border text-muted-foreground hover:text-foreground cursor-pointer"
            >
              {t('Gift Nectar')}
            </Button>
          ) : (
            <Button
              variant="outline"
              size="sm"
              disabled={subscribing !== null}
              onClick={() => onGiftCheckout('pollen')}
              className="w-full text-xs font-medium h-8 rounded-xl border-border text-muted-foreground hover:text-foreground cursor-pointer"
            >
              {subscribing === 'gift_nectar_basic' ? t('Memproses Gift...') : t('Gift Pollen')}
            </Button>
          );

          return (
            <PlanTierCard
              key={plan.id}
              plan={plan}
              price={displayedPrice}
              priceSuffix={billingCycle === 'year' ? t('/tahun') : t('/bulan')}
              subtitle={
                <>
                  {secondaryLine}
                  {isNectar && ` • ${t('Hemat 17% per tahun')}`}
                  {isRoyal && ` • ${t(plan.tierSubtitle ?? 'Sovereign Colony Tier')}`}
                </>
              }
              primaryLabel={subscribeLabel}
              onPrimaryClick={() => onSubscribe(plan.id)}
              primaryDisabled={subscribing !== null || isCurrentPlan}
              isCurrentPlan={isCurrentPlan}
              isWishlisted={isWishlisted}
              wishlistDisabled={togglingPlanId === plan.id}
              wishlistTitle={isWishlisted ? t('Hapus dari Wishlist') : t('Simpan ke Wishlist')}
              onWishlistToggle={() => onTogglePlanWishlist(plan.id)}
              secondaryAction={secondaryButton}
              t={t}
            />
          );
        })}
      </div>
    </>
  );
}
