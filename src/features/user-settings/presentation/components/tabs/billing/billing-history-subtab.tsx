import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { RefreshCw } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import { toast } from 'sonner';
import {
  billingApi,
  type PaymentMethodItem,
  type TransactionItem,
} from '@/features/billing/data/datasources/billing-api';
import { shopApi } from '@/features/shop/data/datasources/shop-api';
import { billingHistoryUtils } from '@/features/user-settings/presentation/components/tabs/billing/billing-history-utils';
import { BillingPaymentMethodsSection } from '@/features/user-settings/presentation/components/tabs/billing/billing-payment-methods-section';
import { BillingTransactionsSection } from '@/features/user-settings/presentation/components/tabs/billing/billing-transactions-section';
import { BillingAddMethodDialog } from '@/features/user-settings/presentation/components/tabs/billing/billing-add-method-dialog';
import { BillingReceiptDialog } from '@/features/user-settings/presentation/components/tabs/billing/billing-receipt-dialog';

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
    setMethodProvider('QRIS');
    setMethodAccount('');
    setMethodLabel('');
    setMethodSetDefault(savedPaymentMethods.length === 0);
    setIsAddMethodOpen(true);
  };

  const handleMethodTypeChange = (nextType: PaymentMethodItem['type']) => {
    setMethodType(nextType);
    setMethodProvider(billingHistoryUtils.PROVIDERS_BY_TYPE[nextType][0]);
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
            className="h-7 text-2xs border-destructive/30 text-destructive-text hover:bg-destructive/15 cursor-pointer"
          >
            {t('Coba Lagi')}
          </Button>
        </div>
      )}

      {/* ── 1. PAYMENT METHODS ── */}
      <BillingPaymentMethodsSection
        isLoading={isLoading}
        savedPaymentMethods={savedPaymentMethods}
        updatingPmId={updatingPmId}
        onSetDefault={handleSetDefaultPaymentMethod}
        onDelete={handleDeletePaymentMethod}
        onAdd={openAddMethodModal}
      />

      {/* Divider */}
      <div className="border-t border-border/50" />

      {/* ── 2. TRANSACTION HISTORY ── */}
      <BillingTransactionsSection
        isLoading={isLoading}
        filteredTransactions={filteredTransactions}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        selectedCategory={selectedCategory}
        setSelectedCategory={setSelectedCategory}
        copiedId={copiedId}
        verifyingTxId={verifyingTxId}
        cancelingTxId={cancelingTxId}
        locale={locale}
        onCopy={handleCopy}
        onVerify={handleVerifyTransaction}
        onCancel={handleCancelTransaction}
        onOpenReceipt={setSelectedTxForReceipt}
      />

      {/* ── ADD PAYMENT METHOD MODAL DIALOG ── */}
      <BillingAddMethodDialog
        open={isAddMethodOpen}
        onOpenChange={setIsAddMethodOpen}
        methodType={methodType}
        onMethodTypeChange={handleMethodTypeChange}
        methodProvider={methodProvider}
        setMethodProvider={setMethodProvider}
        methodAccount={methodAccount}
        setMethodAccount={setMethodAccount}
        methodLabel={methodLabel}
        setMethodLabel={setMethodLabel}
        methodSetDefault={methodSetDefault}
        setMethodSetDefault={setMethodSetDefault}
        isAdding={isAdding}
        onSubmit={handleSavePaymentMethod}
      />

      {/* ── 3. INVOICE / RECEIPT MODAL DIALOG ── */}
      <BillingReceiptDialog
        selectedTxForReceipt={selectedTxForReceipt}
        onClose={() => setSelectedTxForReceipt(null)}
        verifyingTxId={verifyingTxId}
        onVerify={handleVerifyTransaction}
        locale={locale}
      />
    </div>
  );
}
