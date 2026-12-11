import { useState, useEffect, useCallback } from 'react';
import { RefreshCw } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { useTranslation } from '@/core/i18n/index';
import { toast } from 'sonner';
import {
  subscriptionsApi,
  type SubscriptionCredit,
  type UserSubscription,
} from '@/features/billing/data/datasources/subscriptions-api';
import { giftsApi } from '@/features/billing/data/datasources/gifts-api';
import { shopApi } from '@/features/shop/data/datasources/shop-api';
import { SubscriptionCurrentCard } from '@/features/user-settings/presentation/components/tabs/billing/subscription-current-card';
import { SubscriptionCreditsSection } from '@/features/user-settings/presentation/components/tabs/billing/subscription-credits-section';
import { SubscriptionCancelDialog } from '@/features/user-settings/presentation/components/tabs/billing/subscription-cancel-dialog';

export interface SubscriptionsSubtabProps {
  onNavigateSection?: (section: string) => void;
}

export function SubscriptionsSubtab({ onNavigateSection }: SubscriptionsSubtabProps) {
  const { t } = useTranslation();
  const [sub, setSub] = useState<UserSubscription | null>(null);
  const [credits, setCredits] = useState<SubscriptionCredit[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isCancelDialogOpen, setIsCancelDialogOpen] = useState(false);
  const [isCanceling, setIsCanceling] = useState(false);
  const [isResuming, setIsResuming] = useState(false);
  const [applyingCreditId, setApplyingCreditId] = useState<string | null>(null);
  const [promoCode, setPromoCode] = useState('');
  const [isRedeemingCode, setIsRedeemingCode] = useState(false);
  const [loadedAtMs, setLoadedAtMs] = useState(() => Date.now());

  const loadSubscriptionData = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const [subRes, creditsRes] = await Promise.all([
        subscriptionsApi.getSubscription(),
        subscriptionsApi.getCredits(),
      ]);
      setSub(subRes);
      setCredits(creditsRes.credits || subRes.credits || []);
      setLoadedAtMs(Date.now());
    } catch (err: any) {
      setLoadError(err?.message || 'Gagal memuat data langganan dari server');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSubscriptionData();
  }, [loadSubscriptionData]);

  const handleConfirmCancel = async () => {
    setIsCanceling(true);
    try {
      const updated = await subscriptionsApi.cancelSubscription(false);
      setSub(updated);
      setIsCancelDialogOpen(false);
      toast.success(
        updated.status === 'canceled' && updated.renewsAt
          ? t('Langganan dijadwalkan berakhir pada akhir periode penagihan.')
          : t('Langganan berhasil dibatalkan.'),
      );
    } catch (err: any) {
      toast.error(err?.message || t('Gagal membatalkan langganan'));
    } finally {
      setIsCanceling(false);
    }
  };

  const handleResumeSubscription = async () => {
    setIsResuming(true);
    try {
      const updated = await subscriptionsApi.resumeSubscription();
      setSub(updated);
      toast.success(t('Langganan berhasil diaktifkan kembali!'));
    } catch (err: any) {
      toast.error(err?.message || t('Gagal mengaktifkan kembali langganan'));
    } finally {
      setIsResuming(false);
    }
  };

  const handleApplyCredit = async (creditId: string) => {
    setApplyingCreditId(creditId);
    try {
      const res = await subscriptionsApi.applyCredit(creditId);
      setSub(res.subscription);
      setCredits(res.credits || []);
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
      toast.success(t(res.message || 'Kredit langganan berhasil diaktifkan!'));
    } catch (err: any) {
      toast.error(err?.message || t('Gagal mengaktifkan kredit langganan'));
    } finally {
      setApplyingCreditId(null);
    }
  };

  const handleRedeemCreditCode = async () => {
    const clean = promoCode.trim();
    if (!clean) {
      toast.error(t('Masukkan kode hadiah atau voucher kredit terlebih dahulu'));
      return;
    }
    setIsRedeemingCode(true);
    try {
      const res = await giftsApi.redeemCode(clean);
      if (!res.success) {
        toast.error(t(res.message || 'Kode tidak valid'));
        return;
      }
      toast.success(t(res.message));
      setPromoCode('');
      await loadSubscriptionData();
    } catch (err: any) {
      toast.error(err?.message || t('Gagal mengklaim kode kredit'));
    } finally {
      setIsRedeemingCode(false);
    }
  };

  const hasVisiblePaidSub = Boolean(
    sub &&
      sub.planId !== 'free' &&
      (sub.status === 'active' ||
        sub.status === 'past_due' ||
        (sub.status === 'canceled' && sub.renewsAt && new Date(sub.renewsAt).getTime() > loadedAtMs)),
  );

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl font-bold text-foreground">{t('Subscriptions')}</h2>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={() => void loadSubscriptionData()}
          disabled={isLoading}
          className="h-8 px-2.5 text-xs text-muted-foreground hover:text-foreground cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${isLoading ? 'animate-spin' : ''}`} />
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
            onClick={() => void loadSubscriptionData()}
            className="h-7 text-2xs border-destructive/30 text-destructive-text hover:bg-destructive/15 cursor-pointer"
          >
            {t('Coba Lagi')}
          </Button>
        </div>
      )}

      <SubscriptionCurrentCard
        isLoading={isLoading}
        sub={sub}
        hasVisiblePaidSub={hasVisiblePaidSub}
        isResuming={isResuming}
        onResume={handleResumeSubscription}
        onOpenCancelDialog={() => setIsCancelDialogOpen(true)}
        onNavigateSection={onNavigateSection}
      />

      <SubscriptionCreditsSection
        isLoading={isLoading}
        credits={credits}
        promoCode={promoCode}
        onPromoCodeChange={setPromoCode}
        isRedeemingCode={isRedeemingCode}
        onRedeemCreditCode={handleRedeemCreditCode}
        applyingCreditId={applyingCreditId}
        onApplyCredit={(creditId) => void handleApplyCredit(creditId)}
      />

      <SubscriptionCancelDialog
        open={isCancelDialogOpen}
        onOpenChange={setIsCancelDialogOpen}
        sub={sub}
        isCanceling={isCanceling}
        onConfirm={() => void handleConfirmCancel()}
      />
    </div>
  );
}
