import React, { useState, useEffect } from 'react';
import {
  Zap,
  Gift,
  Check,
  Sparkles,
  ExternalLink,
  Heart,
  Smile,
  Flame,
  Tv,
  User,
  MonitorPlay,
  Video,
  Crown,
  Building2,
  ShieldCheck,
  Copy,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { api } from '@/lib/api';
import { useTranslation } from '@/core/i18n';
import { toast } from 'sonner';
import {
  subscriptionsApi,
  type UserSubscription,
} from '@/features/billing/api/subscriptions-api';
import { giftsApi } from '@/features/billing/api/gifts-api';
import { getEffectivePlanId } from '@/features/billing/lib/plan-entitlements';
import { shopApi } from '@/features/shop/api/shop-api';
import { SendGiftDialog } from '@/features/gifts';

export interface NectarSubtabProps {
  theme?: any;
}

export type NitroSubtabProps = NectarSubtabProps;

export function NectarSubtab({ theme }: NectarSubtabProps) {
  const { t } = useTranslation();
  const [subscribing, setSubscribing] = useState<string | null>(null);
  const [billingCycle, setBillingCycle] = useState<'month' | 'year'>('month');
  const [currentSub, setCurrentSub] = useState<UserSubscription | null>(null);
  const [isGiftDialogOpen, setIsGiftDialogOpen] = useState(false);
  const [isSalesDialogOpen, setIsSalesDialogOpen] = useState(false);
  const [isRewardDialogOpen, setIsRewardDialogOpen] = useState(false);
  const [claimingChoiceId, setClaimingChoiceId] = useState<string | null>(null);
  const [salesCompany, setSalesCompany] = useState('');
  const [salesEmail, setSalesEmail] = useState('');
  const [salesTeamSize, setSalesTeamSize] = useState(() => t('50-250 anggota'));
  const [salesNotes, setSalesNotes] = useState('');
  const [wishlistedPlanIds, setWishlistedPlanIds] = useState<Set<string>>(new Set());
  const [togglingPlanId, setTogglingPlanId] = useState<string | null>(null);

  const activePlanId = getEffectivePlanId(currentSub);
  const isNectarWishlisted = wishlistedPlanIds.has('nectar_boost');
  const isTogglingWishlist = togglingPlanId === 'nectar_boost';

  const PLAN_WISHLIST_META: Record<
    'nectar_basic' | 'nectar_boost' | 'royal_enterprise',
    { name: string; description: string; priceIdr: number; priceDew: number }
  > = {
    nectar_basic: {
      name: t('Pollen (Basic)'),
      description: t('Upload file hingga 50MB, custom emoji, Super Reactions, dan 100 Kredit AI Atlas / hari.'),
      priceIdr: 29000,
      priceDew: 290,
    },
    nectar_boost: {
      name: t('Nectar (Paket VIP)'),
      description: t(
        'Kapasitas upload 1GB, streaming 4K, 2 Colony Boost gratis, custom banner & avatar profil, dan 500 Kredit AI Atlas / hari.',
      ),
      priceIdr: 85000,
      priceDew: 850,
    },
    royal_enterprise: {
      name: t('Royal Enterprise'),
      description: t('Corporate SSO, upload tanpa batas, 10 Colony Boosts, audit log 365 hari, dan Atlas AI Unlimited.'),
      priceIdr: 499000,
      priceDew: 4990,
    },
  };

  useEffect(() => {
    let active = true;
    const loadSubscription = () => {
      subscriptionsApi
        .getSubscription()
        .then((sub) => {
          if (active) setCurrentSub(sub);
        })
        .catch(() => {});
    };
    loadSubscription();
    window.addEventListener('anticeil_subscription_changed', loadSubscription);

    shopApi
      .getWishlist()
      .then((list) => {
        if (active && Array.isArray(list)) {
          setWishlistedPlanIds(new Set(list.map((it) => it.id)));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
      window.removeEventListener('anticeil_subscription_changed', loadSubscription);
    };
  }, []);

  const handleTogglePlanWishlist = async (
    planId: 'nectar_basic' | 'nectar_boost' | 'royal_enterprise',
  ) => {
    if (togglingPlanId) return;
    const wasWishlisted = wishlistedPlanIds.has(planId);
    const meta = PLAN_WISHLIST_META[planId];

    setWishlistedPlanIds((prev) => {
      const next = new Set(prev);
      if (wasWishlisted) next.delete(planId);
      else next.add(planId);
      return next;
    });
    setTogglingPlanId(planId);

    try {
      const res = await shopApi.toggleWishlist(planId, {
        id: planId,
        name: meta.name,
        description: meta.description,
        category: 'subscription' as any,
        priceIdr: meta.priceIdr,
        priceDew: meta.priceDew,
        previewIcon: '/atlas-nectar.png',
      });
      if (res.success) {
        setWishlistedPlanIds((prev) => {
          const next = new Set(prev);
          if (res.isWishlisted) next.add(planId);
          else next.delete(planId);
          return next;
        });
        toast.success(
          res.isWishlisted
            ? t('{{name}} ditambahkan ke wishlist!', { name: meta.name })
            : t('{{name}} dihapus dari wishlist.', { name: meta.name }),
        );
      } else {
        setWishlistedPlanIds((prev) => {
          const next = new Set(prev);
          if (wasWishlisted) next.add(planId);
          else next.delete(planId);
          return next;
        });
        toast.error(t('Gagal memperbarui wishlist'));
      }
    } catch {
      setWishlistedPlanIds((prev) => {
        const next = new Set(prev);
        if (wasWishlisted) next.add(planId);
        else next.delete(planId);
        return next;
      });
      toast.error(t('Gagal memperbarui wishlist'));
    } finally {
      setTogglingPlanId(null);
    }
  };

  const handleToggleNectarWishlist = () => handleTogglePlanWishlist('nectar_boost');

  const handleSubscribe = async (plan: 'nectar_basic' | 'nectar_boost' | 'royal_enterprise') => {
    setSubscribing(plan);
    const onSubscriptionPaid = async (bonusDew?: number) => {
      const updated = await subscriptionsApi.getSubscription().catch(() => null);
      if (updated) setCurrentSub(updated);
      const resolvedDew =
        bonusDew ??
        (plan === 'royal_enterprise' ? 2500 : plan === 'nectar_boost' ? 500 : 150);
      confetti({ particleCount: 100, spread: 70, origin: { y: 0.6 } });
      toast.success(
        plan === 'royal_enterprise'
          ? t('Selamat! Anda sekarang berlangganan Royal Enterprise (+{{amount}} Bonus Dew)! 👑', { amount: resolvedDew })
          : plan === 'nectar_boost'
          ? t('Selamat! Anda sekarang berlangganan Nectar VIP (+{{amount}} Bonus Dew)! 🎉', { amount: resolvedDew })
          : t('Selamat! Anda sekarang berlangganan Pollen (+{{amount}} Bonus Dew)! 🎉', { amount: resolvedDew }),
      );
    };

    try {
      await subscriptionsApi.runGatewayCheckout<{
        success?: boolean;
        message?: string;
        dewGranted?: number;
        newBalance?: unknown;
      }>({
        mayarPayload: { plan, cycle: billingCycle },
        createMidtransToken: () => subscriptionsApi.createMidtransToken(plan, billingCycle),
        verifyMidtransPayment: (orderId) => subscriptionsApi.verifyMidtransPayment(orderId),
        onVerified: async (verifyRes) => {
          await onSubscriptionPaid(verifyRes?.dewGranted);
          if (verifyRes?.newBalance) {
            window.dispatchEvent(new CustomEvent('anticeil_balance_changed', { detail: verifyRes.newBalance }));
          } else {
            shopApi
              .getBalance()
              .then((b) => {
                if (b) window.dispatchEvent(new CustomEvent('anticeil_balance_changed', { detail: b }));
              })
              .catch(() => {});
          }
        },
        onDone: () => setSubscribing(null),
        mayarOpenMessage: t('Halaman pembayaran Mayar dibuka. Selesaikan pembayaran untuk mengaktifkan paket.'),
        verifyLoadingMessage: t('Memverifikasi pembayaran...'),
        pendingMessage: t('Pembayaran pending. Silakan selesaikan pembayaran di QRIS atau Virtual Account Anda.'),
        errorMessage: t('Pembayaran gagal atau dibatalkan.'),
        redirectMessage: t('Selesaikan pembayaran di tab baru, lalu cek status transaksi di tab Tagihan.'),
      });
    } catch (err: any) {
      toast.error(err?.message || t('Gagal memproses langganan'));
    } finally {
      setSubscribing(null);
    }
  };

  const handleGiftCheckout = async (
    tier: 'pollen' | 'nectar' | 'royal' | 'nitro' | 'nitro_basic',
  ) => {
    const giftType =
      tier === 'pollen' || tier === 'nitro_basic'
        ? 'nectar_basic'
        : tier === 'royal'
        ? 'royal_enterprise'
        : 'nectar_boost';
    const subKey = `gift_${giftType}`;
    setSubscribing(subKey);

    const onGiftPaid = (code?: string) => {
      confetti({ particleCount: 90, spread: 70, origin: { y: 0.6 } });
      toast.success(
        code
          ? t('Hadiah berhasil dibuat! Kode Voucher: {{code}} (tersimpan di Gift Inventory) 🎁', { code })
          : t('Hadiah berhasil dibuat dan tersimpan di Gift Inventory! 🎁'),
      );
    };

    try {
      await subscriptionsApi.runGatewayCheckout<{ success?: boolean; message?: string; code?: string }>({
        mayarPayload: { isGift: true, giftType, cycle: billingCycle },
        createMidtransToken: () => giftsApi.createGiftToken(giftType),
        verifyMidtransPayment: (orderId) => giftsApi.verifyGiftPayment(orderId),
        onVerified: (verifyRes) => {
          onGiftPaid(verifyRes?.code);
        },
        onDone: () => setSubscribing(null),
        mayarOpenMessage: t('Halaman pembayaran Mayar dibuka. Selesaikan pembayaran untuk membuat voucher hadiah.'),
        verifyLoadingMessage: t('Memverifikasi pembayaran hadiah...'),
        pendingMessage: t('Pembayaran hadiah pending. Cek kembali setelah QRIS/VA terbayar.'),
        errorMessage: t('Pembayaran hadiah dibatalkan atau gagal.'),
        redirectMessage: t('Selesaikan pembayaran hadiah di tab baru, lalu lihat kode di tab Gift Inventory.'),
      });
    } catch (err: any) {
      toast.error(err?.message || t('Gagal memproses pembelian hadiah'));
    } finally {
      setSubscribing(null);
    }
  };

  return (
    <div className="space-y-6 relative">
      {/* ── 1. HERO BANNER ── */}
      <div className="rounded-2xl p-5 sm:p-6 bg-linear-to-r from-tier-nectar via-tier-nectar-mid to-tier-nectar-end text-tier-nectar-foreground relative overflow-visible shadow-xl">
        {/* Clipped background accents */}
        <div className="absolute inset-0 overflow-hidden rounded-2xl pointer-events-none">
          <Sparkles className="w-5 h-5 text-tier-pollen absolute top-5 left-8 animate-pulse" />
          <Sparkles className="w-4 h-4 text-tier-nectar-foreground/70 absolute top-14 left-1/3 opacity-70" />
          <Sparkles className="w-6 h-6 text-tier-nectar-foreground/80 absolute bottom-6 right-12 animate-pulse" />
          <div className="absolute -top-16 -right-16 w-48 h-48 bg-tier-nectar-foreground/10 rounded-full blur-2xl" />
          <div className="absolute -bottom-16 -left-16 w-48 h-48 bg-accent-purple/20 rounded-full blur-2xl" />
        </div>

        {/* Left Mascot decoration mirroring right mascot */}
        <div className="hidden md:block absolute left-14 bottom-1 h-32 sm:h-36 w-auto pointer-events-none drop-shadow-[0_12px_24px_var(--backdrop)] z-20">
          <img
            src="/atlas-nectar-left.png"
            alt={t('Atlas Mascot Left')}
            className="h-full w-auto object-contain select-none"
          />
        </div>

        {/* Mascot decoration sized cleanly inside banner so antennas never clip */}
        <div className="hidden md:block absolute right-14 bottom-1 h-32 sm:h-36 w-auto pointer-events-none drop-shadow-[0_12px_24px_var(--backdrop)] z-20">
          <img
            src="/atlas-nectar.png"
            alt={t('Atlas Mascot')}
            className="h-full w-auto object-contain select-none"
          />
        </div>

        {/* Heart bookmark top-right */}
        <button
          type="button"
          onClick={handleToggleNectarWishlist}
          disabled={isTogglingWishlist}
          aria-label={isNectarWishlisted ? t('Hapus dari Wishlist') : t('Simpan ke Wishlist')}
          className={cn(
            'absolute top-4 right-4 p-2 rounded-xl bg-scrim/30 hover:bg-scrim/50 backdrop-blur-md transition-colors cursor-pointer z-30',
            isNectarWishlisted ? 'text-tier-nectar-accent' : 'text-tier-nectar-foreground/90 hover:text-tier-nectar-foreground',
          )}
          title={isNectarWishlisted ? t('Hapus dari Wishlist') : t('Simpan ke Wishlist')}
        >
          <Heart className={cn('w-4 h-4', isNectarWishlisted && 'fill-tier-nectar-accent')} />
        </button>

        <div className="relative z-10 max-w-xl mx-auto text-center space-y-2">
          <h2 className="text-xl sm:text-2xl font-black tracking-tight uppercase text-tier-nectar-foreground drop-shadow-sm">
            {t('Unlock a World of Perks with Nectar')}
          </h2>
          <p className="text-xs sm:text-sm text-tier-nectar-foreground/90 leading-relaxed font-medium">
            {t('Mulai dari IDR 29,000 / bulan. Batalkan kapan saja.')}
          </p>

          <div className="pt-2 flex flex-wrap items-center justify-center gap-2.5">
            <Button
              size="default"
              onClick={() => handleSubscribe('nectar_boost')}
              disabled={subscribing !== null}
              className="bg-tier-nectar-foreground hover:bg-tier-nectar-foreground/90 text-tier-nectar font-black text-xs sm:text-sm h-9 px-5 rounded-xl shadow-lg cursor-pointer flex items-center gap-2"
            >
              <Zap className="w-4 h-4 fill-current text-tier-nectar-end" />
              <span>{subscribing === 'nectar_boost' ? t('Mengaktifkan...') : t('Subscribe')}</span>
            </Button>

            <Button
              size="default"
              variant="outline"
              onClick={() => setIsGiftDialogOpen(true)}
              className="bg-tier-nectar-foreground/10 enabled:hover:bg-tier-nectar-foreground/20 text-tier-nectar-foreground enabled:hover:text-tier-nectar-foreground border-tier-nectar-foreground/30 font-bold text-xs sm:text-sm h-9 px-5 rounded-xl backdrop-blur-sm cursor-pointer flex items-center gap-2"
            >
              <Gift className="w-4 h-4 text-tier-nectar-foreground" />
              <span>{t('Gift Nectar')}</span>
            </Button>
          </div>
        </div>
      </div>

      {/* ── 2. BILLING CYCLE TOGGLE & THREE TIER CARDS ── */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-foreground">
            {t('Pilih Paket Langganan')}
          </h3>
          {activePlanId !== 'free' && (
            <p className="text-[11px] text-success-text font-semibold mt-0.5">
              {t('Paket aktif saat ini:')}{' '}
              {activePlanId === 'royal_enterprise'
                ? 'Royal Enterprise 👑'
                : activePlanId === 'nectar_boost'
                ? 'Nectar VIP 🚀'
                : 'Pollen 🌼'}
            </p>
          )}
        </div>
        <div
          className="inline-flex items-center rounded-xl bg-muted/60 border border-border p-1"
          role="group"
          aria-label={t('Siklus Tagihan')}
        >
          <button
            type="button"
            onClick={() => setBillingCycle('month')}
            className={cn(
              'px-3 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer',
              billingCycle === 'month'
                ? 'bg-primary text-primary-foreground shadow-xs'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {t('Bulanan')}
          </button>
          <button
            type="button"
            onClick={() => setBillingCycle('year')}
            className={cn(
              'px-3 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5',
              billingCycle === 'year'
                ? 'bg-primary text-primary-foreground shadow-xs'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            <span>{t('Tahunan')}</span>
            <span
              className={cn(
                'text-[9px] font-black uppercase px-1.5 py-0.5 rounded',
                billingCycle === 'year'
                  ? 'bg-primary-foreground/20 text-primary-foreground'
                  : 'bg-success/20 text-success-text',
              )}
            >
              -17%
            </span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch">
        {/* TIER 1: POLLEN (BASIC) */}
        <div className="relative rounded-2xl bg-card border border-border/80 hover:border-tier-pollen/50 p-4 sm:p-5 flex flex-col justify-between transition-all group shadow-xs hover:shadow-md">
          {activePlanId === 'nectar_basic' && (
            <div className="absolute -top-3 right-4 px-2.5 py-0.5 rounded-full bg-success-solid text-[9px] font-black uppercase tracking-wider text-success-foreground shadow-md">
              {t('PAKET AKTIF')}
            </div>
          )}
          <div className="space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base sm:text-lg font-black tracking-wide text-tier-pollen-text">{t('POLLEN')}</h3>
                  <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-full bg-tier-pollen/15 text-tier-pollen-text border border-tier-pollen/30">
                    {t('BASIC')}
                  </span>
                </div>
                <div className="mt-1">
                  <span className="text-lg sm:text-xl font-black text-foreground">
                    {billingCycle === 'year' ? 'IDR 290,000' : 'IDR 29,000'}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {billingCycle === 'year' ? t('/tahun') : t('/bulan')}
                  </span>
                </div>
                <span className="text-[10px] text-muted-foreground block mt-0.5">
                  {billingCycle === 'year' ? t('Setara IDR 24,167/bulan') : t('IDR 290,000/tahun')}
                </span>
              </div>
              <button
                type="button"
                onClick={() => handleTogglePlanWishlist('nectar_basic')}
                disabled={togglingPlanId === 'nectar_basic'}
                title={
                  wishlistedPlanIds.has('nectar_basic')
                    ? t('Hapus dari Wishlist')
                    : t('Simpan ke Wishlist')
                }
                className="size-10 rounded-xl bg-tier-pollen/10 border border-tier-pollen/20 hover:border-accent-pink/50 hover:bg-accent-pink/10 flex items-center justify-center text-xl shadow-2xs shrink-0 transition-colors cursor-pointer"
              >
                <span className={cn(wishlistedPlanIds.has('nectar_basic') ? 'hidden' : 'group-hover:hidden')}>
                  🌼
                </span>
                <Heart
                  className={cn(
                    'w-4 h-4 transition-transform group-hover:scale-110',
                    wishlistedPlanIds.has('nectar_basic')
                      ? 'block text-accent-pink-text fill-accent-pink-text'
                      : 'hidden group-hover:block text-accent-pink-text',
                  )}
                />
              </button>
            </div>

            <div className="w-full h-px bg-border/60" />

            <div className="space-y-2 text-xs text-foreground/80">
              <div className="flex items-center gap-2">
                <span className="text-tier-pollen-text font-black">↑</span>
                <span>{t('Upload file hingga 50MB & HD 720p 60fps')}</span>
              </div>
              <div className="flex items-center gap-2">
                <span>⏳</span>
                <span>{t('Media DM aman selama aktif (+90 hari setelah berakhir)')}</span>
              </div>
              <div className="flex items-center gap-2">
                <span>😊</span>
                <span>{t('Custom emoji di mana saja')}</span>
              </div>
              <div className="flex items-center gap-2">
                <span>💥</span>
                <span>{t('Super Reactions tanpa batas')}</span>
              </div>
              <div className="flex items-center gap-2">
                <span>🛡️</span>
                <span>{t('Badge profil spesial Pollen')}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-tier-pollen-text font-bold">⚡</span>
                <span className="font-semibold text-tier-pollen-text">{t('100 Kredit AI Atlas / hari')}</span>
              </div>
              <div className="flex items-center gap-2">
                <span>🎙️</span>
                <span>{t('Copilot: Warm-up Unlimited & 3 suara Kokoro')}</span>
              </div>
              <div className="flex items-center gap-2">
                <span>💧</span>
                <span className="font-semibold text-currency-dew-text">{t('+150 Bonus Dew (hingga 300 mnt Copilot)')}</span>
              </div>
            </div>
          </div>

          <div className="pt-5 flex flex-col gap-2">
            <Button
              onClick={() => handleSubscribe('nectar_basic')}
              disabled={subscribing !== null}
              className="w-full bg-tier-pollen hover:bg-tier-pollen/90 text-tier-pollen-foreground font-bold text-xs h-9 rounded-xl shadow-xs transition-all cursor-pointer"
            >
              {subscribing === 'nectar_basic'
                ? t('Mengaktifkan...')
                : activePlanId === 'nectar_basic'
                ? t('Perpanjang Pollen')
                : t('Get Pollen')}
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={subscribing !== null}
              onClick={() => handleGiftCheckout('pollen')}
              className="w-full text-xs font-semibold h-8 rounded-xl border-border text-muted-foreground hover:text-foreground cursor-pointer"
            >
              {subscribing === 'gift_nectar_basic' ? t('Memproses Gift...') : t('Gift Pollen')}
            </Button>
          </div>
        </div>

        {/* TIER 2: NECTAR (POPULAR) */}
        <div className="relative rounded-2xl bg-card border-2 border-primary hover:border-primary/90 p-4 sm:p-5 flex flex-col justify-between transition-all group shadow-md hover:shadow-lg">
          <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-full bg-linear-to-r from-accent-indigo to-accent-pink text-[9px] font-black uppercase tracking-wider text-tier-nectar-foreground shadow-md">
            {t('POPULAR')}
          </div>
          {activePlanId === 'nectar_boost' && (
            <div className="absolute -top-3 right-4 px-2.5 py-0.5 rounded-full bg-success-solid text-[9px] font-black uppercase tracking-wider text-success-foreground shadow-md">
              {t('PAKET AKTIF')}
            </div>
          )}

          <div className="space-y-4">
            <div className="flex items-start justify-between pt-1">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base sm:text-lg font-black tracking-wide text-warning-text">{t('NECTAR')}</h3>
                </div>
                <div className="mt-1">
                  <span className="text-lg sm:text-xl font-black text-foreground">
                    {billingCycle === 'year' ? 'IDR 850,000' : 'IDR 85,000'}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {billingCycle === 'year' ? t('/tahun') : t('/bulan')}
                  </span>
                </div>
                <span className="text-[10px] text-muted-foreground block mt-0.5">
                  {billingCycle === 'year' ? t('Setara IDR 70,833/bulan') : t('IDR 850,000/tahun')} •{' '}
                  <span className="text-warning-text font-semibold">{t('Hemat 17% per tahun')}</span>
                </span>
              </div>
              <button
                type="button"
                onClick={() => handleTogglePlanWishlist('nectar_boost')}
                disabled={togglingPlanId === 'nectar_boost'}
                title={
                  wishlistedPlanIds.has('nectar_boost')
                    ? t('Hapus dari Wishlist')
                    : t('Simpan ke Wishlist')
                }
                className="size-10 rounded-xl bg-linear-to-br from-accent-indigo/20 to-accent-pink/20 border border-primary/30 hover:border-accent-pink/50 hover:bg-accent-pink/15 flex items-center justify-center text-xl shadow-2xs shrink-0 transition-colors cursor-pointer"
              >
                <span className={cn(wishlistedPlanIds.has('nectar_boost') ? 'hidden' : 'group-hover:hidden')}>
                  🚀
                </span>
                <Heart
                  className={cn(
                    'w-4 h-4 transition-transform group-hover:scale-110',
                    wishlistedPlanIds.has('nectar_boost')
                      ? 'block text-accent-pink-text fill-accent-pink-text'
                      : 'hidden group-hover:block text-accent-pink-text',
                  )}
                />
              </button>
            </div>

            <div className="w-full h-px bg-border/60" />

            <div className="space-y-2 text-xs text-foreground/80">
              <div className="flex items-center gap-2">
                <span className="text-primary font-black">↑</span>
                <span>{t('Kapasitas upload file 1GB')}</span>
              </div>
              <div className="flex items-center gap-2">
                <span>⏳</span>
                <span>{t('Media DM aman selama aktif (+90 hari setelah berakhir)')}</span>
              </div>
              <div className="flex items-center gap-2">
                <span>😊</span>
                <span>{t('Custom emoji di mana saja')}</span>
              </div>
              <div className="flex items-center gap-2">
                <span>💥</span>
                <span>{t('Super Reactions tanpa batas')}</span>
              </div>
              <div className="flex items-center gap-2">
                <span>🖵</span>
                <span>{t('Streaming video kualitas HD 4K 60fps')}</span>
              </div>
              <div className="flex items-center gap-2">
                <span>💎</span>
                <span>{t('2 Free Colony Boosts')}</span>
              </div>
              <div className="flex items-center gap-2">
                <span>👤</span>
                <span>{t('Custom banner & avatar profil')}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-primary font-bold">⚡</span>
                <span className="font-semibold text-primary">{t('500 Kredit AI Atlas / hari & Model Pro (120B)')}</span>
              </div>
              <div className="flex items-center gap-2">
                <span>🎙️</span>
                <span>{t('Copilot: Full suara Kokoro & diskon 15% top-up Dew')}</span>
              </div>
              <div className="flex items-center gap-2">
                <span>💧</span>
                <span className="font-semibold text-currency-dew-text">{t('+500 Bonus Dew (hingga 1.000 mnt Copilot)')}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsRewardDialogOpen(true)}
              className="w-full text-left p-2.5 rounded-xl bg-muted/40 hover:bg-muted/70 border border-border/50 hover:border-primary/40 flex items-center justify-between gap-2.5 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="size-7 rounded-lg bg-success/20 border border-success/40 flex items-center justify-center text-sm shrink-0">
                  🔮
                </div>
                <div className="min-w-0">
                  <span className="text-[11px] font-bold text-foreground block">{t('Free Reward Choice')}</span>
                  <span className="text-[9px] text-muted-foreground block truncate">
                    {currentSub?.rewardChoice?.claimedChoiceId
                      ? t('Hadiah periode ini sudah diklaim')
                      : currentSub?.rewardChoice?.eligible
                        ? t('Klik untuk memilih & klaim 1 dari 3 bonus gratis')
                        : t('3 pilihan bonus tersedia • Klik untuk lihat')}
                  </span>
                </div>
              </div>
              <span className="text-[10px] font-bold text-primary shrink-0">
                {currentSub?.rewardChoice?.claimedChoiceId ? t('Diklaim ✓') : t('Pilih →')}
              </span>
            </button>
          </div>

          <div className="pt-5 flex flex-col gap-2">
            <Button
              onClick={() => handleSubscribe('nectar_boost')}
              disabled={subscribing !== null}
              className="w-full bg-linear-to-r from-accent-indigo to-accent-pink hover:opacity-95 text-tier-nectar-foreground font-bold text-xs h-9 rounded-xl shadow-md transition-all cursor-pointer"
            >
              {subscribing === 'nectar_boost'
                ? t('Mengaktifkan...')
                : activePlanId === 'nectar_boost'
                ? t('Perpanjang Nectar VIP')
                : t('Get Nectar')}
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={subscribing !== null}
              onClick={() => setIsGiftDialogOpen(true)}
              className="w-full text-xs font-semibold h-8 rounded-xl border-border text-muted-foreground hover:text-foreground cursor-pointer"
            >
              {t('Gift Nectar')}
            </Button>
          </div>
        </div>

        {/* TIER 3: ROYAL (ENTERPRISE) */}
        <div className="relative rounded-2xl bg-card border border-tier-royal/40 hover:border-tier-royal p-4 sm:p-5 flex flex-col justify-between transition-all group shadow-xs hover:shadow-md">
          <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-full bg-linear-to-r from-tier-royal to-tier-pollen text-[9px] font-black uppercase tracking-wider text-tier-royal-foreground shadow-md flex items-center gap-1">
            <span>👑</span>
            <span>{t('ROYAL ENTERPRISE')}</span>
          </div>
          {activePlanId === 'royal_enterprise' && (
            <div className="absolute -top-3 right-4 px-2.5 py-0.5 rounded-full bg-success-solid text-[9px] font-black uppercase tracking-wider text-success-foreground shadow-md">
              {t('PAKET AKTIF')}
            </div>
          )}

          <div className="space-y-4">
            <div className="flex items-start justify-between pt-1">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base sm:text-lg font-black tracking-wide text-tier-royal-text">{t('ROYAL')}</h3>
                </div>
                <div className="mt-1">
                  <span className="text-lg sm:text-xl font-black text-foreground">
                    {billingCycle === 'year' ? 'IDR 4,990,000' : 'IDR 499,000'}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {billingCycle === 'year' ? t('/tahun') : t('/bulan')}
                  </span>
                </div>
                <span className="text-[10px] text-tier-royal-text/90 font-medium block mt-0.5">
                  {billingCycle === 'year'
                    ? t('Setara IDR 415,833/bulan • Sovereign Tier')
                    : t('Sovereign Colony Tier')}
                </span>
              </div>
              <button
                type="button"
                onClick={() => handleTogglePlanWishlist('royal_enterprise')}
                disabled={togglingPlanId === 'royal_enterprise'}
                title={
                  wishlistedPlanIds.has('royal_enterprise')
                    ? t('Hapus dari Wishlist')
                    : t('Simpan ke Wishlist')
                }
                className="size-10 rounded-xl bg-tier-royal/15 border border-tier-royal/30 hover:border-accent-pink/50 hover:bg-accent-pink/15 flex items-center justify-center text-xl shadow-2xs shrink-0 transition-colors cursor-pointer"
              >
                <span className={cn(wishlistedPlanIds.has('royal_enterprise') ? 'hidden' : 'group-hover:hidden')}>
                  👑
                </span>
                <Heart
                  className={cn(
                    'w-4 h-4 transition-transform group-hover:scale-110',
                    wishlistedPlanIds.has('royal_enterprise')
                      ? 'block text-accent-pink-text fill-accent-pink-text'
                      : 'hidden group-hover:block text-accent-pink-text',
                  )}
                />
              </button>
            </div>

            <div className="w-full h-px bg-border/60" />

            <div className="space-y-2 text-xs text-foreground/80">
              <div className="flex items-center gap-2">
                <span className="text-tier-royal-text font-black">★</span>
                <span>{t('Corporate SSO & JIT Domain')}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-tier-royal-text font-black">↑</span>
                <span>{t('Upload file tanpa batas & Streaming 4K 60fps')}</span>
              </div>
              <div className="flex items-center gap-2">
                <span>⏳</span>
                <span>{t('Media DM aman selama aktif (+90 hari setelah berakhir)')}</span>
              </div>
              <div className="flex items-center gap-2">
                <span>💎</span>
                <span>{t('10 Free Colony Boosts')}</span>
              </div>
              <div className="flex items-center gap-2">
                <span>📋</span>
                <span>{t('Retensi audit log 365 hari')}</span>
              </div>
              <div className="flex items-center gap-2">
                <span>⚡</span>
                <span>{t('Dedicated SLA & 99.9% uptime')}</span>
              </div>
              <div className="flex items-center gap-2">
                <span>👑</span>
                <span>{t('Badge profil Sovereign Crown')}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-tier-royal-text font-bold">⚡</span>
                <span className="font-semibold text-tier-royal-text">{t('Kredit AI Atlas Unlimited & Model Pro')}</span>
              </div>
              <div className="flex items-center gap-2">
                <span>🎙️</span>
                <span>{t('Copilot: Custom Voice Cloning (2 slot) & diskon 15% Dew')}</span>
              </div>
              <div className="flex items-center gap-2">
                <span>💧</span>
                <span className="font-semibold text-currency-dew-text">{t('+2.500 Bonus Dew (hingga 5.000 mnt Copilot)')}</span>
              </div>
            </div>

            <div className="p-2.5 rounded-xl bg-tier-royal/10 border border-tier-royal/25 flex items-center gap-2.5">
              <div className="size-7 rounded-lg bg-tier-royal/20 border border-tier-royal/30 flex items-center justify-center text-sm shrink-0">
                🏛️
              </div>
              <div>
                <span className="text-[11px] font-bold text-tier-royal-text block">{t('Sovereign Team Access')}</span>
                <span className="text-[9px] text-muted-foreground">{t('Full domain capture & SSO')}</span>
              </div>
            </div>
          </div>

          <div className="pt-5 flex flex-col gap-2">
            <Button
              onClick={() => handleSubscribe('royal_enterprise')}
              disabled={subscribing !== null}
              className="w-full bg-linear-to-r from-tier-royal via-warning to-tier-pollen hover:opacity-95 text-tier-royal-foreground font-black text-xs h-9 rounded-xl shadow-md transition-all cursor-pointer"
            >
              {subscribing === 'royal_enterprise'
                ? t('Mengaktifkan...')
                : activePlanId === 'royal_enterprise'
                ? t('Perpanjang Royal Enterprise 👑')
                : t('Get Royal Enterprise 👑')}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsSalesDialogOpen(true)}
              className="w-full text-xs font-semibold h-8 rounded-xl border-border text-tier-royal-text enabled:hover:text-tier-royal-text cursor-pointer"
            >
              {t('Contact Sales')}
            </Button>
          </div>
        </div>
      </div>

      {/* ── 3. DETAILED PERKS COMPARISON & HIGHLIGHTS ── */}
      <div className="space-y-4 pt-4">
        <h3 className="text-lg font-bold text-foreground">
          {t('Popular Nectar Perks')}
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[
            {
              icon: <Smile className="w-5 h-5 text-accent-indigo-text" />,
              title: t('Use Custom Emojis Anywhere'),
              desc: t(
                'Collect or create your own custom and animated emojis, and use them across any channel or DM.',
              ),
            },
            {
              icon: <Flame className="w-5 h-5 text-accent-pink-text" />,
              title: t('Unmatched Video Streaming'),
              desc: t(
                'Share your screen in crisp 4K 60fps for work presentations or gaming sessions with friends.',
              ),
            },
            {
              icon: <Tv className="w-5 h-5 text-accent-cyan-text" />,
              title: t('Bigger 1GB+ Uploads'),
              desc: t(
                'Upload large design archives, raw videos, and hi-res project files without external host links.',
              ),
            },
            {
              icon: <User className="w-5 h-5 text-success-text" />,
              title: t('Custom Colony Profiles'),
              desc: t(
                'Be who you want in every colony. Change your avatar, banner, bio, and theme per colony.',
              ),
            },
            {
              icon: <MonitorPlay className="w-5 h-5 text-warning-text" />,
              title: t('2 Free Colony Boosts'),
              desc: t(
                'Give your favorite communities level badges, extra emoji slots, and top-tier audio quality.',
              ),
            },
            {
              icon: <Video className="w-5 h-5 text-accent-purple-text" />,
              title: t('Special Badges & Themes'),
              desc: t(
                'Stand out in member lists with an evolving subscriber badge and exclusive app color themes.',
              ),
            },
          ].map((perk, idx) => (
            <div
              key={idx}
              className="rounded-2xl border border-border bg-card p-4 space-y-2 shadow-xs hover:border-border/80 transition-colors"
            >
              <div className="size-9 rounded-xl bg-muted/80 flex items-center justify-center">
                {perk.icon}
              </div>
              <div className="text-xs font-bold text-foreground">
                {perk.title}
              </div>
              <p className="text-[11px] text-muted-foreground leading-relaxed">
                {perk.desc}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* ── 4. FOOTER CALLOUT ── */}
      <div className="rounded-2xl border border-border/80 bg-muted/20 p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="text-center sm:text-left">
          <div className="text-xs font-bold text-foreground">
            {t('Looking to gift a friend?')}
          </div>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            {t(
              'Spread the joy and surprise someone with a monthly or yearly Nectar pass.',
            )}
          </p>
        </div>
        <Button
          size="sm"
          variant="outline"
          onClick={() => setIsGiftDialogOpen(true)}
          className="border-border hover:bg-muted font-bold text-xs h-9 px-4 rounded-xl cursor-pointer flex items-center gap-1.5 text-foreground shrink-0"
        >
          <Gift className="w-3.5 h-3.5 text-accent-pink-text" />
          <span>{t('Gift Nectar')}</span>
        </Button>
      </div>

      <SendGiftDialog
        open={isGiftDialogOpen}
        onOpenChange={setIsGiftDialogOpen}
        onSendGift={(tier) => {
          setIsGiftDialogOpen(false);
          void handleGiftCheckout(tier);
        }}
      />

      <Dialog open={isSalesDialogOpen} onOpenChange={setIsSalesDialogOpen}>
        <DialogContent size="md">
          <DialogHeader className="text-left space-y-1">
            <DialogTitle className="text-base font-bold flex items-center gap-2 text-tier-royal-text">
              <Building2 className="w-5 h-5" />
              <span>{t('Royal Enterprise Custom Contract')}</span>
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              {t('Untuk PO/Invoice perusahaan, MSA/SLA khusus, atau volume deployment lebih dari 1 Colony.')}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 pt-1">
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-foreground">{t('Nama Perusahaan / Organisasi')}</label>
              <Input
                value={salesCompany}
                onChange={(e) => setSalesCompany(e.target.value)}
                placeholder={t('PT Contoh Teknologi Nusantara')}
                className="h-9 text-xs"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-foreground">{t('Email Kantor')}</label>
                <Input
                  type="email"
                  value={salesEmail}
                  onChange={(e) => setSalesEmail(e.target.value)}
                  placeholder={t('it@perusahaan.co.id')}
                  className="h-9 text-xs"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-foreground">{t('Estimasi Ukuran Tim')}</label>
                <Input
                  value={salesTeamSize}
                  onChange={(e) => setSalesTeamSize(e.target.value)}
                  placeholder={t('50-250 anggota')}
                  className="h-9 text-xs"
                />
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-foreground">{t('Kebutuhan Khusus (Opsional)')}</label>
              <Input
                value={salesNotes}
                onChange={(e) => setSalesNotes(e.target.value)}
                placeholder={t('SAML SSO, invoice PPN/Faktur Pajak, dedicated onboarding...')}
                className="h-9 text-xs"
              />
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  const summary = t(
                    'Anticeil Royal Enterprise Inquiry\nPerusahaan: {{company}}\nEmail: {{email}}\nUkuran Tim: {{teamSize}}\nCatatan: {{notes}}',
                    {
                      company: salesCompany || '-',
                      email: salesEmail || '-',
                      teamSize: salesTeamSize || '-',
                      notes: salesNotes || '-',
                    },
                  );
                  navigator.clipboard.writeText(summary);
                  toast.success(t('Ringkasan kebutuhan & alamat enterprise@anticeil.com disalin ke clipboard!'));
                }}
                className="h-8 text-xs gap-1.5 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>{t('Salin Ringkasan')}</span>
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={async () => {
                  if (!salesCompany.trim() || !salesEmail.includes('@')) {
                    toast.error(t('Isi nama perusahaan dan email kantor yang valid.'));
                    return;
                  }
                  try {
                    const res = await api.post<{ ticketId?: string; id?: string }>('/v1/billing/enterprise-inquiry', {
                      companyName: salesCompany.trim(),
                      email: salesEmail.trim(),
                      teamSize: salesTeamSize,
                      notes: salesNotes.trim(),
                    });
                    const ticketLabel = res?.ticketId || res?.id || '';
                    setIsSalesDialogOpen(false);
                    setSalesCompany('');
                    setSalesEmail('');
                    setSalesNotes('');
                    toast.success(
                      ticketLabel
                        ? t('Permintaan Royal Enterprise tercatat ({{code}}). Tim kami akan menghubungi Anda.', { code: ticketLabel })
                        : t('Permintaan Royal Enterprise berhasil dikirim ke tim sales.'),
                    );
                  } catch (err: any) {
                    toast.error(err?.message || t('Gagal mengirim permintaan enterprise.'));
                  }
                }}
                className="h-8 text-xs font-bold bg-tier-royal hover:bg-tier-royal/90 text-tier-royal-foreground cursor-pointer"
              >
                {t('Kirim ke Enterprise Sales')}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={isRewardDialogOpen} onOpenChange={setIsRewardDialogOpen}>
        <DialogContent size="md">
          <DialogHeader className="text-left space-y-1">
            <DialogTitle className="text-base font-bold flex items-center gap-2">
              <span>🔮</span>
              <span>{t('Free Reward Choice (Khusus Nectar & Royal)')}</span>
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              {t('Pilih 1 bonus ekstra gratis yang langsung masuk ke akun Anda pada periode langganan ini.')}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2.5 pt-1">
            {(currentSub?.rewardChoice?.choices || [
              { id: 'extra_dew_150', title: '+150 Bonus Dew Ekstra', description: 'Tambahan 150 Dew langsung untuk Toko Dew atau Atlas Copilot.', badge: 'Dew' },
              { id: 'extra_boost_1', title: '+1 Slot Colony Boost Gratis', description: 'Tambahkan 1 slot Boost ekstra untuk meningkatkan level Colony.', badge: 'Boost' },
              { id: 'gold_bee_frame', title: 'Bingkai Profil Gold Bee', description: 'Buka bingkai profil eksklusif Gold Bee permanen di inventaris Anda.', badge: 'Kosmetik' },
            ]).map((choice) => {
              const isClaimed = currentSub?.rewardChoice?.claimedChoiceId === choice.id;
              const alreadyClaimedOther = Boolean(
                currentSub?.rewardChoice?.claimedChoiceId && currentSub.rewardChoice.claimedChoiceId !== choice.id,
              );
              const eligible = Boolean(currentSub?.rewardChoice?.eligible);
              return (
                <div
                  key={choice.id}
                  className={cn(
                    'rounded-xl border p-3 flex items-center justify-between gap-3 transition-colors',
                    isClaimed ? 'border-success/50 bg-success/10' : 'border-border bg-muted/20',
                  )}
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-foreground">{t(choice.title)}</span>
                      <span className="text-[10px] px-1.5 py-0.2 rounded bg-primary/15 text-primary font-semibold">
                        {t(choice.badge)}
                      </span>
                    </div>
                    <p className="text-[11px] text-muted-foreground">{t(choice.description)}</p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    disabled={claimingChoiceId === choice.id || isClaimed || alreadyClaimedOther}
                    onClick={async () => {
                      if (!eligible) {
                        setIsRewardDialogOpen(false);
                        void handleSubscribe('nectar_boost');
                        return;
                      }
                      setClaimingChoiceId(choice.id);
                      try {
                        const res = await subscriptionsApi.claimRewardChoice(choice.id);
                        if (res?.subscription) {
                          setCurrentSub(res.subscription);
                        }
                        if (res?.newBalance) {
                          const curDew = res.newBalance.dew ?? res.newBalance.orbs ?? 0;
                          window.dispatchEvent(new CustomEvent('anticeil_dew_balance_changed', { detail: { dew: curDew, orbs: curDew } }));
                        }
                        confetti({ particleCount: 70, spread: 60, origin: { y: 0.6 } });
                        toast.success(t(res?.message || 'Hadiah pilihan berhasil diklaim!'));
                        setIsRewardDialogOpen(false);
                      } catch (err: any) {
                        toast.error(err?.message || t('Gagal mengklaim hadiah pilihan.'));
                      } finally {
                        setClaimingChoiceId(null);
                      }
                    }}
                    className="h-8 text-xs font-bold shrink-0 cursor-pointer"
                  >
                    {isClaimed
                      ? t('Diklaim ✓')
                      : claimingChoiceId === choice.id
                        ? t('Memproses...')
                        : !eligible
                          ? t('Upgrade Nectar')
                          : t('Klaim Gratis')}
                  </Button>
                </div>
              );
            })}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export const NitroSubtab = NectarSubtab;
