import React from 'react';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/shared/ui/dialog';
import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import type { PaymentMethodItem } from '@/features/billing/data/datasources/billing-api';
import { billingHistoryUtils } from '@/features/user-settings/presentation/components/tabs/billing/billing-history-utils';

export interface BillingAddMethodDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  methodType: PaymentMethodItem['type'];
  onMethodTypeChange: (type: PaymentMethodItem['type']) => void;
  methodProvider: string;
  setMethodProvider: (v: string) => void;
  methodAccount: string;
  setMethodAccount: (v: string) => void;
  methodLabel: string;
  setMethodLabel: (v: string) => void;
  methodSetDefault: boolean;
  setMethodSetDefault: (v: boolean) => void;
  isAdding: boolean;
  onSubmit: (e: React.FormEvent) => void;
}

export function BillingAddMethodDialog({
  open,
  onOpenChange,
  methodType,
  onMethodTypeChange,
  methodProvider,
  setMethodProvider,
  methodAccount,
  setMethodAccount,
  methodLabel,
  setMethodLabel,
  methodSetDefault,
  setMethodSetDefault,
  isAdding,
  onSubmit,
}: BillingAddMethodDialogProps) {
  const { t } = useTranslation();
  const { PROVIDERS_BY_TYPE } = billingHistoryUtils;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="md" className="space-y-5">
        <DialogHeader className="text-left space-y-1">
          <DialogTitle className="text-sm font-bold text-foreground">
            {t('Tambah Metode Pembayaran')}
          </DialogTitle>
          <p className="text-2xs text-muted-foreground">
            {t('Data disimpan aman untuk mempercepat penagihan & identifikasi transaksi akun Anda.')}
          </p>
        </DialogHeader>

        <form onSubmit={onSubmit} className="space-y-4 text-xs">
          {/* Type tabs */}
          <div className="space-y-1.5">
            <div className="text-2xs font-semibold text-muted-foreground">{t('Jenis Metode')}</div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {[
                { id: 'e-wallet' as const, label: 'E-Wallet / QRIS' },
                { id: 'bank_transfer' as const, label: 'Virtual Account' },
                { id: 'card' as const, label: 'Kartu Kredit/Debit' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onMethodTypeChange(opt.id)}
                  className={cn(
                    'px-3 py-2 rounded-xl border text-xs font-semibold transition-all cursor-pointer',
                    methodType === opt.id
                      ? 'border-primary bg-primary/10 text-primary'
                      : 'border-border bg-muted/20 text-muted-foreground hover:text-foreground',
                  )}
                >
                  {t(opt.label)}
                </button>
              ))}
            </div>
          </div>

          {/* Provider selection */}
          <div className="space-y-1.5">
            <div className="text-2xs font-semibold text-muted-foreground">{t('Penyedia Layanan')}</div>
            <div className="flex flex-wrap gap-1.5">
              {PROVIDERS_BY_TYPE[methodType].map((prov) => (
                <button
                  key={prov}
                  type="button"
                  onClick={() => setMethodProvider(prov)}
                  className={cn(
                    'px-2.5 py-1 rounded-lg border text-2xs font-semibold cursor-pointer transition-colors',
                    methodProvider === prov
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-border bg-muted/25 text-muted-foreground hover:text-foreground',
                  )}
                >
                  {prov}
                </button>
              ))}
            </div>
          </div>

          {/* Account identifier */}
          <div className="space-y-1.5">
            <label className="text-2xs font-semibold text-muted-foreground block">
              {methodType === 'card'
                ? t('4 Digit Terakhir / Nomor Kartu (akan dimasking)')
                : methodType === 'bank_transfer'
                ? t('Nomor Rekening / Virtual Account')
                : t('Nomor HP / ID Akun E-Wallet')}
            </label>
            <Input
              value={methodAccount}
              onChange={(e) => setMethodAccount(e.target.value)}
              placeholder={
                methodType === 'card'
                  ? t('Misal: 4242')
                  : methodType === 'bank_transfer'
                  ? t('Misal: 8801081234567890')
                  : t('Misal: 081234567890')
              }
              className="h-9 text-xs bg-muted/30 rounded-xl font-mono"
              required
            />
          </div>

          {/* Custom Label */}
          <div className="space-y-1.5">
            <label className="text-2xs font-semibold text-muted-foreground block">
              {t('Nama Label (Opsional)')}
            </label>
            <Input
              value={methodLabel}
              onChange={(e) => setMethodLabel(e.target.value)}
              placeholder={methodProvider}
              className="h-9 text-xs bg-muted/30 rounded-xl"
            />
          </div>

          <label className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer select-none">
            <input
              type="checkbox"
              checked={methodSetDefault}
              onChange={(e) => setMethodSetDefault(e.target.checked)}
              className="rounded border-border accent-primary"
            />
            <span>{t('Jadikan metode pembayaran utama')}</span>
          </label>

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="text-xs h-8 px-3 rounded-xl cursor-pointer"
            >
              {t('Batal')}
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={isAdding}
              className="bg-primary hover:bg-primary/90 text-primary-foreground text-xs h-8 px-4 rounded-xl cursor-pointer"
            >
              {isAdding ? t('Menyimpan...') : t('Simpan Metode')}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
