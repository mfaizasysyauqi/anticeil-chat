import React from 'react';
import { Zap, Sparkles, Crown, Check, ArrowRight, ShieldCheck } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { useTranslation } from '@/core/i18n';
import {
  getAiCreditsStatus,
  openUpgradeSubscription,
  type AiCreditsStatus,
} from '../services/ai-credits-service';
import {
  formatPlanIdr,
  PAID_PLAN_CATALOG,
} from '@/features/billing/lib/plan-entitlements';

export interface AiCreditsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  status?: AiCreditsStatus;
}

export function AiCreditsDialog({
  open,
  onOpenChange,
  status: initialStatus,
}: AiCreditsDialogProps) {
  const { t } = useTranslation();
  const status = initialStatus || getAiCreditsStatus();

  const handleUpgradeClick = (plan: 'nectar_basic' | 'nectar_boost' | 'royal_enterprise') => {
    onOpenChange(false);
    openUpgradeSubscription(plan);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="wide" className="p-0 overflow-hidden">
        {/* Header with decorative glow */}
        <div className="relative p-6 pb-4 bg-gradient-to-b from-primary/15 via-background to-background border-b border-border/40">
          <div className="size-11 rounded-2xl bg-primary/20 border border-primary/30 flex items-center justify-center text-primary mb-3 shadow-inner">
            <Zap className="w-5 h-5" />
          </div>

          <DialogHeader className="text-left">
            <DialogTitle className="text-lg font-black text-foreground flex items-center gap-2">
              <span>{t('Kredit AI Atlas Habis')}</span>
              <span className="text-xs px-2 py-0.5 rounded-full bg-destructive/15 border border-destructive/30 text-destructive-text font-bold">
                0 {t('Tersisa')}
              </span>
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground mt-1 leading-relaxed">
              {t(
                'Anda telah menggunakan seluruh kuota gratis harian ({{limit}} kredit). Kuota akan di-reset otomatis setiap pukul 00:00.',
                { limit: status.dailyLimit }
              )}{' '}
              {t('Tingkatkan paket untuk melanjutkan tanpa jeda.')}
            </DialogDescription>
          </DialogHeader>
        </div>

        {/* Upgrade Tier Options Grid derived from Single-Source PAID_PLAN_CATALOG */}
        <div className="p-5 space-y-3 max-h-[60vh] overflow-y-auto custom-scrollbar">
          {PAID_PLAN_CATALOG.map((plan) => {
            const isNectar = plan.id === 'nectar_boost';
            const isRoyal = plan.id === 'royal_enterprise';
            return (
              <div
                key={plan.id}
                className={
                  isNectar
                    ? 'relative rounded-xl border-2 border-primary bg-primary/5 p-3.5 transition-all flex items-center justify-between gap-3 shadow-md'
                    : isRoyal
                      ? 'relative rounded-xl border border-tier-royal/40 hover:border-tier-royal bg-tier-royal/5 p-3.5 transition-all flex items-center justify-between gap-3 group'
                      : 'relative rounded-xl border border-border/70 hover:border-tier-pollen/60 bg-muted/20 hover:bg-muted/30 p-3.5 transition-all flex items-center justify-between gap-3 group'
                }
              >
                {plan.topBadge === 'POPULAR' && (
                  <div className="absolute -top-2.5 right-4 px-2.5 py-0.2 rounded-full bg-gradient-to-r from-tier-nectar via-tier-nectar-mid to-tier-nectar-end text-[9px] font-black uppercase text-tier-nectar-foreground shadow-xs">
                    {t('POPULAR')}
                  </div>
                )}
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span
                      className={
                        isNectar
                          ? 'text-xs font-black text-tier-nectar-text'
                          : isRoyal
                            ? 'text-xs font-black text-tier-royal-text'
                            : 'text-xs font-black text-tier-pollen-text'
                      }
                    >
                      {t(isNectar ? 'NECTAR VIP 🍯' : isRoyal ? 'ROYAL 👑' : 'POLLEN')}
                    </span>
                    <span
                      className={
                        isNectar
                          ? 'text-[10px] px-1.5 py-0.2 rounded bg-primary/20 text-primary font-bold'
                          : isRoyal
                            ? 'text-[10px] px-1.5 py-0.2 rounded bg-tier-royal/20 text-tier-royal-text font-bold'
                            : 'text-[10px] px-1.5 py-0.2 rounded bg-tier-pollen/15 text-tier-pollen-text font-semibold'
                      }
                    >
                      {t(plan.aiCreditsTag)}
                    </span>
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    {formatPlanIdr(plan.monthlyPriceIdr)}
                    {t('/bulan')} • {t(plan.summaryShort)}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant={isRoyal ? 'outline' : 'default'}
                  onClick={() => handleUpgradeClick(plan.id)}
                  className={
                    isNectar
                      ? 'bg-gradient-to-r from-tier-nectar via-tier-nectar-mid to-tier-nectar-end hover:opacity-95 text-tier-nectar-foreground font-bold text-xs h-8 px-3.5 rounded-lg shrink-0 shadow-sm cursor-pointer'
                      : isRoyal
                        ? 'border-tier-royal/40 hover:bg-tier-royal/15 text-tier-royal-text font-bold text-xs h-8 px-3 rounded-lg shrink-0 cursor-pointer'
                        : 'bg-tier-pollen hover:bg-tier-pollen/90 text-tier-pollen-foreground font-bold text-xs h-8 px-3 rounded-lg shrink-0 cursor-pointer'
                  }
                >
                  <span>{t(isNectar ? 'Upgrade' : 'Pilih')}</span>
                  {isNectar ? (
                    <Sparkles className="w-3.5 h-3.5 ml-1" />
                  ) : isRoyal ? (
                    <Crown className="w-3.5 h-3.5 ml-1" />
                  ) : (
                    <ArrowRight className="w-3.5 h-3.5 ml-1" />
                  )}
                </Button>
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 bg-muted/30 border-t border-border/40 flex items-center justify-between">
          <span className="text-[10px] text-muted-foreground flex items-center gap-1">
            <ShieldCheck className="w-3 h-3 text-success-text" />
            {t('Reset harian pukul 00:00 WIB')}
          </span>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onOpenChange(false)}
            className="text-xs text-muted-foreground hover:text-foreground h-7 px-2 cursor-pointer"
          >
            {t('Tutup')}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
