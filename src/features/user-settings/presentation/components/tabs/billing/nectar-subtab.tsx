import { useState, useEffect } from 'react';
import confetti from 'canvas-confetti';
import { useTranslation } from '@/core/i18n/index';
import { toast } from 'sonner';
import {
  subscriptionsApi,
  type UserSubscription,
} from '@/features/billing/data/datasources/subscriptions-api';
import { giftsApi } from '@/features/billing/data/datasources/gifts-api';
import {
  getEffectivePlanId,
  PAID_PLAN_CATALOG,
  type PaidPlanId,
} from '@/features/billing/lib/plan-entitlements';
import { shopApi } from '@/features/shop/data/datasources/shop-api';
import { SendGiftDialog } from '@/features/gifts/index';
import { NectarHeroBanner } from '@/features/user-settings/presentation/components/tabs/billing/nectar-hero-banner';
import { NectarPlanGrid } from '@/features/user-settings/presentation/components/tabs/billing/nectar-plan-grid';
import { NectarPerksSection } from '@/features/user-settings/presentation/components/tabs/billing/nectar-perks-section';
import { NectarSalesDialog } from '@/features/user-settings/presentation/components/tabs/billing/nectar-sales-dialog';
import { NectarRewardDialog } from '@/features/user-settings/presentation/components/tabs/billing/nectar-reward-dialog';

export interface NectarSubtabProps {
  theme?: any;
}

export type NitroSubtabProps = NectarSubtabProps;

export function NectarSubtab({ theme: _theme }: NectarSubtabProps) {
  const { t } = useTranslation();
  const [subscribing, setSubscribing] = useState<string | null>(null);
  const [billingCycle, setBillingCycle] = useState<'month' | 'year'>('month');
  const [currentSub, setCurrentSub] = useState<UserSubscription | null>(null);
  const [isGiftDialogOpen, setIsGiftDialogOpen] = useState(false);
  const [isSalesDialogOpen, setIsSalesDialogOpen] = useState(false);
  const [isRewardDialogOpen, setIsRewardDialogOpen] = useState(false);
  const [wishlistedPlanIds, setWishlistedPlanIds] = useState<Set<string>>(new Set());
  const [togglingPlanId, setTogglingPlanId] = useState<string | null>(null);

  const activePlanId = getEffectivePlanId(currentSub);
  const isNectarWishlisted = wishlistedPlanIds.has('nectar_boost');
  const isTogglingWishlist = togglingPlanId === 'nectar_boost';

  const PLAN_WISHLIST_META: Record<
    PaidPlanId,
    { name: string; description: string; priceIdr: number; priceDew: number }
  > = Object.fromEntries(
    PAID_PLAN_CATALOG.map((plan) => [
      plan.id,
      {
        name: t(plan.wishlistName),
        description: t(plan.summaryDescription),
        priceIdr: plan.monthlyPriceIdr,
        priceDew: plan.dewMonthlyPrice,
      },
    ]),
  ) as Record<PaidPlanId, { name: string; description: string; priceIdr: number; priceDew: number }>;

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
        (plan === 'royal_enterprise' ? 1000 : plan === 'nectar_boost' ? 200 : 50);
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
      <NectarHeroBanner
        isNectarWishlisted={isNectarWishlisted}
        isTogglingWishlist={isTogglingWishlist}
        subscribing={subscribing}
        onToggleWishlist={handleToggleNectarWishlist}
        onSubscribe={() => handleSubscribe('nectar_boost')}
        onOpenGift={() => setIsGiftDialogOpen(true)}
      />

      <NectarPlanGrid
        billingCycle={billingCycle}
        onChangeBillingCycle={setBillingCycle}
        activePlanId={activePlanId}
        currentSub={currentSub}
        subscribing={subscribing}
        wishlistedPlanIds={wishlistedPlanIds}
        togglingPlanId={togglingPlanId}
        onSubscribe={handleSubscribe}
        onTogglePlanWishlist={handleTogglePlanWishlist}
        onOpenGift={() => setIsGiftDialogOpen(true)}
        onOpenSales={() => setIsSalesDialogOpen(true)}
        onOpenReward={() => setIsRewardDialogOpen(true)}
        onGiftCheckout={handleGiftCheckout}
      />

      <NectarPerksSection onOpenGift={() => setIsGiftDialogOpen(true)} />

      <SendGiftDialog
        open={isGiftDialogOpen}
        onOpenChange={setIsGiftDialogOpen}
        onSendGift={(tier) => {
          setIsGiftDialogOpen(false);
          void handleGiftCheckout(tier);
        }}
      />

      <NectarSalesDialog open={isSalesDialogOpen} onOpenChange={setIsSalesDialogOpen} />

      <NectarRewardDialog
        open={isRewardDialogOpen}
        onOpenChange={setIsRewardDialogOpen}
        currentSub={currentSub}
        onSubscribe={() => handleSubscribe('nectar_boost')}
        onSubscriptionUpdated={setCurrentSub}
      />
    </div>
  );
}

export const NitroSubtab = NectarSubtab;
