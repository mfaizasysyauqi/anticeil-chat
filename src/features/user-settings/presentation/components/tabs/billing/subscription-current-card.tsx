import { Sparkles, Check, Gem, ArrowUpRight, RotateCcw } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Badge } from '@/shared/ui/badge';
import { useTranslation } from '@/core/i18n/index';
import type { UserSubscription } from '@/features/billing/data/datasources/subscriptions-api';

interface SubscriptionCurrentCardProps {
  isLoading: boolean;
  sub: UserSubscription | null;
  hasVisiblePaidSub: boolean;
  isResuming: boolean;
  onResume: () => void;
  onOpenCancelDialog: () => void;
  onNavigateSection?: (section: string) => void;
}

export function SubscriptionCurrentCard({
  isLoading,
  sub,
  hasVisiblePaidSub,
  isResuming,
  onResume,
  onOpenCancelDialog,
  onNavigateSection,
}: SubscriptionCurrentCardProps) {
  const { t } = useTranslation();

  return (
    <div className="space-y-3">
      <div>
        <h3 className="text-sm font-bold text-foreground">{t('Your Subscriptions')}</h3>
        <p className="text-xs text-muted-foreground leading-relaxed mt-0.5">
          {t(
            'These are your current subscriptions. They will be billed on the same billing cycle. You can update any subscription at any time.',
          )}
        </p>
      </div>

      {isLoading ? (
        <div className="rounded-2xl border border-border bg-card p-6 space-y-4 animate-pulse">
          <div className="flex items-center gap-3">
            <div className="size-12 rounded-xl bg-muted" />
            <div className="space-y-2 flex-1">
              <div className="h-4 w-40 bg-muted rounded" />
              <div className="h-3 w-56 bg-muted rounded" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 pt-2">
            <div className="h-4 bg-muted rounded" />
            <div className="h-4 bg-muted rounded" />
          </div>
        </div>
      ) : !hasVisiblePaidSub || !sub ? (
        <div className="rounded-2xl border border-border bg-card p-10 flex flex-col items-center justify-center text-center space-y-3 shadow-xs">
          <div className="size-14 rounded-2xl bg-muted/60 border border-border flex items-center justify-center text-muted-foreground select-none shadow-2xs">
            <Sparkles className="w-6 h-6" />
          </div>
          <div className="text-xs font-semibold text-muted-foreground">
            {t('You have no active subscriptions')}
          </div>
          {(sub?.boostSlots || 0) > 0 && (
            <button
              type="button"
              onClick={() => onNavigateSection?.('boost')}
              className="inline-flex items-center gap-1.5 text-2xs font-semibold px-3 py-1 rounded-full bg-info/10 text-info-text border border-info/30 cursor-pointer hover:bg-info/20 transition-colors"
            >
              <Gem className="w-3.5 h-3.5" />
              <span>{t('{{count}} Slot Colony Boost Tersedia', { count: sub?.boostSlots ?? 0 })}</span>
            </button>
          )}
          <Button
            size="sm"
            onClick={() => onNavigateSection?.('nitro')}
            className="bg-primary hover:bg-primary/90 text-primary-foreground font-bold text-xs h-8 px-4 rounded-xl cursor-pointer"
          >
            {t('Explore Nectar Plans')}
          </Button>
        </div>
      ) : (
        <div className="rounded-2xl border border-border bg-card p-6 space-y-4 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <div
                className={`size-12 rounded-xl flex items-center justify-center shadow-sm shrink-0 ${
                  sub.planId === 'royal_enterprise'
                    ? 'bg-linear-to-tr from-tier-royal to-accent-orange text-tier-royal-foreground'
                    : sub.planId === 'nectar_boost'
                    ? 'bg-linear-to-tr from-accent-pink to-accent-indigo text-tier-nectar-foreground'
                    : 'bg-linear-to-tr from-tier-pollen to-warning text-tier-pollen-foreground'
                }`}
              >
                <Sparkles className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <div className="text-sm font-bold text-foreground flex flex-wrap items-center gap-2">
                  <span>{sub.planName}</span>
                  {sub.status === 'active' ? (
                    <Badge variant="outline" className="text-xss px-2 py-0 bg-success/15 text-success-text border-success/30">
                      {t('Aktif')}
                    </Badge>
                  ) : sub.status === 'canceled' ? (
                    <Badge variant="outline" className="text-xss px-2 py-0 bg-warning/15 text-warning-text border-warning/30">
                      {t('Akan Berakhir')}
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="text-xss px-2 py-0 bg-destructive/15 text-destructive-text border-destructive/30">
                      {sub.status}
                    </Badge>
                  )}
                  <Badge variant="outline" className="text-xss px-2 py-0 text-muted-foreground">
                    {sub.billingCycle === 'year' ? t('Tahunan') : t('Bulanan')}
                  </Badge>
                </div>
                <div className="text-xs text-muted-foreground">
                  {sub.renewsAt
                    ? sub.status === 'canceled'
                      ? `${t('Akses aktif hingga')} ${new Date(sub.renewsAt).toLocaleDateString('id-ID', {
                          day: 'numeric',
                          month: 'long',
                          year: 'numeric',
                        })}`
                      : `${t('Diperpanjang pada')} ${new Date(sub.renewsAt).toLocaleDateString('id-ID', {
                          day: 'numeric',
                          month: 'long',
                          year: 'numeric',
                        })}`
                    : t('Langganan Aktif')}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Button
                size="sm"
                variant="outline"
                onClick={() => onNavigateSection?.('nitro')}
                className="text-xs h-8 px-3 rounded-xl cursor-pointer flex items-center gap-1"
              >
                <span>{t('Ubah Paket')}</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Button>
              {sub.status === 'canceled' ? (
                <Button
                  size="sm"
                  onClick={onResume}
                  disabled={isResuming}
                  className="bg-primary hover:bg-primary/90 text-primary-foreground text-xs h-8 px-3 rounded-xl cursor-pointer flex items-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{isResuming ? t('Memproses...') : t('Aktifkan Kembali')}</span>
                </Button>
              ) : (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={onOpenCancelDialog}
                  className="text-xs text-destructive-text enabled:hover:text-destructive-text hover:bg-destructive/10 border-destructive/30 cursor-pointer h-8 px-3 rounded-xl"
                >
                  {t('Batalkan')}
                </Button>
              )}
            </div>
          </div>

          {sub.boostSlots > 0 && (
            <div className="flex items-center justify-between rounded-xl bg-muted/30 border border-border/50 px-3.5 py-2.5 text-xs">
              <div className="flex items-center gap-2">
                <Gem className="w-4 h-4 text-info-text" />
                <span className="font-semibold text-foreground">
                  {sub.boostSlots} {t('Colony Boost Slot Tersedia')}
                </span>
              </div>
              <button
                type="button"
                onClick={() => onNavigateSection?.('boost')}
                className="text-2xs font-bold text-primary hover:underline cursor-pointer"
              >
                {t('Kelola Boost')}
              </button>
            </div>
          )}

          <div className="pt-3 border-t border-border/50 grid grid-cols-1 sm:grid-cols-2 gap-2">
            {sub.perks.map((perk, idx) => (
              <div key={idx} className="flex items-center gap-2 text-xs text-muted-foreground">
                <Check className="w-3.5 h-3.5 text-success-text shrink-0" />
                <span>{perk}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
