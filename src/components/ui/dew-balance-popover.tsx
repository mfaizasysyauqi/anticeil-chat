import React from 'react';
import { Droplet } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useTranslation } from '@/core/i18n';

export interface DewBalancePopoverProps {
  dewBalance: number;
  actionLabel: string;
  actionIcon: React.ReactNode;
  onAction: () => void;
}

export function DewBalancePopover({
  dewBalance,
  actionLabel,
  actionIcon,
  onAction,
}: DewBalancePopoverProps) {
  const { t } = useTranslation();

  return (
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
        className="w-56 bg-card border-border text-foreground z-[160] p-2 space-y-1 shadow-xl"
      >
        <DropdownMenuLabel className="text-[11px] font-bold text-muted-foreground">
          {t('Saldo Dew Anda')}
        </DropdownMenuLabel>
        <div className="p-2.5 rounded-lg bg-muted/40 border border-border text-xs">
          <div className="flex justify-between items-center font-bold">
            <span className="text-currency-dew-text flex items-center gap-1.5">
              <Droplet className="w-3.5 h-3.5 shrink-0" />
              <span>{t('Saldo Dew:')}</span>
            </span>
            <span>{dewBalance.toLocaleString()}</span>
          </div>
        </div>
        <div className="px-2.5 py-1 text-[11px] text-muted-foreground leading-relaxed">
          {t('Dew didapatkan dari menyelesaikan Misi atau bonus berlangganan Pollen, Nectar & Royal.')}
        </div>
        <DropdownMenuSeparator className="bg-border" />
        <DropdownMenuItem
          onClick={onAction}
          className="text-xs cursor-pointer text-currency-dew-text font-bold flex items-center justify-between"
        >
          <span>{actionLabel}</span>
          {actionIcon}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
