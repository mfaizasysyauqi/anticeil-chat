import { Download, Printer, RefreshCw } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Badge } from '@/shared/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/shared/ui/dialog';
import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import type { TransactionItem } from '@/features/billing/data/datasources/billing-api';
import { billingHistoryUtils } from '@/features/user-settings/presentation/components/tabs/billing/billing-history-utils';

export interface BillingReceiptDialogProps {
  selectedTxForReceipt: TransactionItem | null;
  onClose: () => void;
  verifyingTxId: string | null;
  onVerify: (tx: TransactionItem) => void;
  locale: string;
}

export function BillingReceiptDialog({
  selectedTxForReceipt,
  onClose,
  verifyingTxId,
  onVerify,
  locale,
}: BillingReceiptDialogProps) {
  const { t } = useTranslation();
  const { getStatusBadgeProps } = billingHistoryUtils;

  const handleDownloadInvoice = (tx: TransactionItem) => {
    const invoiceNum = tx.invoiceNumber || `INV-${tx.id.replace(/^trx_/i, '').toUpperCase()}`;
    const statusInfo = getStatusBadgeProps(tx.status);
    const lines = [
      'ANTICEIL BILLING RECEIPT / INVOICE',
      '====================================',
      `Nomor Invoice   : ${invoiceNum}`,
      `ID Transaksi    : ${tx.id}`,
      `Status          : ${statusInfo.invoiceBadge}`,
      `Tanggal         : ${new Date(tx.date).toLocaleString('id-ID')}`,
      `Pelanggan       : ${tx.customerName || 'Pengguna Anticeil'}${tx.customerEmail ? ` (${tx.customerEmail})` : ''}`,
      `Deskripsi       : ${tx.description}`,
      `Metode Bayar    : ${tx.paymentMethod}`,
      `Payment Gateway : ${tx.gateway || 'Anticeil Billing'}`,
      `Total Tagihan   : ${tx.currency} ${tx.amount.toLocaleString('id-ID')}`,
      '====================================',
      'Anticeil Technologies Inc.',
    ].join('\n');

    const blob = new Blob([lines], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${invoiceNum}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const receiptStatus = selectedTxForReceipt ? getStatusBadgeProps(selectedTxForReceipt.status) : null;

  return (
    <Dialog
      open={Boolean(selectedTxForReceipt)}
      onOpenChange={(open) => !open && onClose()}
    >
      <DialogContent size="md" className="space-y-5">
        <DialogHeader className="space-y-1 text-left">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="size-8 rounded-xl bg-primary flex items-center justify-center text-primary-foreground font-black text-xs">
                AC
              </div>
              <div>
                <DialogTitle className="text-sm font-bold text-foreground">
                  {t('Bukti Pembayaran Resmi')}
                </DialogTitle>
                <div className="text-xss text-muted-foreground font-mono">Anticeil Technologies Inc.</div>
              </div>
            </div>
            {receiptStatus && (
              <Badge variant="outline" className={cn('text-xss font-bold border', receiptStatus.className)}>
                {t(receiptStatus.invoiceBadge)}
              </Badge>
            )}
          </div>
        </DialogHeader>

        {selectedTxForReceipt && (
          <div className="space-y-4 pt-1 text-xs">
            {/* Invoice Meta Grid */}
            <div className="p-3.5 rounded-xl bg-muted/30 border border-border/50 grid grid-cols-2 gap-3">
              <div>
                <div className="text-xss text-muted-foreground">{t('Nomor Invoice')}</div>
                <div className="font-mono font-bold text-foreground mt-0.5 break-all">
                  {selectedTxForReceipt.invoiceNumber ||
                    `INV-${selectedTxForReceipt.id.replace(/^trx_/i, '').toUpperCase()}`}
                </div>
              </div>
              <div>
                <div className="text-xss text-muted-foreground">{t('Tanggal Transaksi')}</div>
                <div className="font-medium text-foreground mt-0.5">
                  {new Date(selectedTxForReceipt.date).toLocaleDateString(
                    locale === 'en' ? 'en-US' : 'id-ID',
                    {
                      day: 'numeric',
                      month: 'long',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    },
                  )}
                </div>
              </div>
              <div>
                <div className="text-xss text-muted-foreground">{t('Metode Pembayaran')}</div>
                <div className="font-medium text-foreground mt-0.5">{selectedTxForReceipt.paymentMethod}</div>
              </div>
              <div>
                <div className="text-xss text-muted-foreground">{t('Payment Gateway')}</div>
                <div className="font-medium text-foreground mt-0.5">
                  {selectedTxForReceipt.gateway || t('Anticeil Billing')}
                </div>
              </div>
              {(selectedTxForReceipt.customerName || selectedTxForReceipt.customerEmail) && (
                <div className="col-span-2 pt-1 border-t border-border/40">
                  <div className="text-xss text-muted-foreground">{t('Ditagihkan Kepada')}</div>
                  <div className="font-medium text-foreground mt-0.5">
                    {selectedTxForReceipt.customerName}
                    {selectedTxForReceipt.customerEmail ? ` (${selectedTxForReceipt.customerEmail})` : ''}
                  </div>
                </div>
              )}
            </div>

            {/* Items Breakdown */}
            <div className="space-y-2">
              <div className="text-2xs font-bold text-foreground">{t('Rincian Pembelian')}</div>
              <div className="border border-border/50 rounded-xl overflow-hidden divide-y divide-border/40">
                <div className="p-2.5 flex items-center justify-between text-muted-foreground font-semibold text-2xs bg-muted/20">
                  <span>{t('Item Deskripsi')}</span>
                  <span>{t('Subtotal')}</span>
                </div>
                <div className="p-2.5 flex items-center justify-between font-medium gap-3">
                  <span>{selectedTxForReceipt.description}</span>
                  <span className="font-mono font-bold shrink-0">
                    {selectedTxForReceipt.currency}{' '}
                    {selectedTxForReceipt.amount.toLocaleString(locale === 'en' ? 'en-US' : 'id-ID')}
                  </span>
                </div>
                <div className="p-3 flex items-center justify-between font-bold text-foreground text-xs bg-muted/10">
                  <span>{t('Total Tagihan')}</span>
                  <span className="text-primary font-mono text-sm">
                    {selectedTxForReceipt.currency}{' '}
                    {selectedTxForReceipt.amount.toLocaleString(locale === 'en' ? 'en-US' : 'id-ID')}
                  </span>
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="pt-2 flex flex-wrap items-center justify-end gap-2">
              {selectedTxForReceipt.status === 'pending' && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => onVerify(selectedTxForReceipt)}
                  disabled={verifyingTxId === selectedTxForReceipt.id}
                  className="text-xs h-8 px-3 rounded-xl flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw
                    className={cn('w-3.5 h-3.5', verifyingTxId === selectedTxForReceipt.id && 'animate-spin')}
                  />
                  <span>{t('Cek Status Gateway')}</span>
                </Button>
              )}
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => handleDownloadInvoice(selectedTxForReceipt)}
                className="text-xs h-8 px-3 rounded-xl flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{t('Unduh Struk')}</span>
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => window.print()}
                className="text-xs h-8 px-3 rounded-xl flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>{t('Cetak')}</span>
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={onClose}
                className="bg-primary hover:bg-primary/90 text-primary-foreground text-xs h-8 px-4 rounded-xl cursor-pointer shadow-xs"
              >
                {t('Tutup')}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
