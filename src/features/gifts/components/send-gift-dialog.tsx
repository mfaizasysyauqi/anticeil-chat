import React from 'react';
import { X, Gift } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from '@/components/ui/dialog';
import { LAYOUT_DIALOG_SPACING } from '@/lib/layout-constants';
import { useTranslation } from '@/core/i18n';
import { cn } from '@/lib/utils';
import {
  formatPlanIdr,
  PAID_PLAN_CATALOG,
} from '@/features/billing/lib/plan-entitlements';
import {
  PlanPerkList,
  PlanTierHighlightBox,
} from '@/features/billing/components/plan-perk-list';

export interface SendGiftDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSendGift: (type: 'nectar' | 'pollen' | 'royal' | 'nitro' | 'nitro_basic') => void;
}

export function SendGiftDialog({
  open,
  onOpenChange,
  onSendGift,
}: SendGiftDialogProps) {
  const { t } = useTranslation();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        size="lg"
        showCloseButton={false}
        className="overflow-hidden bg-card border-0 sm:border border-border flex flex-col md:flex-col rounded-none sm:rounded-2xl shadow-2xl z-[80] select-none max-h-[90vh]"
        overlayClassName="z-[80]"
      >
        <div className={cn(LAYOUT_DIALOG_SPACING.HEADER_CONTAINER, 'w-full bg-card/95 border-b border-border/70')}>
          <div className="flex items-center gap-3 min-w-0">
            <div className="size-9 rounded-xl bg-primary/10 border border-primary/25 flex items-center justify-center text-primary shrink-0 shadow-2xs">
              <Gift className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <DialogTitle className="text-sm sm:text-base font-bold text-foreground flex items-center gap-2 truncate">
                <span>{t('Send a Gift')}</span>
              </DialogTitle>
              <p className="text-[11px] text-muted-foreground truncate">
                {t('Kirim hadiah langganan ke teman dan komunitas dengan pembayaran instan')}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="size-8 flex items-center justify-center rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/80 transition-colors cursor-pointer shrink-0"
            title={t('Tutup')}
            aria-label={t('Tutup')}
          >
            <X className="w-4 h-4 stroke-[2.2]" />
          </button>
        </div>

        <div className={cn(LAYOUT_DIALOG_SPACING.BODY_PADDING, 'space-y-5 flex-1 min-h-0 w-full overflow-y-auto custom-scrollbar')}>
          <div className="relative p-3 sm:p-4 rounded-xl bg-gradient-to-r from-primary/10 via-accent/30 to-background border border-primary/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3 overflow-hidden">
            <div className="flex items-center gap-3 relative z-10">
              <div className="size-8 rounded-lg bg-primary/20 flex items-center justify-center text-primary text-base shrink-0">
                🎁
              </div>
              <div>
                <h4 className="text-xs font-bold text-foreground">{t('Beri Kejutan Spesial untuk Teman Anda')}</h4>
                <p className="text-[11px] text-muted-foreground">
                  {t('Pilih paket hadiah di bawah ini. Kode voucher instan akan digenerate otomatis setelah pembayaran selesai.')}
                </p>
              </div>
            </div>
            <div className="text-[10px] text-muted-foreground font-semibold px-2.5 py-1 rounded-md bg-muted/50 border border-border/60 shrink-0">
              {t('🔒 QRIS • GoPay • Virtual Account')}
            </div>
          </div>

          {/* 3-Column Gift Cards rendered 1:1 from Single-Source PAID_PLAN_CATALOG */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 lg:gap-5 items-stretch">
            {PAID_PLAN_CATALOG.map((plan) => {
              const isPollen = plan.id === 'nectar_basic';
              const isNectar = plan.id === 'nectar_boost';
              const isRoyal = plan.id === 'royal_enterprise';

              const ctaLabel = isRoyal
                ? t('Kirim Hadiah Royal 👑')
                : isNectar
                  ? t('Kirim Hadiah Nectar')
                  : t('Kirim Hadiah Pollen');

              return (
                <div
                  key={plan.id}
                  className={cn(
                    'relative rounded-2xl bg-card p-4 sm:p-5 flex flex-col justify-between transition-all group',
                    isNectar
                      ? 'border-2 border-primary hover:border-primary/90 shadow-md hover:shadow-lg'
                      : isRoyal
                        ? 'border border-tier-royal/40 hover:border-tier-royal shadow-xs hover:shadow-md'
                        : 'border border-border/80 hover:border-tier-pollen/50 shadow-xs hover:shadow-md',
                  )}
                >
                  {plan.topBadge && (
                    <div
                      className={cn(
                        'absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider shadow-md flex items-center gap-1 whitespace-nowrap',
                        isRoyal
                          ? 'bg-gradient-to-r from-tier-royal to-tier-pollen text-tier-royal-foreground'
                          : 'bg-gradient-to-r from-tier-nectar to-tier-nectar-end text-tier-nectar-foreground',
                      )}
                    >
                      {isRoyal && <span>👑</span>}
                      <span>{t(plan.topBadge)}</span>
                    </div>
                  )}

                  <div className="space-y-4">
                    <div className={cn('flex items-start justify-between', !isPollen && 'pt-1')}>
                      <div>
                        <div className="flex items-center gap-2">
                          <h3
                            className={cn(
                              'text-base sm:text-lg font-black tracking-wide',
                              isRoyal
                                ? 'text-tier-royal-text'
                                : isNectar
                                  ? 'text-tier-nectar-text'
                                  : 'text-tier-pollen-text',
                            )}
                          >
                            {t(plan.giftTitle)}
                          </h3>
                          {plan.inlineBadge && (
                            <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-full bg-tier-pollen/15 text-tier-pollen-text border border-tier-pollen/30">
                              {t(plan.inlineBadge)}
                            </span>
                          )}
                        </div>
                        <div className="mt-1 tabular-nums whitespace-nowrap">
                          <span className="text-lg font-black text-foreground">
                            {formatPlanIdr(plan.monthlyPriceIdr)}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            {t('/bulan')}
                          </span>
                        </div>
                        <span
                          className={cn(
                            'text-[10px] block mt-0.5',
                            isRoyal ? 'text-tier-royal-text font-medium' : 'text-muted-foreground',
                          )}
                        >
                          {isRoyal
                            ? `${formatPlanIdr(plan.yearlyPriceIdr)}${t('/tahun')} • ${t(plan.tierSubtitle ?? 'Sovereign Colony Tier')}`
                            : `${formatPlanIdr(plan.yearlyPriceIdr)}${t('/tahun')}`}
                        </span>
                      </div>

                      <div
                        className={cn(
                          'size-10 rounded-xl border flex items-center justify-center text-xl shadow-2xs shrink-0',
                          isRoyal
                            ? 'bg-tier-royal/15 border-tier-royal/30'
                            : isNectar
                              ? 'bg-gradient-to-br from-tier-nectar/20 to-tier-nectar-end/20 border-primary/30'
                              : 'bg-tier-pollen/10 border-tier-pollen/20',
                        )}
                      >
                        {plan.giftKey === 'nectar' ? '🚀' : plan.giftEmoji}
                      </div>
                    </div>

                    <div className="w-full h-px bg-border/60" />

                    <PlanPerkList perks={plan.perks} t={t} />

                    <PlanTierHighlightBox planId={plan.id} t={t} />
                  </div>

                  <button
                    type="button"
                    onClick={() => onSendGift(plan.giftKey)}
                    className={cn(
                      'mt-6 w-full py-2.5 rounded-xl text-xs transition-all active:scale-95 cursor-pointer',
                      isRoyal
                        ? 'bg-gradient-to-r from-tier-royal to-tier-pollen hover:opacity-95 text-tier-royal-foreground font-black shadow-md'
                        : isNectar
                          ? 'bg-gradient-to-r from-tier-nectar to-tier-nectar-end hover:opacity-95 text-tier-nectar-foreground font-bold shadow-md'
                          : 'bg-tier-pollen hover:opacity-90 text-tier-pollen-foreground font-bold shadow-xs',
                    )}
                  >
                    {ctaLabel}
                  </button>
                </div>
              );
            })}
          </div>

          <div className="p-3 sm:p-3.5 rounded-xl bg-muted/40 border border-border/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="size-7 rounded-lg bg-info/20 border border-info/40 flex items-center justify-center text-sm shrink-0">
                🎁
              </div>
              <span className="text-xs text-foreground/90 font-medium">
                {t('1 hadiah lagi untuk membuka Badge Patron Komunitas!')}
              </span>
            </div>

            <span className="text-[11px] text-muted-foreground flex items-center gap-1.5">
              <span>{t('🔒 Pembayaran Resmi & Terverifikasi')}</span>
            </span>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
