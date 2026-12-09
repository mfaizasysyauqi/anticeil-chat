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
import { PlanTierCard } from '@/features/billing/components/plan-perk-list';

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

          {/* 3-Column Gift Cards styled consistently with the landing page */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch">
            {PAID_PLAN_CATALOG.map((plan) => {
              const ctaLabel =
                plan.id === 'royal_enterprise'
                  ? t('Kirim Hadiah Royal Enterprise')
                  : plan.id === 'nectar_boost'
                    ? t('Kirim Hadiah Nectar')
                    : t('Kirim Hadiah Pollen');

              return (
                <PlanTierCard
                  key={plan.id}
                  plan={plan}
                  price={formatPlanIdr(plan.monthlyPriceIdr)}
                  priceSuffix={t('/bulan')}
                  subtitle={t(plan.tagline)}
                  primaryLabel={ctaLabel}
                  onPrimaryClick={() => onSendGift(plan.giftKey)}
                  t={t}
                />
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
