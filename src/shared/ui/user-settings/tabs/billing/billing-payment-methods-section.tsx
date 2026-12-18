import { Info, Star, Trash2 } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { useTranslation } from '@/core/i18n/index';
import type { PaymentMethodItem } from '@/shared/api/billing/billing-api';
import { billingHistoryUtils } from '@/shared/ui/user-settings/tabs/billing/billing-history-utils.tsx';

export interface BillingPaymentMethodsSectionProps {
  isLoading: boolean;
  savedPaymentMethods: PaymentMethodItem[];
  updatingPmId: string | null;
  onSetDefault: (id: string) => void;
  onDelete: (id: string) => void;
  onAdd: () => void;
}

export function BillingPaymentMethodsSection({
  isLoading,
  savedPaymentMethods,
  updatingPmId,
  onSetDefault,
  onDelete,
  onAdd,
}: BillingPaymentMethodsSectionProps) {
  const { t } = useTranslation();
  const { renderMethodIcon } = billingHistoryUtils;

  return (
    <div id="billing-payment-methods" className="space-y-3 scroll-mt-4">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-bold text-foreground">{t('Payment Methods')}</h3>
          <div className="text-2xs text-muted-foreground flex items-center gap-1 mt-0.5">
            <span>{t('Country/Region: Indonesia (Midtrans Gateway)')}</span>
            <Info className="size-3 text-muted-foreground" />
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-border bg-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
        {isLoading ? (
          <div className="flex-1 space-y-2 animate-pulse">
            <div className="h-4 w-48 bg-muted rounded" />
            <div className="h-3 w-36 bg-muted rounded" />
          </div>
        ) : savedPaymentMethods.length === 0 ? (
          <div>
            <div className="text-xs font-bold text-foreground">{t('No payment method saved')}</div>
            <div className="text-2xs text-muted-foreground mt-0.5">
              {t('Simpan metode pembayaran Anda agar transaksi langganan lebih cepat.')}
            </div>
          </div>
        ) : (
          <div className="space-y-3 flex-1">
            {savedPaymentMethods.map((pm) => (
              <div key={pm.id} className="flex items-center justify-between gap-3 pr-1">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="size-9 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0">
                    {renderMethodIcon(pm.type)}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-foreground flex items-center gap-2 flex-wrap">
                      <span className="truncate">{pm.name}</span>
                      {pm.isDefault && (
                        <span className="text-3xs font-bold px-1.5 py-0.2 rounded-full bg-primary/15 text-primary border border-primary/30">
                          {t('Utama')}
                        </span>
                      )}
                      {pm.savedCard && (
                        <span className="text-3xs font-bold px-1.5 py-0.2 rounded-full bg-success/15 text-success-text border border-success/30">
                          {t('Tersimpan di Midtrans')}
                        </span>
                      )}
                    </div>
                    <div className="text-xss text-muted-foreground font-mono truncate">{pm.details}</div>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {!pm.isDefault && (
                    <button
                      type="button"
                      onClick={() => onSetDefault(pm.id)}
                      disabled={updatingPmId === pm.id}
                      className="px-2 py-1 rounded-lg text-xss font-semibold text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors cursor-pointer inline-flex items-center gap-1"
                      title={t('Jadikan metode utama')}
                    >
                      <Star className="size-3" />
                      <span className="hidden sm:inline">{t('Jadikan Utama')}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onDelete(pm.id)}
                    disabled={updatingPmId === pm.id}
                    className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors cursor-pointer"
                    title={t('Hapus metode pembayaran')}
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        <Button
          size="sm"
          onClick={onAdd}
          className="bg-primary hover:bg-primary/90 text-primary-foreground font-bold text-xs h-9 px-4 rounded-xl shadow-xs cursor-pointer shrink-0 self-start sm:self-center"
        >
          {t('Tambah Metode Pembayaran')}
        </Button>
      </div>
    </div>
  );
}
