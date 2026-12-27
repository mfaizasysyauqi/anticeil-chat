import {
  Check,
  Copy,
  CreditCard,
  ExternalLink,
  FileText,
  Gem,
  Gift,
  RefreshCw,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Badge } from '@/shared/ui/badge';
import { cn, sanitizeHref } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import type { TransactionItem } from '@/shared/api/billing/billing-api';
import { billingHistoryUtils } from '@/shared/ui/user-settings/tabs/billing/billing-history-utils.tsx';

export interface BillingTransactionsSectionProps {
  isLoading: boolean;
  filteredTransactions: TransactionItem[];
  searchQuery: string;
  setSearchQuery: (v: string) => void;
  selectedCategory: 'all' | 'subscription' | 'boost' | 'gift';
  setSelectedCategory: (v: 'all' | 'subscription' | 'boost' | 'gift') => void;
  copiedId: string | null;
  verifyingTxId: string | null;
  cancelingTxId: string | null;
  locale: string;
  onCopy: (text: string) => void;
  onVerify: (tx: TransactionItem) => void;
  onCancel: (txId: string) => void;
  onOpenReceipt: (tx: TransactionItem) => void;
}

export function BillingTransactionsSection({
  isLoading,
  filteredTransactions,
  searchQuery,
  setSearchQuery,
  selectedCategory,
  setSelectedCategory,
  copiedId,
  verifyingTxId,
  cancelingTxId,
  locale,
  onCopy,
  onVerify,
  onCancel,
  onOpenReceipt,
}: BillingTransactionsSectionProps) {
  const { t } = useTranslation();
  const { getStatusBadgeProps } = billingHistoryUtils;

  return (
    <div id="billing-transaction-history" className="space-y-4 scroll-mt-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-foreground">{t('Transaction History')}</h3>
          <p className="text-xs text-muted-foreground">
            {t('Daftar riwayat pembayaran dari gateway Midtrans.')}
          </p>
        </div>

        {/* Search Bar */}
        <div className="relative w-full sm:w-64">
          <Search className="size-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('Cari ID atau tagihan...')}
            className="h-8 pl-8 text-xs bg-muted/40 rounded-xl"
          />
        </div>
      </div>

      {/* Filter Category Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-1">
        {[
          { id: 'all', label: 'Semua Transaksi' },
          { id: 'subscription', label: 'Langganan Nectar' },
          { id: 'boost', label: 'Colony Boost' },
          { id: 'gift', label: 'Hadiah / Gift' },
        ].map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setSelectedCategory(cat.id as any)}
            className={cn(
              'px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer',
              selectedCategory === cat.id
                ? 'bg-foreground text-background shadow-xs font-bold'
                : 'bg-muted/30 text-muted-foreground hover:bg-muted/60 hover:text-foreground',
            )}
          >
            {t(cat.label)}
          </button>
        ))}
      </div>

      {/* Transactions Table / List */}
      {isLoading ? (
        <div className="rounded-2xl border border-border bg-card p-4 space-y-3 animate-pulse">
          <div className="h-14 bg-muted rounded-xl" />
          <div className="h-14 bg-muted rounded-xl" />
        </div>
      ) : filteredTransactions.length === 0 ? (
        <div className="rounded-2xl border border-border bg-card p-10 text-center space-y-2 shadow-xs">
          <div className="size-12 rounded-2xl bg-muted/60 border border-border flex items-center justify-center text-muted-foreground mx-auto shadow-2xs select-none">
            <FileText className="size-5" />
          </div>
          <div className="text-xs font-bold text-foreground">
            {searchQuery
              ? t('Tidak ada transaksi yang sesuai dengan pencarian.')
              : t("You haven't made any transactions yet.")}
          </div>
          <div className="text-2xs text-muted-foreground">
            {t('Semua transaksi pembelian paket Nectar atau Colony Boost akan tercatat di sini.')}
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-border bg-card divide-y divide-border/50 overflow-hidden shadow-xs">
          {filteredTransactions.map((tx) => {
            const isNectar =
              tx.category === 'subscription' ||
              tx.description.toLowerCase().includes('nectar') ||
              tx.description.toLowerCase().includes('pollen') ||
              tx.description.toLowerCase().includes('royal');
            const isBoost = tx.category === 'boost' || tx.description.toLowerCase().includes('boost');
            const isGift =
              tx.category === 'gift' ||
              tx.description.toLowerCase().includes('hadiah') ||
              tx.description.toLowerCase().includes('gift');

            let badgeColorClass = 'bg-primary/10 text-primary border border-primary/20';
            if (isNectar) {
              badgeColorClass = 'bg-accent-purple/10 text-accent-purple-text border border-accent-purple/20';
            } else if (isBoost) {
              badgeColorClass = 'bg-info/10 text-info-text border border-info/20';
            } else if (isGift) {
              badgeColorClass = 'bg-warning/10 text-warning-text border border-warning/20';
            }

            const st = getStatusBadgeProps(tx.status);

            return (
              <div
                key={tx.id}
                className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 hover:bg-muted/15 transition-colors"
              >
                {/* Left: Icon & Description */}
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={cn(
                      'size-10 rounded-xl flex items-center justify-center text-base shrink-0 shadow-2xs',
                      badgeColorClass,
                    )}
                  >
                    {isNectar ? (
                      <Sparkles className="size-5" />
                    ) : isBoost ? (
                      <Gem className="size-5 fill-current" />
                    ) : isGift ? (
                      <Gift className="size-5" />
                    ) : (
                      <CreditCard className="size-5" />
                    )}
                  </div>

                  <div className="space-y-0.5 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold text-foreground">{tx.description}</span>
                      <Badge variant="outline" className={cn('text-3xs px-1.5 py-0 font-bold', st.className)}>
                        {t(st.label)}
                      </Badge>
                    </div>

                    <div className="text-2xs text-muted-foreground flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onCopy(tx.id)}
                        className="font-mono text-xss text-muted-foreground hover:text-foreground inline-flex items-center gap-1 cursor-pointer"
                        title={t('Salin ID Transaksi')}
                      >
                        <span>{tx.id}</span>
                        {copiedId === tx.id ? (
                          <Check className="size-2.5 text-success-text" />
                        ) : (
                          <Copy className="size-2.5 opacity-60" />
                        )}
                      </button>
                      <span>•</span>
                      <span>{tx.paymentMethod}</span>
                      <span>•</span>
                      <span>
                        {new Date(tx.date).toLocaleDateString(
                          locale === 'en' ? 'en-US' : 'id-ID',
                          {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          },
                        )}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Right: Price & Actions */}
                <div className="flex items-center justify-between lg:justify-end gap-2 flex-wrap shrink-0">
                  <div className="text-sm font-extrabold text-foreground font-mono mr-1">
                    {tx.currency} {tx.amount.toLocaleString(locale === 'en' ? 'en-US' : 'id-ID')}
                  </div>

                  {tx.status === 'pending' && (
                    <>
                      {tx.paymentUrl && (
                        <Button
                          size="sm"
                          variant="default"
                          onClick={() => {
                            const safeUrl = sanitizeHref(tx.paymentUrl);
                            if (safeUrl) {
                              void import('@/shared/api/billing/midtrans').then(({ openMidtransSnap }) =>
                                openMidtransSnap({
                                  snapToken: tx.snapToken ?? undefined,
                                  redirectUrl: safeUrl,
                                  onIframeClose: () => onVerify(tx),
                                  callbacks: {
                                    onSuccess: () => onVerify(tx),
                                  },
                                }),
                              );
                            }
                          }}
                          className="text-xs h-7 px-2.5 rounded-lg flex items-center gap-1 cursor-pointer"
                        >
                          <span>{t('Bayar')}</span>
                          <ExternalLink className="size-3" />
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => onVerify(tx)}
                        disabled={verifyingTxId === tx.id}
                        className="text-xs h-7 px-2.5 rounded-lg flex items-center gap-1 cursor-pointer"
                      >
                        <RefreshCw className={cn('size-3', verifyingTxId === tx.id && 'animate-spin')} />
                        <span>{verifyingTxId === tx.id ? t('Mengecek...') : t('Cek Status')}</span>
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => onCancel(tx.id)}
                        disabled={cancelingTxId === tx.id}
                        className="text-xs h-7 px-2 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 cursor-pointer"
                        title={t('Batalkan tagihan')}
                      >
                        <X className="size-3.5" />
                      </Button>
                    </>
                  )}

                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => onOpenReceipt(tx)}
                    className="text-xs h-7 px-2.5 rounded-lg flex items-center gap-1.5 cursor-pointer hover:bg-muted/60"
                  >
                    <FileText className="size-3.5 text-primary" />
                    <span>{t('Invoice')}</span>
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
