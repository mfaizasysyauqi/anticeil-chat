import React from 'react';
import { Zap, Sparkles, Crown, ArrowRight, ShieldCheck } from 'lucide-react';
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
                    ? 'rounded-xl border border-info/40 bg-primary/[0.05] p-3.5 transition-colors flex items-center justify-between gap-3'
                    : 'rounded-xl border border-border/80 hover:border-border bg-card p-3.5 transition-colors flex items-center justify-between gap-3'
                }
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={
                        isNectar
                          ? 'text-xs font-bold text-info-text'
                          : 'text-xs font-bold text-foreground'
                      }
                    >
                      {t(plan.landingTitle)}
                    </span>
                    {isNectar && (
                      <span className="text-[10px] font-mono px-2 py-0.2 rounded-full bg-primary/15 text-info-text border border-info/35">
                        {t('Paling Populer')}
                      </span>
                    )}
                    <span className="text-[10px] px-1.5 py-0.2 rounded bg-muted text-muted-foreground font-medium">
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
                  variant={isNectar ? 'default' : 'outline'}
                  onClick={() => handleUpgradeClick(plan.id)}
                  className={
                    isNectar
                      ? 'bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-xs h-8 px-3.5 rounded-lg shrink-0 cursor-pointer'
                      : isRoyal
                        ? 'bg-foreground hover:bg-foreground/90 text-background border-foreground font-semibold text-xs h-8 px-3 rounded-lg shrink-0 cursor-pointer'
                        : 'border-border text-foreground hover:bg-muted font-semibold text-xs h-8 px-3 rounded-lg shrink-0 cursor-pointer'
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
