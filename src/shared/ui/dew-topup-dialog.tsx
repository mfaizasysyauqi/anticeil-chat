import { useEffect, useState } from 'react';
import { Droplet, ExternalLink, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/shared/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import { useTranslation } from '@/core/i18n';
import {
  copilotApi,
  type CopilotEntitlementStateDto,
  type DewTopupPackDto,
} from '@/shared/api/copilot/copilot-api';
import { getSnap, loadMidtransSnap } from '@/shared/api/billing/midtrans';
import { subscriptionsApi } from '@/shared/api/billing/subscriptions-api';
import { shopApi } from '@/shared/api/shop/shop-api';
import type { ShopBalance } from '@/shared/contracts/shop/shop';

export interface DewTopupPanelProps {
  active?: boolean;
  packs?: DewTopupPackDto[];
  onStateUpdated?: (state: CopilotEntitlementStateDto) => void;
}

export function DewTopupPanel({ active = true, packs, onStateUpdated }: DewTopupPanelProps) {
  const { t } = useTranslation();
  const [loadedPacks, setLoadedPacks] = useState<DewTopupPackDto[]>([]);
  const [isLoadingPacks, setIsLoadingPacks] = useState(false);
  const [topupBusyPack, setTopupBusyPack] = useState<string | null>(null);
  const [balance, setBalance] = useState<ShopBalance | null>(null);
  const [isClaimingDew, setIsClaimingDew] = useState(false);
  const [pendingOrder, setPendingOrder] = useState<{
    orderId: string;
    redirectUrl?: string;
  } | null>(null);

  const effectivePacks = packs && packs.length > 0 ? packs : loadedPacks;

  useEffect(() => {
    if (!active) return;
    let isActive = true;
    void shopApi
      .getBalance()
      .then((next) => {
        if (isActive) setBalance(next);
      })
      .catch(() => {});
    return () => {
      isActive = false;
    };
  }, [active]);

  const handleClaimDailyDew = async () => {
    setIsClaimingDew(true);
    try {
      const res = await subscriptionsApi.claimDailyDew();
      setBalance((prev) => ({
        dew: res.waterDew + res.honeyDew,
        currencyCode: prev?.currencyCode || 'IDR',
        waterDew: res.waterDew,
        honeyDew: res.honeyDew,
        seasonEndsAt: res.seasonEndsAt || prev?.seasonEndsAt,
        dailyClaimDew: res.amount,
      }));
      toast.success(
        res.claimed
          ? t('+{{amount}} Water Dew berhasil diklaim!', { amount: res.amount })
          : t('Dew harian sudah diklaim hari ini.'),
      );
    } catch (err: any) {
      toast.error(err?.message || t('Gagal mengklaim Dew harian.'));
    } finally {
      setIsClaimingDew(false);
    }
  };

  useEffect(() => {
    if (!active || (packs && packs.length > 0)) return;
    let isActive = true;
    setIsLoadingPacks(true);
    void copilotApi
      .getState()
      .then((st) => {
        if (!isActive || !st) return;
        setLoadedPacks(st.topupPacks || []);
        onStateUpdated?.(st);
      })
      .finally(() => {
        if (isActive) setIsLoadingPacks(false);
      });
    return () => {
      isActive = false;
    };
  }, [active, packs, onStateUpdated]);

  const verifyTopup = async (orderId: string) => {
    setTopupBusyPack('verify');
    try {
      const res = await copilotApi.topupVerify({ orderId });
      if (res.ok && res.status === 'settlement') {
        if (res.state) {
          onStateUpdated?.(res.state);
          const nextPaid = res.state.dewMinutesRemaining;
          const nextSeasonal = res.state.seasonalDewBalance ?? 0;
          const nextTotal = Math.round((nextPaid + nextSeasonal) * 100) / 100;
          window.dispatchEvent(
            new CustomEvent('anticeil_balance_changed', {
              detail: {
                dew: nextTotal,
                paidDew: nextPaid,
                seasonalDew: nextSeasonal,
                seasonKey: res.state.seasonKey,
                seasonLabel: res.state.seasonLabel,
                seasonEndsAt: res.state.seasonEndsAt,
                orbs: Math.floor(nextTotal),
                currencyCode: 'IDR',
              },
            }),
          );
        }
        toast.success(t('Saldo Dew berhasil ditambahkan!'));
        setPendingOrder(null);
      } else {
        toast.info(res.message || t('Pembayaran masih menunggu penyelesaian.'));
      }
    } catch (err: any) {
      toast.error(err?.message || t('Gagal memverifikasi top-up Dew.'));
    } finally {
      setTopupBusyPack(null);
    }
  };

  const handleTopupCheckout = async (packId: string) => {
    setTopupBusyPack(packId);
    try {
      const res = await copilotApi.topupCheckout({
        packId,
        gateway: 'midtrans',
        redirectUrl: typeof window !== 'undefined' ? window.location.href : undefined,
      });
      if (!res.configured) {
        toast.info(res.message || t('Gateway pembayaran belum dikonfigurasi pada server.'));
        return;
      }
      setPendingOrder({ orderId: res.orderId, redirectUrl: res.redirectUrl });

      await loadMidtransSnap(res.clientKey, res.isProduction);
      const snap = getSnap();

      if (snap && res.snapToken) {
        snap.pay(res.snapToken, {
          onSuccess: () => void verifyTopup(res.orderId),
          onPending: () => toast.info(t('Pembayaran pending. Selesaikan lalu klik Verifikasi.')),
          onError: () => toast.error(t('Pembayaran gagal atau dibatalkan.')),
          onClose: () =>
            toast.info(t('Jendela pembayaran ditutup. Klik Verifikasi setelah membayar.')),
        });
      } else if (res.redirectUrl) {
        window.open(res.redirectUrl, '_blank', 'noopener,noreferrer');
      }
    } catch (err: any) {
      toast.error(err?.message || t('Gagal memulai checkout top-up Dew.'));
    } finally {
      setTopupBusyPack(null);
    }
  };

  const handleVerifyPendingTopup = async () => {
    if (!pendingOrder) return;
    await verifyTopup(pendingOrder.orderId);
  };

  return (
    <div className="space-y-2.5">
      <div className="rounded-xl border border-currency-dew-paid/40 bg-currency-dew-paid/10 p-3 flex items-center justify-between gap-3">
        <div className="text-2xs space-y-0.5 min-w-0">
          <div className="font-bold text-currency-dew-paid-text flex items-center gap-1 flex-wrap">
            <Droplet className="size-3" />
            {t('Water Dew {{water}} · Honey Dew {{honey}}', {
              water: balance?.waterDew ?? 0,
              honey: balance?.honeyDew ?? 0,
            })}
          </div>
          <div className="text-muted-foreground truncate">
            {balance?.seasonEndsAt
              ? t('Water Dew hangus pada {{date}}', {
                  date: new Date(balance.seasonEndsAt).toLocaleDateString('id-ID'),
                })
              : t('Water Dew dipakai lebih dulu, lalu Honey Dew.')}
          </div>
        </div>
        <Button
          type="button"
          size="sm"
          onClick={() => void handleClaimDailyDew()}
          disabled={isClaimingDew}
          className="h-8 text-2xs shrink-0 bg-currency-dew-paid text-currency-dew-paid-foreground cursor-pointer"
        >
          {isClaimingDew ? (
            <Loader2 className="size-3 animate-spin mr-1" />
          ) : (
            <Droplet className="size-3 mr-1" />
          )}
          {t('Klaim Harian')}
        </Button>
      </div>
      {isLoadingPacks && effectivePacks.length === 0 ? (
        <div className="py-8 flex items-center justify-center gap-2 text-xs text-muted-foreground">
          <Loader2 className="size-4 animate-spin text-currency-dew-paid-text" />
          <span>{t('Memuat paket Dew...')}</span>
        </div>
      ) : effectivePacks.length === 0 ? (
        <div className="py-6 text-center text-xs text-muted-foreground">
          {t('Paket top-up Dew belum tersedia.')}
        </div>
      ) : (
        effectivePacks.map((pack) => (
          <div
            key={pack.id}
            className="rounded-xl border border-border bg-muted/25 p-3 space-y-2"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-xs font-bold">{t(pack.name)}</div>
                <div className="text-2xs text-muted-foreground">{t(pack.tagline)}</div>
              </div>
              <div className="text-right shrink-0">
                <div className="text-xs font-bold text-currency-dew-paid-text">
                  Rp {pack.finalPriceIdr.toLocaleString('id-ID')}
                </div>
                {pack.finalPriceIdr < pack.priceIdr && (
                  <div className="text-xss line-through text-muted-foreground">
                    Rp {pack.priceIdr.toLocaleString('id-ID')}
                  </div>
                )}
              </div>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={Boolean(topupBusyPack)}
              onClick={() => void handleTopupCheckout(pack.id)}
              className="w-full h-8 text-2xs font-semibold border-currency-dew-paid/40 hover:bg-currency-dew-paid/10 text-currency-dew-paid-text cursor-pointer"
            >
              {topupBusyPack === pack.id ? (
                <Loader2 className="size-3 animate-spin mr-1.5" />
              ) : (
                <ExternalLink className="size-3 mr-1.5" />
              )}
              {t('Top Up {{amount}} Dew', { amount: pack.dewAmount })}
            </Button>
          </div>
        ))
      )}

      {effectivePacks.length > 0 && (
        <p className="text-xss text-muted-foreground text-center pt-0.5">
          {t('Didukung oleh QRIS, E-Wallet & Transfer Bank')}
        </p>
      )}

      {pendingOrder && (
        <div className="rounded-lg border border-currency-dew-paid/40 bg-currency-dew-paid/10 p-3 flex items-center justify-between gap-2">
          <div className="text-2xs">
            <div className="font-bold">
              {t('Pembayaran dibuat:')} {pendingOrder.orderId}
            </div>
            <div className="text-muted-foreground">
              {t('Klik verifikasi setelah selesai membayar.')}
            </div>
          </div>
          <Button
            type="button"
            size="sm"
            onClick={() => void handleVerifyPendingTopup()}
            disabled={topupBusyPack === 'verify'}
            className="h-7 text-xs bg-currency-dew-paid text-currency-dew-paid-foreground cursor-pointer"
          >
            {topupBusyPack === 'verify' ? (
              <Loader2 className="size-3 animate-spin mr-1" />
            ) : null}
            {t('Verifikasi')}
          </Button>
        </div>
      )}
    </div>
  );
}

export interface DewTopupDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  packs?: DewTopupPackDto[];
  onStateUpdated?: (state: CopilotEntitlementStateDto) => void;
}

export function DewTopupDialog({
  open,
  onOpenChange,
  packs,
  onStateUpdated,
}: DewTopupDialogProps) {
  const { t } = useTranslation();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-card border-border text-foreground max-w-md z-[220]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <Droplet className="size-4 text-currency-dew-paid-text" />
            <span>{t('Isi Saldo Dew')}</span>
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            {t('Top up Dew Permanen (tidak kedaluwarsa) untuk Toko Dew, Atlas Copilot, maupun Atlas Agent. Nectar & Royal mendapat diskon 15%.')}
          </DialogDescription>
        </DialogHeader>

        <div className="py-2">
          <DewTopupPanel active={open} packs={packs} onStateUpdated={onStateUpdated} />
        </div>
      </DialogContent>
    </Dialog>
  );
}
