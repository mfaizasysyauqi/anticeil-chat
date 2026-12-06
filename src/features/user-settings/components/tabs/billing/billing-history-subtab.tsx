import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  CreditCard,
  Info,
  Trash2,
  FileText,
  Search,
  Check,
  Copy,
  Printer,
  Sparkles,
  Gem,
  Gift,
  Download,
  ExternalLink,
  RefreshCw,
  Smartphone,
  Landmark,
  Star,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { cn, sanitizeHref } from '@/lib/utils';
import { useTranslation } from '@/core/i18n';
import { toast } from 'sonner';
import {
  billingApi,
  type PaymentMethodItem,
  type TransactionItem,
} from '@/features/billing/api/billing-api';
import { shopApi } from '@/features/shop/api/shop-api';

const PROVIDERS_BY_TYPE: Record<PaymentMethodItem['type'], string[]> = {
  'e-wallet': ['QRIS', 'GoPay', 'OVO', 'DANA', 'ShopeePay', 'LinkAja'],
  bank_transfer: [
    'BCA Virtual Account',
    'BNI Virtual Account',
    'Mandiri Virtual Account',
    'BRI Virtual Account',
    'Permata Virtual Account',
  ],
  card: ['Visa', 'Mastercard', 'JCB'],
};

function renderMethodIcon(type: PaymentMethodItem['type']) {
  if (type === 'bank_transfer') return <Landmark className="w-4 h-4" />;
  if (type === 'e-wallet') return <Smartphone className="w-4 h-4" />;
  return <CreditCard className="w-4 h-4" />;
}

function getStatusBadgeProps(status: TransactionItem['status']) {
  if (status === 'settlement') {
    return {
      label: 'Berhasil',
      invoiceBadge: 'LUNAS (SETTLEMENT)',
      className: 'bg-success/10 text-success-text border-success/30',
    };
  }
  if (status === 'pending') {
    return {
      label: 'Menunggu Bayar',
      invoiceBadge: 'MENUNGGU PEMBAYARAN (PENDING)',
      className: 'bg-warning/10 text-warning-text border-warning/30',
    };
  }
  if (status === 'canceled') {
    return {
      label: 'Dibatalkan',
      invoiceBadge: 'DIBATALKAN',
      className: 'bg-muted/60 text-muted-foreground border-border',
    };
  }
  return {
    label: 'Gagal / Kedaluwarsa',
    invoiceBadge: 'GAGAL / KEDALUWARSA',
    className: 'bg-destructive/10 text-destructive-text border-destructive/30',
  };
}

