import React, { useState, useEffect, useCallback } from 'react';
import {
  Sparkles,
  Check,
  Gift,
  Gem,
  Clock,
  RefreshCw,
  ArrowUpRight,
  RotateCcw,
  AlertTriangle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useTranslation } from '@/core/i18n';
import { toast } from 'sonner';
import {
  subscriptionsApi,
  type SubscriptionCredit,
  type UserSubscription,
} from '@/features/billing/api/subscriptions-api';
import { giftsApi } from '@/features/billing/api/gifts-api';
import { shopApi } from '@/features/shop/api/shop-api';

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

  const availableCredits = credits.filter((c) => c.status === 'available');
  const usedCredits = credits.filter((c) => c.status !== 'available');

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
            className="h-7 text-[11px] border-destructive/30 text-destructive-text hover:bg-destructive/15 cursor-pointer"
          >
            {t('Coba Lagi')}
          </Button>
        </div>
      )}

      {/* 1. Your Subscriptions */}
      <div className="space-y-3">
        <div>
          <h3 className="text-sm font-bold text-foreground">{t('Your Subscriptions')}</h3>
          <p className="text-xs text-muted-foreground leading-relaxed mt-0.5">
            {t(
              'These are your current subscriptions. They will be billed on the same billing cycle. You can update any subscription at any time.',
            )}
          </p>
        </div>

        {isLoading ? (
          <div className="rounded-2xl border border-border bg-card p-6 space-y-4 animate-pulse">
            <div className="flex items-center gap-3">
              <div className="size-12 rounded-xl bg-muted" />
              <div className="space-y-2 flex-1">
                <div className="h-4 w-40 bg-muted rounded" />
                <div className="h-3 w-56 bg-muted rounded" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 pt-2">
              <div className="h-4 bg-muted rounded" />
              <div className="h-4 bg-muted rounded" />
            </div>
          </div>
        ) : !hasVisiblePaidSub || !sub ? (
          <div className="rounded-2xl border border-border bg-card p-10 flex flex-col items-center justify-center text-center space-y-3 shadow-xs">
            <div className="size-14 rounded-2xl bg-muted/60 border border-border flex items-center justify-center text-muted-foreground select-none shadow-2xs">
              <Sparkles className="w-6 h-6" />
            </div>
            <div className="text-xs font-semibold text-muted-foreground">
              {t('You have no active subscriptions')}
            </div>
            {(sub?.boostSlots || 0) > 0 && (
              <button
                type="button"
                onClick={() => onNavigateSection?.('boost')}
                className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-3 py-1 rounded-full bg-info/10 text-info-text border border-info/30 cursor-pointer hover:bg-info/20 transition-colors"
              >
                <Gem className="w-3.5 h-3.5" />
                <span>{t('{{count}} Slot Colony Boost Tersedia', { count: sub?.boostSlots ?? 0 })}</span>
              </button>
            )}
            <Button
              size="sm"
              onClick={() => onNavigateSection?.('nitro')}
              className="bg-primary hover:bg-primary/90 text-primary-foreground font-bold text-xs h-8 px-4 rounded-xl cursor-pointer"
            >
              {t('Explore Nectar Plans')}
            </Button>
          </div>
        ) : (
          <div className="rounded-2xl border border-border bg-card p-6 space-y-4 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <div
                  className={`size-12 rounded-xl flex items-center justify-center shadow-sm shrink-0 ${
                    sub.planId === 'royal_enterprise'
                      ? 'bg-linear-to-tr from-tier-royal to-accent-orange text-tier-royal-foreground'
                      : sub.planId === 'nectar_boost'
                      ? 'bg-linear-to-tr from-accent-pink to-accent-indigo text-tier-nectar-foreground'
                      : 'bg-linear-to-tr from-tier-pollen to-warning text-tier-pollen-foreground'
                  }`}
                >
                  <Sparkles className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <div className="text-sm font-bold text-foreground flex flex-wrap items-center gap-2">
                    <span>{sub.planName}</span>
                    {sub.status === 'active' ? (
                      <Badge variant="outline" className="text-[10px] px-2 py-0 bg-success/15 text-success-text border-success/30">
                        {t('Aktif')}
                      </Badge>
                    ) : sub.status === 'canceled' ? (
                      <Badge variant="outline" className="text-[10px] px-2 py-0 bg-warning/15 text-warning-text border-warning/30">
                        {t('Akan Berakhir')}
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="text-[10px] px-2 py-0 bg-destructive/15 text-destructive-text border-destructive/30">
                        {sub.status}
                      </Badge>
                    )}
                    <Badge variant="outline" className="text-[10px] px-2 py-0 text-muted-foreground">
                      {sub.billingCycle === 'year' ? t('Tahunan') : t('Bulanan')}
                    </Badge>
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {sub.renewsAt
                      ? sub.status === 'canceled'
                        ? `${t('Akses aktif hingga')} ${new Date(sub.renewsAt).toLocaleDateString('id-ID', {
                            day: 'numeric',
                            month: 'long',
                            year: 'numeric',
                          })}`
                        : `${t('Diperpanjang pada')} ${new Date(sub.renewsAt).toLocaleDateString('id-ID', {
                            day: 'numeric',
                            month: 'long',
                            year: 'numeric',
                          })}`
                      : t('Langganan Aktif')}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => onNavigateSection?.('nitro')}
                  className="text-xs h-8 px-3 rounded-xl cursor-pointer flex items-center gap-1"
                >
                  <span>{t('Ubah Paket')}</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </Button>
                {sub.status === 'canceled' ? (
                  <Button
                    size="sm"
                    onClick={handleResumeSubscription}
                    disabled={isResuming}
                    className="bg-primary hover:bg-primary/90 text-primary-foreground text-xs h-8 px-3 rounded-xl cursor-pointer flex items-center gap-1.5"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>{isResuming ? t('Memproses...') : t('Aktifkan Kembali')}</span>
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setIsCancelDialogOpen(true)}
                    className="text-xs text-destructive-text enabled:hover:text-destructive-text hover:bg-destructive/10 border-destructive/30 cursor-pointer h-8 px-3 rounded-xl"
                  >
                    {t('Batalkan')}
                  </Button>
                )}
              </div>
            </div>

            {sub.boostSlots > 0 && (
              <div className="flex items-center justify-between rounded-xl bg-muted/30 border border-border/50 px-3.5 py-2.5 text-xs">
                <div className="flex items-center gap-2">
                  <Gem className="w-4 h-4 text-info-text" />
                  <span className="font-semibold text-foreground">
                    {sub.boostSlots} {t('Colony Boost Slot Tersedia')}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateSection?.('boost')}
                  className="text-[11px] font-bold text-primary hover:underline cursor-pointer"
                >
                  {t('Kelola Boost')}
                </button>
              </div>
            )}

            <div className="pt-3 border-t border-border/50 grid grid-cols-1 sm:grid-cols-2 gap-2">
              {sub.perks.map((perk, idx) => (
                <div key={idx} className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Check className="w-3.5 h-3.5 text-success-text shrink-0" />
                  <span>{perk}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* 2. Subscription Credit */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-foreground">{t('Subscription Credit')}</h3>
            <p className="text-xs text-muted-foreground leading-relaxed mt-0.5">
              {t(
                'When you accept a gift while you have a running subscription, redeem a promotion, or accept a gift that differs from your current subscription, it will appear here as credit.',
              )}
            </p>
          </div>
        </div>

        {/* Redeem Gift / Promo into Credit or Subscription */}
        <div className="rounded-2xl border border-border bg-card p-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shadow-xs">
          <Input
            value={promoCode}
            onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                void handleRedeemCreditCode();
              }
            }}
            placeholder={t('Masukkan kode hadiah (mis. NECTAR-XXXX-XXXX)...')}
            className="h-9 text-xs font-mono bg-muted/40 rounded-xl flex-1 uppercase"
          />
          <Button
            type="button"
            size="sm"
            onClick={handleRedeemCreditCode}
            disabled={isRedeemingCode || !promoCode.trim()}
            className="h-9 px-4 rounded-xl text-xs font-bold cursor-pointer shrink-0"
          >
            {isRedeemingCode ? t('Memverifikasi...') : t('Klaim Kode')}
          </Button>
        </div>

        {isLoading ? (
          <div className="rounded-2xl border border-border bg-card p-6 animate-pulse">
            <div className="h-10 bg-muted rounded-xl" />
          </div>
        ) : credits.length === 0 ? (
          <div className="rounded-2xl border border-border bg-card p-10 flex flex-col items-center justify-center text-center space-y-3 shadow-xs">
            <div className="size-14 rounded-2xl bg-muted/60 border border-border flex items-center justify-center text-muted-foreground select-none shadow-2xs">
              <Gift className="w-6 h-6" />
            </div>
            <div className="text-xs font-semibold text-muted-foreground">
              {t('You have no unused credits')}
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {availableCredits.map((credit) => (
              <div
                key={credit.id}
                className="rounded-2xl border border-border bg-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs"
              >
                <div className="flex items-center gap-3">
                  <div className="size-10 rounded-xl bg-primary/10 border border-primary/25 flex items-center justify-center text-primary shrink-0">
                    <Gift className="w-5 h-5" />
                  </div>
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-foreground">{credit.planName}</span>
                      <Badge variant="outline" className="text-[10px] px-2 py-0 bg-success/15 text-success-text border-success/30">
                        {credit.remainingDays} {t('Hari Tersedia')}
                      </Badge>
                    </div>
                    <div className="text-[11px] text-muted-foreground flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        <span>
                          {new Date(credit.createdAt).toLocaleDateString('id-ID', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </span>
                      </span>
                      <span>•</span>
                      <span>
                        {credit.source === 'gift'
                          ? `${t('Hadiah')}${credit.sourceCode ? ` (${credit.sourceCode})` : ''}`
                          : credit.source === 'plan_switch'
                          ? t('Sisa Pengalihan Paket')
                          : t('Promosi')}
                      </span>
                    </div>
                  </div>
                </div>

                <Button
                  type="button"
                  size="sm"
                  onClick={() => void handleApplyCredit(credit.id)}
                  disabled={applyingCreditId === credit.id}
                  className="bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold h-8 px-4 rounded-xl cursor-pointer shrink-0"
                >
                  {applyingCreditId === credit.id ? t('Mengaktifkan...') : t('Aktifkan Kredit')}
                </Button>
              </div>
            ))}

            {usedCredits.length > 0 && (
              <div className="rounded-2xl border border-border/60 bg-card/60 divide-y divide-border/40 overflow-hidden">
                {usedCredits.map((credit) => (
                  <div key={credit.id} className="px-4 py-3 flex items-center justify-between gap-3 text-xs opacity-75">
                    <div>
                      <div className="font-semibold text-foreground">{credit.planName}</div>
                      <div className="text-[11px] text-muted-foreground">
                        {credit.durationDays} {t('Hari')} • {credit.sourceCode || credit.source}
                      </div>
                    </div>
                    <Badge variant="outline" className="text-[10px]">
                      {credit.status === 'consumed' ? t('Sudah Digunakan') : credit.status}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Cancel Confirmation Dialog */}
      <Dialog open={isCancelDialogOpen} onOpenChange={setIsCancelDialogOpen}>
        <DialogContent size="sm" className="space-y-4">
          <DialogHeader className="text-left space-y-1">
            <DialogTitle className="text-sm font-bold text-foreground flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-warning-text" />
              <span>{t('Batalkan Langganan?')}</span>
            </DialogTitle>
          </DialogHeader>
          <p className="text-xs text-muted-foreground leading-relaxed">
            {sub?.renewsAt
              ? `${t('Langganan Anda tidak akan diperpanjang otomatis. Seluruh fitur')} ${sub.planName} ${t('tetap aktif sampai')} ${new Date(sub.renewsAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}.`
              : t('Langganan Anda akan dibatalkan dan akun akan kembali ke Free Tier.')}
          </p>
          <div className="flex items-center justify-end gap-2 pt-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setIsCancelDialogOpen(false)}
              className="text-xs h-8 px-3 rounded-xl cursor-pointer"
            >
              {t('Tetap Berlangganan')}
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => void handleConfirmCancel()}
              disabled={isCanceling}
              className="bg-destructive-solid hover:bg-destructive-solid/90 text-destructive-foreground text-xs h-8 px-4 rounded-xl cursor-pointer"
            >
              {isCanceling ? t('Membatalkan...') : t('Ya, Batalkan')}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
