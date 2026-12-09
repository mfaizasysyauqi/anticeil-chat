import React, { useState } from 'react';
import { Zap, Sparkles, Crown, ArrowRight, ShieldCheck, Droplet, Plus } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { DewTopupDialog } from '@/components/ui/dew-topup-dialog';
import { useTranslation } from '@/core/i18n';
import {
  getAiCreditsStatus,
  openUpgradeSubscription,
  setCachedDewBalance,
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
  const [isTopupOpen, setIsTopupOpen] = useState(false);
  const status = initialStatus || getAiCreditsStatus();
  const isExhausted = !status.isUnlimited && status.remainingToday === 0 && status.dewBalance < 1;

  const handleUpgradeClick = (plan: 'nectar_basic' | 'nectar_boost' | 'royal_enterprise') => {
    onOpenChange(false);
    openUpgradeSubscription(plan);
  };

  return (
    <>
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="wide" className="p-0 overflow-hidden">
        {/* Header with decorative glow */}
        <div className="relative p-6 pb-4 bg-gradient-to-b from-primary/15 via-background to-background border-b border-border/40">
          <div className="size-11 rounded-2xl bg-primary/20 border border-primary/30 flex items-center justify-center text-primary mb-3 shadow-inner">
            <Zap className="w-5 h-5" />
          </div>

          <DialogHeader className="text-left">
            <DialogTitle className="text-lg font-black text-foreground flex items-center gap-2 flex-wrap">
              <span>{isExhausted ? t('Kredit AI & Saldo Dew Habis') : t('Kredit AI & Saldo Dew')}</span>
              {!status.isUnlimited && (
                <span
                  className={
                    status.remainingToday === 0
                      ? 'text-xs px-2 py-0.5 rounded-full bg-destructive/15 border border-destructive/30 text-destructive-text font-bold'
                      : 'text-xs px-2 py-0.5 rounded-full bg-success/15 border border-success/30 text-success-text font-bold'
                  }
                >
                  {status.remainingToday}/{status.dailyLimit} {t('Tersisa')}
                </span>
              )}
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground mt-1 leading-relaxed">
              {isExhausted
                ? t(
                    'Kuota harian ({{limit}} kredit) dan saldo Dew Anda habis. Isi saldo Dew (1 Dew/pesan) untuk langsung lanjut atau upgrade paket.',
                    { limit: status.dailyLimit },
                  )
                : status.usingDewFallback
                ? t('Kuota kredit AI harian sudah habis. Pesan berikutnya akan otomatis memakai saldo Dew yang tersedia (1 Dew/pesan).')
                : t(
                    'Anda memiliki kuota harian {{limit}} kredit gratis. Jika habis, Atlas Agent otomatis memakai saldo Dew (1 Dew/pesan).',
                    { limit: status.dailyLimit },
                  )}
            </DialogDescription>
          </DialogHeader>
        </div>

        {/* Dew Wallet Pay-As-You-Go + Plan Upgrades */}
        <div className="p-5 space-y-3 max-h-[60vh] overflow-y-auto custom-scrollbar">
          <div className="rounded-xl border border-currency-dew-paid/40 bg-currency-dew-paid/[0.06] p-3.5 flex items-center justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-bold text-currency-dew-paid-text flex items-center gap-1.5">
                  <Droplet className="w-3.5 h-3.5 shrink-0" />
                  {t('Gunakan Dew Permanen')}
                </span>
                <span className="text-[10px] px-1.5 py-0.2 rounded bg-currency-dew-paid/15 text-currency-dew-paid-text border border-currency-dew-paid/30 font-bold">
                  {Math.floor(status.dewBalance).toLocaleString()} Dew
                </span>
              </div>
              <p className="text-[11px] text-muted-foreground">
                {t('Otomatis terpakai 1 Dew/pesan saat kredit harian habis — tanpa perlu langganan.')}
              </p>
              {status.seasonalDewBalance > 0 && status.dewBalance < 1 && (
                <p className="text-[10px] text-currency-dew-text">
                  {t('Catatan: {{seasonal}} Dew Musiman dari Misi hanya dapat dipakai di Toko Dew.', {
                    seasonal: Math.floor(status.seasonalDewBalance).toLocaleString(),
                  })}
                </p>
              )}
            </div>
            <Button
              type="button"
              size="sm"
              onClick={() => setIsTopupOpen(true)}
              className="bg-currency-dew-paid hover:bg-currency-dew-paid/90 text-currency-dew-paid-foreground font-semibold text-xs h-8 px-3 rounded-lg shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 mr-1" />
              <span>{t('Top Up Dew')}</span>
            </Button>
          </div>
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

    <DewTopupDialog
      open={isTopupOpen}
      onOpenChange={setIsTopupOpen}
      onStateUpdated={(st) => {
        setCachedDewBalance(st.dewMinutesRemaining);
      }}
    />
    </>
  );
}