export function BillingHistorySubtab() {
  const { t, locale } = useTranslation();
  const [savedPaymentMethods, setSavedPaymentMethods] = useState<PaymentMethodItem[]>([]);
  const [transactions, setTransactions] = useState<TransactionItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Add payment method modal state
  const [isAddMethodOpen, setIsAddMethodOpen] = useState(false);
  const [methodType, setMethodType] = useState<PaymentMethodItem['type']>('e-wallet');
  const [methodProvider, setMethodProvider] = useState('QRIS');
  const [methodAccount, setMethodAccount] = useState('');
  const [methodLabel, setMethodLabel] = useState('');
  const [methodSetDefault, setMethodSetDefault] = useState(true);
  const [isAdding, setIsAdding] = useState(false);
  const [updatingPmId, setUpdatingPmId] = useState<string | null>(null);

  // Transactions filter & action states
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'all' | 'subscription' | 'boost' | 'gift'>('all');
  const [selectedTxForReceipt, setSelectedTxForReceipt] = useState<TransactionItem | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [verifyingTxId, setVerifyingTxId] = useState<string | null>(null);
  const [cancelingTxId, setCancelingTxId] = useState<string | null>(null);

  const loadBillingData = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const [pms, txs] = await Promise.all([
        billingApi.getPaymentMethods(),
        billingApi.getTransactions(),
      ]);
      setSavedPaymentMethods(pms);
      setTransactions(txs);
    } catch (err: any) {
      setLoadError(err?.message || 'Gagal memuat data tagihan dari server');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBillingData();
  }, [loadBillingData]);

  const openAddMethodModal = () => {
    setMethodType('e-wallet');
    setMethodProvider(PROVIDERS_BY_TYPE['e-wallet'][0]);
    setMethodAccount('');
    setMethodLabel('');
    setMethodSetDefault(savedPaymentMethods.length === 0);
    setIsAddMethodOpen(true);
  };

  const handleMethodTypeChange = (nextType: PaymentMethodItem['type']) => {
    setMethodType(nextType);
    setMethodProvider(PROVIDERS_BY_TYPE[nextType][0]);
  };

  const handleSavePaymentMethod = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!methodAccount.trim()) {
      toast.error(t('Masukkan nomor akun, VA, atau 4 digit terakhir kartu.'));
      return;
    }
    setIsAdding(true);
    try {
      await billingApi.addPaymentMethod({
        type: methodType,
        provider: methodProvider,
        accountNumber: methodAccount.trim(),
        name: methodLabel.trim() || methodProvider,
        isDefault: methodSetDefault,
      });
      const updated = await billingApi.getPaymentMethods();
      setSavedPaymentMethods(updated);
      setIsAddMethodOpen(false);
      toast.success(t('Metode pembayaran berhasil disimpan!'));
    } catch (err: any) {
      toast.error(err?.message || t('Gagal menambahkan metode pembayaran'));
    } finally {
      setIsAdding(false);
    }
  };

  const handleSetDefaultPaymentMethod = async (id: string) => {
    setUpdatingPmId(id);
    try {
      await billingApi.updatePaymentMethod(id, { isDefault: true });
      const updated = await billingApi.getPaymentMethods();
      setSavedPaymentMethods(updated);
      toast.success(t('Metode pembayaran utama diperbarui.'));
    } catch (err: any) {
      toast.error(err?.message || t('Gagal mengubah metode pembayaran utama'));
    } finally {
      setUpdatingPmId(null);
    }
  };

  const handleDeletePaymentMethod = async (id: string) => {
    setUpdatingPmId(id);
    try {
      await billingApi.deletePaymentMethod(id);
      const updated = await billingApi.getPaymentMethods();
      setSavedPaymentMethods(updated);
      toast.success(t('Metode pembayaran dihapus'));
    } catch (err: any) {
      toast.error(err?.message || t('Gagal menghapus metode pembayaran'));
    } finally {
      setUpdatingPmId(null);
    }
  };

  const handleVerifyTransaction = async (tx: TransactionItem) => {
    setVerifyingTxId(tx.id);
    try {
      const res = await billingApi.verifyTransaction(tx.id);
      await loadBillingData();
      if (selectedTxForReceipt?.id === tx.id) {
        const refreshed = await billingApi.getTransactions();
        const found = refreshed.find((tItem) => tItem.id === tx.id);
        if (found) setSelectedTxForReceipt(found);
      }
      if (res.success) {
        if (res.newBalance) {
          window.dispatchEvent(new CustomEvent('anticeil_balance_changed', { detail: res.newBalance }));
        } else if ((res.dewGranted || 0) > 0) {
          shopApi
            .getBalance()
            .then((b) => {
              if (b) window.dispatchEvent(new CustomEvent('anticeil_balance_changed', { detail: b }));
            })
            .catch(() => {});
        }
        toast.success(t(res.message || 'Pembayaran berhasil diverifikasi!'));
      } else if (res.status === 'failed') {
        toast.error(t(res.message || 'Pembayaran gagal atau telah kedaluwarsa.'));
      } else {
        toast.info(t(res.message || 'Pembayaran masih berstatus pending di gateway.'));
      }
    } catch (err: any) {
      toast.error(err?.message || t('Gagal memverifikasi status pembayaran'));
    } finally {
      setVerifyingTxId(null);
    }
  };

  const handleCancelTransaction = async (txId: string) => {
    setCancelingTxId(txId);
    try {
      await billingApi.cancelTransaction(txId);
      await loadBillingData();
      if (selectedTxForReceipt?.id === txId) {
        setSelectedTxForReceipt((prev) => (prev ? { ...prev, status: 'canceled' } : null));
      }
      toast.success(t('Tagihan tertunda dibatalkan.'));
    } catch (err: any) {
      toast.error(err?.message || t('Gagal membatalkan tagihan'));
    } finally {
      setCancelingTxId(null);
    }
  };

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(text);
    toast.success(t('Disalin ke clipboard'));
    setTimeout(() => setCopiedId(null), 2000);
  };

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

  const filteredTransactions = useMemo(() => {
    return transactions.filter((tx) => {
      const cat = tx.category || '';
      const desc = tx.description.toLowerCase();
      if (selectedCategory === 'subscription') {
        if (cat !== 'subscription' && !desc.includes('nectar') && !desc.includes('pollen') && !desc.includes('royal') && !desc.includes('langganan')) {
          return false;
        }
      } else if (selectedCategory === 'boost') {
        if (cat !== 'boost' && !desc.includes('boost')) return false;
      } else if (selectedCategory === 'gift') {
        if (cat !== 'gift' && !desc.includes('hadiah') && !desc.includes('gift')) return false;
      }

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matches =
          tx.description.toLowerCase().includes(q) ||
          tx.id.toLowerCase().includes(q) ||
          tx.paymentMethod.toLowerCase().includes(q) ||
          (tx.gateway || '').toLowerCase().includes(q) ||
          (tx.invoiceNumber || '').toLowerCase().includes(q);
        if (!matches) return false;
      }

      return true;
    });
  }, [transactions, selectedCategory, searchQuery]);

  const receiptStatus = selectedTxForReceipt ? getStatusBadgeProps(selectedTxForReceipt.status) : null;

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-foreground">{t('Billing & Transactions')}</h2>
          <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
            {t('Kelola metode pembayaran, tagihan langganan Nectar, Colony Boost, dan kuitansi transaksi resmi.')}
          </p>
        </div>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={() => void loadBillingData()}
          disabled={isLoading}
          className="h-8 px-2.5 text-xs text-muted-foreground hover:text-foreground cursor-pointer self-start sm:self-auto"
        >
          <RefreshCw className={cn('w-3.5 h-3.5 mr-1.5', isLoading && 'animate-spin')} />
          <span>{t('Muat Ulang')}</span>
        </Button>
      </div>

      {loadError && (
        <div className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-xs text-destructive-text flex items-center justify-between gap-3">
          <span>{loadError}</span>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => void loadBillingData()}
            className="h-7 text-[11px] border-destructive/30 text-destructive-text hover:bg-destructive/15 cursor-pointer"
          >
            {t('Coba Lagi')}
          </Button>
        </div>
      )}

      {/* ── 1. PAYMENT METHODS ── */}
      <div id="billing-payment-methods" className="space-y-3 scroll-mt-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-bold text-foreground">{t('Payment Methods')}</h3>
            <div className="text-[11px] text-muted-foreground flex items-center gap-1 mt-0.5">
              <span>{t('Country/Region: Indonesia (Mayar & Midtrans Gateway)')}</span>
              <Info className="w-3 h-3 text-muted-foreground" />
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
              <div className="text-[11px] text-muted-foreground mt-0.5">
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
                          <span className="text-[9px] font-bold px-1.5 py-0.2 rounded-full bg-primary/15 text-primary border border-primary/30">
                            {t('Utama')}
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-muted-foreground font-mono truncate">{pm.details}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {!pm.isDefault && (
                      <button
                        type="button"
                        onClick={() => void handleSetDefaultPaymentMethod(pm.id)}
                        disabled={updatingPmId === pm.id}
                        className="px-2 py-1 rounded-lg text-[10px] font-semibold text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors cursor-pointer inline-flex items-center gap-1"
                        title={t('Jadikan metode utama')}
                      >
                        <Star className="w-3 h-3" />
                        <span className="hidden sm:inline">{t('Jadikan Utama')}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleDeletePaymentMethod(pm.id)}
                      disabled={updatingPmId === pm.id}
                      className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors cursor-pointer"
                      title={t('Hapus metode pembayaran')}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <Button
            size="sm"
            onClick={openAddMethodModal}
            className="bg-primary hover:bg-primary/90 text-primary-foreground font-bold text-xs h-9 px-4 rounded-xl shadow-xs cursor-pointer shrink-0 self-start sm:self-center"
          >
            {t('Tambah Metode Pembayaran')}
          </Button>
        </div>
      </div>

      {/* Divider */}
      <div className="border-t border-border/50" />

      {/* ── 2. TRANSACTION HISTORY ── */}
      <div id="billing-transaction-history" className="space-y-4 scroll-mt-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-foreground">{t('Transaction History')}</h3>
            <p className="text-xs text-muted-foreground">
              {t('Daftar riwayat pembayaran dari gateway Mayar & Midtrans.')}
            </p>
          </div>

          {/* Search Bar */}
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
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
              <FileText className="w-5 h-5" />
            </div>
            <div className="text-xs font-bold text-foreground">
              {searchQuery
                ? t('Tidak ada transaksi yang sesuai dengan pencarian.')
                : t("You haven't made any transactions yet.")}
            </div>
            <div className="text-[11px] text-muted-foreground">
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
                        <Sparkles className="w-5 h-5" />
                      ) : isBoost ? (
                        <Gem className="w-5 h-5 fill-current" />
                      ) : isGift ? (
                        <Gift className="w-5 h-5" />
                      ) : (
                        <CreditCard className="w-5 h-5" />
                      )}
                    </div>

                    <div className="space-y-0.5 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-bold text-foreground">{tx.description}</span>
                        <Badge variant="outline" className={cn('text-[9px] px-1.5 py-0 font-bold', st.className)}>
                          {t(st.label)}
                        </Badge>
                      </div>

                      <div className="text-[11px] text-muted-foreground flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleCopy(tx.id)}
                          className="font-mono text-[10px] text-muted-foreground hover:text-foreground inline-flex items-center gap-1 cursor-pointer"
                          title={t('Salin ID Transaksi')}
                        >
                          <span>{tx.id}</span>
                          {copiedId === tx.id ? (
                            <Check className="w-2.5 h-2.5 text-success-text" />
                          ) : (
                            <Copy className="w-2.5 h-2.5 opacity-60" />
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
                              if (safeUrl) window.open(safeUrl, '_blank', 'noopener,noreferrer');
                            }}
                            className="text-xs h-7 px-2.5 rounded-lg flex items-center gap-1 cursor-pointer"
                          >
                            <span>{t('Bayar')}</span>
                            <ExternalLink className="w-3 h-3" />
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => void handleVerifyTransaction(tx)}
                          disabled={verifyingTxId === tx.id}
                          className="text-xs h-7 px-2.5 rounded-lg flex items-center gap-1 cursor-pointer"
                        >
                          <RefreshCw className={cn('w-3 h-3', verifyingTxId === tx.id && 'animate-spin')} />
                          <span>{verifyingTxId === tx.id ? t('Mengecek...') : t('Cek Status')}</span>
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => void handleCancelTransaction(tx.id)}
                          disabled={cancelingTxId === tx.id}
                          className="text-xs h-7 px-2 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 cursor-pointer"
                          title={t('Batalkan tagihan')}
                        >
                          <X className="w-3.5 h-3.5" />
                        </Button>
                      </>
                    )}

                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setSelectedTxForReceipt(tx)}
                      className="text-xs h-7 px-2.5 rounded-lg flex items-center gap-1.5 cursor-pointer hover:bg-muted/60"
                    >
                      <FileText className="w-3.5 h-3.5 text-primary" />
                      <span>{t('Invoice')}</span>
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ── ADD PAYMENT METHOD MODAL DIALOG ── */}
      <Dialog open={isAddMethodOpen} onOpenChange={setIsAddMethodOpen}>
        <DialogContent size="md" className="space-y-5">
          <DialogHeader className="text-left space-y-1">
            <DialogTitle className="text-sm font-bold text-foreground">
              {t('Tambah Metode Pembayaran')}
            </DialogTitle>
            <p className="text-[11px] text-muted-foreground">
              {t('Data disimpan aman untuk mempercepat penagihan & identifikasi transaksi akun Anda.')}
            </p>
          </DialogHeader>

          <form onSubmit={handleSavePaymentMethod} className="space-y-4 text-xs">
            {/* Type tabs */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold text-muted-foreground">{t('Jenis Metode')}</div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {[
                  { id: 'e-wallet' as const, label: 'E-Wallet / QRIS' },
                  { id: 'bank_transfer' as const, label: 'Virtual Account' },
                  { id: 'card' as const, label: 'Kartu Kredit/Debit' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleMethodTypeChange(opt.id)}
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
              <div className="text-[11px] font-semibold text-muted-foreground">{t('Penyedia Layanan')}</div>
              <div className="flex flex-wrap gap-1.5">
                {PROVIDERS_BY_TYPE[methodType].map((prov) => (
                  <button
                    key={prov}
                    type="button"
                    onClick={() => setMethodProvider(prov)}
                    className={cn(
                      'px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer transition-colors',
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
              <label className="text-[11px] font-semibold text-muted-foreground block">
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
              <label className="text-[11px] font-semibold text-muted-foreground block">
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
                onClick={() => setIsAddMethodOpen(false)}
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

      {/* ── 3. INVOICE / RECEIPT MODAL DIALOG ── */}
      <Dialog
        open={Boolean(selectedTxForReceipt)}
        onOpenChange={(open) => !open && setSelectedTxForReceipt(null)}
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
                  <div className="text-[10px] text-muted-foreground font-mono">Anticeil Technologies Inc.</div>
                </div>
              </div>
              {receiptStatus && (
                <Badge variant="outline" className={cn('text-[10px] font-bold border', receiptStatus.className)}>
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
                  <div className="text-[10px] text-muted-foreground">{t('Nomor Invoice')}</div>
                  <div className="font-mono font-bold text-foreground mt-0.5 break-all">
                    {selectedTxForReceipt.invoiceNumber ||
                      `INV-${selectedTxForReceipt.id.replace(/^trx_/i, '').toUpperCase()}`}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-muted-foreground">{t('Tanggal Transaksi')}</div>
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
                  <div className="text-[10px] text-muted-foreground">{t('Metode Pembayaran')}</div>
                  <div className="font-medium text-foreground mt-0.5">{selectedTxForReceipt.paymentMethod}</div>
                </div>
                <div>
                  <div className="text-[10px] text-muted-foreground">{t('Payment Gateway')}</div>
                  <div className="font-medium text-foreground mt-0.5">
                    {selectedTxForReceipt.gateway || t('Anticeil Billing')}
                  </div>
                </div>
                {(selectedTxForReceipt.customerName || selectedTxForReceipt.customerEmail) && (
                  <div className="col-span-2 pt-1 border-t border-border/40">
                    <div className="text-[10px] text-muted-foreground">{t('Ditagihkan Kepada')}</div>
                    <div className="font-medium text-foreground mt-0.5">
                      {selectedTxForReceipt.customerName}
                      {selectedTxForReceipt.customerEmail ? ` (${selectedTxForReceipt.customerEmail})` : ''}
                    </div>
                  </div>
                )}
              </div>

              {/* Items Breakdown */}
              <div className="space-y-2">
                <div className="text-[11px] font-bold text-foreground">{t('Rincian Pembelian')}</div>
                <div className="border border-border/50 rounded-xl overflow-hidden divide-y divide-border/40">
                  <div className="p-2.5 flex items-center justify-between text-muted-foreground font-semibold text-[11px] bg-muted/20">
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
                    onClick={() => void handleVerifyTransaction(selectedTxForReceipt)}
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
                  onClick={() => setSelectedTxForReceipt(null)}
                  className="bg-primary hover:bg-primary/90 text-primary-foreground text-xs h-8 px-4 rounded-xl cursor-pointer shadow-xs"
                >
                  {t('Tutup')}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
