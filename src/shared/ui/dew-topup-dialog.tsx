import { useEffect, useState } from 'react';
import { Check, Droplet, Loader2, Plus, ShieldCheck } from 'lucide-react';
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
import { pendingTopup } from '@/shared/utils/pending-topup';
import type { ShopBalance } from '@/shared/contracts/shop/shop';

const DAILY_CLAIM_STORAGE_KEY = 'anticeil_daily_dew_claim_date';

function utcDateKey(date: Date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

function nextUtcMidnightMs(fromMs: number = Date.now()): number {
  const d = new Date(fromMs);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1);
}

function formatCountdown(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
}

export interface DewTopupPanelProps {
  active?: boolean;
  packs?: DewTopupPackDto[];
  honeyDewOnly?: boolean;
  onStateUpdated?: (state: CopilotEntitlementStateDto) => void;
}

export function DewTopupPanel({
  active = true,
  packs,
  honeyDewOnly = false,
  onStateUpdated,
}: DewTopupPanelProps) {
  const { t, locale } = useTranslation();
  const [loadedPacks, setLoadedPacks] = useState<DewTopupPackDto[]>([]);
  const [isLoadingPacks, setIsLoadingPacks] = useState(false);
  const [topupBusyPack, setTopupBusyPack] = useState<string | null>(null);
  const [balance, setBalance] = useState<ShopBalance | null>(null);
  const [isClaimingDew, setIsClaimingDew] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [claimedToday, setClaimedToday] = useState<boolean>(() => {
    try {
      return localStorage.getItem(DAILY_CLAIM_STORAGE_KEY) === utcDateKey();
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [active]);

  useEffect(() => {
    if (typeof balance?.dailyClaimedToday === 'boolean') {
      setClaimedToday(balance.dailyClaimedToday);
    }
  }, [balance?.dailyClaimedToday]);

  const parsedNextClaimAt = balance?.nextDailyClaimAt ? Date.parse(balance.nextDailyClaimAt) : NaN;
  const nextClaimAtMs = Number.isFinite(parsedNextClaimAt)
    ? parsedNextClaimAt
    : nextUtcMidnightMs(nowMs);

  useEffect(() => {
    if (!claimedToday || nowMs < nextClaimAtMs) return;
    setClaimedToday(false);
    try {
      localStorage.removeItem(DAILY_CLAIM_STORAGE_KEY);
    } catch {}
  }, [claimedToday, nowMs, nextClaimAtMs]);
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
        dailyClaimedToday: true,
        nextDailyClaimAt: res.nextDailyClaimAt || prev?.nextDailyClaimAt,
      }));
      setClaimedToday(true);
      try {
        localStorage.setItem(DAILY_CLAIM_STORAGE_KEY, utcDateKey());
      } catch {}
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
        pendingTopup.clear();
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

  const openRedirect = (redirectUrl?: string) => {
    if (redirectUrl) {
      window.open(redirectUrl, '_blank', 'noopener,noreferrer');
    } else {
      toast.error(t('Gagal membuka pembayaran Midtrans.'));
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
      pendingTopup.save({ orderId: res.orderId, redirectUrl: res.redirectUrl });

      await loadMidtransSnap(res.clientKey, res.isProduction);
      const snap = getSnap();

      if (snap && res.snapToken) {
        try {
          snap.pay(res.snapToken, {
            onSuccess: () => void verifyTopup(res.orderId),
            onPending: () => toast.info(t('Pembayaran pending. Selesaikan lalu klik Verifikasi.')),
            onError: () => toast.error(t('Pembayaran gagal atau dibatalkan.')),
            onClose: () =>
              toast.info(t('Jendela pembayaran ditutup. Klik Verifikasi setelah membayar.')),
          });
        } catch {
          openRedirect(res.redirectUrl);
        }
      } else {
        openRedirect(res.redirectUrl);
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

  const waterDew = Math.floor(balance?.waterDew ?? 0);
  const honeyDew = Math.floor(balance?.honeyDew ?? 0);
  const seasonEndLabel = balance?.seasonEndsAt
    ? new Date(balance.seasonEndsAt).toLocaleDateString(locale === 'id' ? 'id-ID' : 'en-US', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        timeZone: 'Asia/Jakarta',
      })
    : '';

  return (
    <div className="space-y-3">
      <section className="overflow-hidden rounded-xl border border-border bg-card">
        <div
          className={
            honeyDewOnly
              ? 'grid grid-cols-1'
              : 'grid grid-cols-2 divide-x divide-border/60 border-b border-border/60'
          }
        >
          {!honeyDewOnly && (
            <div className="min-w-0 p-3.5">
              <div className="flex items-center gap-1.5 text-2xs font-semibold text-muted-foreground">
                <Droplet className="size-3.5 shrink-0 text-currency-dew-text" />
                <span className="truncate">{t('Water Dew')}</span>
              </div>
              <div className="mt-1.5 text-lg font-black leading-none tabular-nums text-currency-dew-text">
                {waterDew.toLocaleString()}
              </div>
            </div>
          )}
          <div className="min-w-0 p-3.5">
            <div className="flex items-center gap-1.5 text-2xs font-semibold text-muted-foreground">
              <Droplet className="size-3.5 shrink-0 text-currency-dew-paid-text" />
              <span className="truncate">{t('Honey Dew')}</span>
            </div>
            <div className="mt-1.5 text-lg font-black leading-none tabular-nums text-currency-dew-paid-text">
              {honeyDew.toLocaleString()}
            </div>
          </div>
        </div>
        {!honeyDewOnly && (
          <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
            <p className="min-w-0 truncate text-2xs text-muted-foreground">
              {seasonEndLabel
                ? t('Water Dew hangus pada {{date}}', { date: seasonEndLabel })
                : t('Water Dew dipakai lebih dulu, lalu Honey Dew.')}
            </p>
            {claimedToday ? (
              <span className="flex h-7 shrink-0 items-center gap-1.5 rounded-lg border border-success/40 bg-success/10 px-2.5 text-2xs font-bold text-success-text">
                <Check className="size-3.5" />
                <span>{t('Sudah diklaim hari ini')}</span>
                <span className="tabular-nums opacity-80">· {formatCountdown(nextClaimAtMs - nowMs)}</span>
              </span>
            ) : (
              <Button
                type="button"
                size="sm"
                onClick={() => void handleClaimDailyDew()}
                disabled={isClaimingDew}
                className="h-7 shrink-0 cursor-pointer rounded-lg bg-primary px-2.5 text-2xs font-bold text-primary-foreground hover:bg-primary/90"
              >
                {isClaimingDew ? (
                  <Loader2 className="size-3 animate-spin" />
                ) : (
                  <Plus className="size-3" />
                )}
                {t('Klaim Harian')}
              </Button>
            )}
          </div>
        )}
      </section>

      <div className="flex items-center justify-between gap-2 px-0.5">
        <span className="text-2xs font-bold label-caps text-muted-foreground">
          {t('Paket Top Up')}
        </span>
        <span className="text-2xs text-muted-foreground">{t('Tanpa kedaluwarsa')}</span>
      </div>
      {isLoadingPacks && effectivePacks.length === 0 ? (
        <div className="grid gap-2.5 sm:grid-cols-2">
          {[0, 1].map((index) => (
            <div
              key={index}
              className="h-[96px] animate-pulse rounded-xl border border-border bg-muted/40"
            />
          ))}
        </div>
      ) : effectivePacks.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-border bg-muted/20 px-4 py-8 text-center">
          <div className="grid size-10 place-items-center rounded-lg border border-border bg-card text-muted-foreground">
            <Droplet className="size-4" />
          </div>
          <p className="text-xs font-semibold text-muted-foreground">
            {t('Paket top-up Dew belum tersedia.')}
          </p>
        </div>
      ) : (
        <div className="grid gap-2.5 sm:grid-cols-2">
          {effectivePacks.map((pack) => (
            <div
              key={pack.id}
              className="flex flex-col gap-2.5 rounded-xl border border-border bg-card p-3"
            >
              <div className="min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-xs font-bold text-foreground">{t(pack.name)}</span>
                  <span className="shrink-0 text-xs font-black tabular-nums text-currency-dew-paid-text">
                    {pack.dewAmount.toLocaleString()} Dew
                  </span>
                </div>
                <p className="mt-0.5 line-clamp-1 text-2xs text-muted-foreground">{t(pack.tagline)}</p>
              </div>
              <div className="mt-auto flex items-end justify-between gap-2">
                <div className="flex min-w-0 items-baseline gap-1.5">
                  <span className="text-xs font-bold text-foreground">
                    Rp {pack.finalPriceIdr.toLocaleString('id-ID')}
                  </span>
                  {pack.finalPriceIdr < pack.priceIdr && (
                    <span className="truncate text-xss text-muted-foreground line-through">
                      Rp {pack.priceIdr.toLocaleString('id-ID')}
                    </span>
                  )}
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={Boolean(topupBusyPack)}
                  onClick={() => void handleTopupCheckout(pack.id)}
                  className="h-7 shrink-0 cursor-pointer rounded-lg border-currency-dew-paid/40 px-2.5 text-2xs font-semibold text-currency-dew-paid-text hover:bg-currency-dew-paid/10 hover:text-currency-dew-paid-text"
                >
                  {topupBusyPack === pack.id ? (
                    <Loader2 className="size-3 animate-spin" />
                  ) : (
                    <Plus className="size-3" />
                  )}
                  {t('Beli')}
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {effectivePacks.length > 0 && (
        <p className="flex items-center justify-center gap-1.5 pt-0.5 text-2xs text-muted-foreground">
          <ShieldCheck className="size-3.5" />
          {t('Didukung oleh QRIS, E-Wallet & Transfer Bank')}
        </p>
      )}

      {pendingOrder && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-currency-dew-paid/30 bg-currency-dew-paid/[0.06] p-3">
          <div className="min-w-0 text-2xs">
            <div className="truncate font-bold text-foreground">
              {t('Pembayaran dibuat:')} <span className="font-mono">{pendingOrder.orderId}</span>
            </div>
            <p className="text-muted-foreground">{t('Klik verifikasi setelah selesai membayar.')}</p>
          </div>
          <Button
            type="button"
            size="sm"
            onClick={() => void handleVerifyPendingTopup()}
            disabled={topupBusyPack === 'verify'}
            className="h-7 shrink-0 cursor-pointer rounded-lg bg-primary px-2.5 text-2xs font-bold text-primary-foreground hover:bg-primary/90"
          >
            {topupBusyPack === 'verify' ? <Loader2 className="size-3 animate-spin" /> : null}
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
  honeyDewOnly?: boolean;
  onStateUpdated?: (state: CopilotEntitlementStateDto) => void;
}

export function DewTopupDialog({
  open,
  onOpenChange,
  packs,
  honeyDewOnly,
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
          <DewTopupPanel
            active={open}
            packs={packs}
            honeyDewOnly={honeyDewOnly}
            onStateUpdated={onStateUpdated}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
