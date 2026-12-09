import React, { useState } from 'react';
import { Droplet, Plus } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { DewTopupDialog } from '@/components/ui/dew-topup-dialog';
import { useTranslation } from '@/core/i18n';

export interface DewBalancePopoverProps {
  dewBalance: number;
  paidDew?: number;
  seasonalDew?: number;
  seasonLabel?: string;
  seasonEndsAt?: string;
  actionLabel: string;
  actionIcon: React.ReactNode;
  onAction: () => void;
  onTopup?: () => void;
}

export function DewBalancePopover({
  dewBalance,
  paidDew,
  seasonalDew,
  seasonLabel,
  seasonEndsAt,
  actionLabel,
  actionIcon,
  onAction,
  onTopup,
}: DewBalancePopoverProps) {
  const { t, locale } = useTranslation();
  const [internalTopupOpen, setInternalTopupOpen] = useState(false);

  const effectivePaidDew = typeof paidDew === 'number' ? paidDew : dewBalance;
  const effectiveSeasonalDew = typeof seasonalDew === 'number' ? seasonalDew : 0;
  const formattedResetDate = seasonEndsAt
    ? new Intl.DateTimeFormat(locale === 'id' ? 'id-ID' : 'en-US', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        timeZone: 'Asia/Jakarta',
      }).format(new Date(seasonEndsAt))
    : '';

  const handleTopupClick = () => {
    if (onTopup) {
      onTopup();
    } else {
      setInternalTopupOpen(true);
    }
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            className="h-7 px-2.5 rounded-md bg-muted/40 hover:bg-muted border border-border flex items-center gap-1.5 text-xs font-bold cursor-pointer transition-colors shrink-0"
            title={t('Lihat Saldo Dew')}
          >
            <div className="flex items-center gap-1.5 text-currency-dew-text">
              <Droplet className="w-3.5 h-3.5 shrink-0" />
              <span>{dewBalance.toLocaleString()}</span>
            </div>
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          className="w-72 bg-card border-border text-foreground z-[160] p-2.5 space-y-1.5 shadow-xl"
        >
          <DropdownMenuLabel className="text-[11px] font-bold text-muted-foreground px-1 py-0.5 flex items-center justify-between">
            <span>{t('Saldo Dew Anda')}</span>
            <span className="font-mono text-currency-dew-text">{dewBalance.toLocaleString()} Dew</span>
          </DropdownMenuLabel>
          <div className="p-2.5 rounded-lg bg-muted/40 border border-border text-xs space-y-2">
            <div className="flex justify-between items-start gap-2">
              <div className="min-w-0">
                <div className="font-bold text-currency-dew-paid-text flex items-center gap-1.5">
                  <Droplet className="w-3.5 h-3.5 shrink-0" />
                  <span>{t('Dew Permanen')}</span>
                </div>
                <div className="text-[10px] text-muted-foreground mt-0.5">
                  {t('Tanpa masa berlaku · Toko, Copilot & AI')}
                </div>
              </div>
              <span className="font-bold text-currency-dew-paid-text shrink-0">{effectivePaidDew.toLocaleString()}</span>
            </div>
            <div className="h-px bg-border/60" />
            <div className="flex justify-between items-start gap-2">
              <div className="min-w-0">
                <div className="font-bold text-currency-dew-text flex items-center gap-1.5 flex-wrap">
                  <Droplet className="w-3.5 h-3.5 shrink-0" />
                  <span>{t('Dew Musiman')}</span>
                  {seasonLabel && (
                    <span className="text-[9px] px-1.5 py-0.2 rounded bg-currency-dew/15 border border-currency-dew/30 font-mono">
                      {seasonLabel}
                    </span>
                  )}
                </div>
                <div className="text-[10px] text-muted-foreground mt-0.5">
                  {formattedResetDate
                    ? t('Khusus Toko Dew · Reset {{date}}', { date: formattedResetDate })
                    : t('Khusus Toko Dew · Reset tiap 3 bulan')}
                </div>
              </div>
              <span className="font-bold text-currency-dew-text shrink-0">{effectiveSeasonalDew.toLocaleString()}</span>
            </div>
          </div>
          <div className="px-1.5 py-0.5 text-[10px] text-muted-foreground leading-relaxed">
            {t('Belanja di Toko Dew otomatis memakai Dew Musiman dulu, lalu Dew Permanen.')}
          </div>
          <DropdownMenuSeparator className="bg-border" />
          <DropdownMenuItem
            onClick={handleTopupClick}
            className="text-xs cursor-pointer text-currency-dew-paid-text font-bold flex items-center justify-between"
          >
            <span>{t('Top Up Dew')}</span>
            <Plus className="w-3.5 h-3.5 shrink-0" />
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={onAction}
            className="text-xs cursor-pointer text-muted-foreground hover:text-foreground font-semibold flex items-center justify-between"
          >
            <span>{actionLabel}</span>
            {actionIcon}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {!onTopup && (
        <DewTopupDialog open={internalTopupOpen} onOpenChange={setInternalTopupOpen} />
      )}
    </>
  );
}
