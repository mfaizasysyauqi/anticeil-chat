import { toast } from 'sonner';
import { translate as t } from '@/core/i18n';
import { api } from '@/lib/api';
import { sanitizeHref } from '@/lib/utils';
import { syncSubscriptionCache } from '../lib/plan-entitlements';

export interface SubscriptionCredit {
  id: string;
  planId: 'nectar_basic' | 'nectar_boost' | 'royal_enterprise' | string;
  planName: string;
  durationDays: number;
  remainingDays: number;
  source: string;
  sourceCode?: string | null;
  status: 'available' | 'consumed' | 'expired';
  redeemedAt?: string | null;
  createdAt: string;
}

export interface NectarRewardChoiceOption {
  id: 'extra_dew_150' | 'extra_boost_1' | 'gold_bee_frame' | string;
  title: string;
  description: string;
  badge: string;
}

export interface RewardChoiceState {
  eligible: boolean;
  claimedChoiceId: string | null;
  claimedAt: string | null;
  periodKey: string;
  choices: NectarRewardChoiceOption[];
}

export interface UserSubscription {
  planId: 'free' | 'nectar_basic' | 'nectar_boost' | 'royal_enterprise';
  planName: string;
  status: 'active' | 'canceled' | 'past_due' | 'none';
  renewsAt?: string;
  billingCycle?: 'month' | 'year';
  cancelAtPeriodEnd?: boolean;
  canceledAt?: string | null;
  boostSlots: number;
  perks: string[];
  credits?: SubscriptionCredit[];
  rewardChoice?: RewardChoiceState;
}

export interface MidtransTokenResponse {
  snapToken: string;
  redirectUrl?: string;
  orderId: string;
  clientKey: string;
}

export interface MidtransVerifyResponse {
  success: boolean;
  status: string;
  plan?: string;
  code?: string;
  gift?: any;
  boostSlots?: number;
  dewGranted?: number;
  newBalance?: {
    dew: number;
    orbs?: number;
    currencyCode?: string;
  };
  message?: string;
}

export interface MayarCheckoutResponse {
  configured: boolean;
  paymentId?: string;
  paymentUrl: string;
  orderId: string;
  error?: string;
}

export const DEFAULT_MIDTRANS_CLIENT_KEY =
  (import.meta.env.VITE_MIDTRANS_CLIENT_KEY as string) ||
  ((import.meta.env as any).AP_MIDTRANS_CLIENT_KEY as string) ||
  'Mid-client-yRBpRaqmL0lFDRLN';

export const loadMidtransSnap = (clientKey?: string, isProduction?: boolean): Promise<void> => {
  return new Promise((resolve) => {
    if ((window as any).snap) {
      resolve();
      return;
    }
    const resolvedKey = clientKey || DEFAULT_MIDTRANS_CLIENT_KEY;
    const isProd =
      isProduction ??
      (import.meta.env.VITE_MIDTRANS_IS_PRODUCTION === 'true' ||
        (import.meta.env as any).AP_MIDTRANS_IS_PRODUCTION === 'true');
    const src = isProd
      ? 'https://app.midtrans.com/snap/snap.js'
      : 'https://app.sandbox.midtrans.com/snap/snap.js';
    const existing = document.querySelector(`script[src="${src}"]`);
    if (existing) {
      existing.addEventListener('load', () => resolve());
      return;
    }
    const script = document.createElement('script');
    script.src = src;
    script.setAttribute('data-client-key', resolvedKey);
    script.onload = () => resolve();
    script.onerror = () => resolve();
    document.head.appendChild(script);
  });
};

export const subscriptionsApi = {
  createMayarCheckout: async (payload: {
    plan?: 'nectar_basic' | 'nectar_boost' | 'royal_enterprise';
    cycle?: 'month' | 'year';
    isGift?: boolean;
    giftType?: string;
    isBoost?: boolean;
    count?: number;
    colonyId?: string;
    isShop?: boolean;
    itemId?: string;
    itemName?: string;
    price?: number;
    allowDew?: boolean;
  }): Promise<MayarCheckoutResponse> => {
    const res = await api.request<MayarCheckoutResponse>('POST', '/v1/billing/mayar-checkout', {
      cycle: 'month',
      redirectUrl: window.location.href,
      ...payload,
    });
    return {
      configured: Boolean(res?.configured),
      paymentId: res?.paymentId,
      paymentUrl: res?.paymentUrl || '',
      orderId: res?.orderId || '',
      error: res?.error,
    };
  },

  verifyMayarPayment: async (
    orderId: string,
    paymentId?: string,
  ): Promise<MidtransVerifyResponse> => {
    return api.request<MidtransVerifyResponse>('POST', '/v1/billing/mayar-verify', {
      orderId,
      paymentId,
    });
  },

  runMayarCheckout: async (
    payload: {
      plan?: 'nectar_basic' | 'nectar_boost' | 'royal_enterprise';
      cycle?: 'month' | 'year';
      isGift?: boolean;
      giftType?: string;
      isBoost?: boolean;
      count?: number;
      colonyId?: string;
      isShop?: boolean;
      itemId?: string;
      itemName?: string;
      price?: number;
      allowDew?: boolean;
    },
    onPaid: (verify: MidtransVerifyResponse) => Promise<void> | void,
    onDone?: () => void,
  ): Promise<boolean> => {
    const mayar = await subscriptionsApi.createMayarCheckout(payload);
    if (!mayar.configured) return false;
    const safePaymentUrl = sanitizeHref(mayar.paymentUrl);
    if (!safePaymentUrl) {
      throw new Error(mayar.error || 'Gagal membuat link pembayaran Mayar');
    }

    window.open(safePaymentUrl, '_blank', 'noopener,noreferrer');

    let settled = false;
    const cleanup = () => {
      window.removeEventListener('focus', onFocus);
      clearInterval(timer);
      onDone?.();
    };
    const checkMayar = async () => {
      if (settled) return;
      try {
        const verify = await subscriptionsApi.verifyMayarPayment(mayar.orderId, mayar.paymentId);
        if (verify?.success) {
          settled = true;
          cleanup();
          await onPaid(verify);
        }
      } catch {}
    };
    const onFocus = () => {
      void checkMayar();
    };
    window.addEventListener('focus', onFocus);
    const timer = window.setInterval(() => {
      void checkMayar();
    }, 5000);
    window.setTimeout(() => {
      if (!settled) cleanup();
    }, 5 * 60 * 1000);

    return true;
  },

  createMidtransToken: async (
    planId: 'nectar_basic' | 'nectar_boost' | 'royal_enterprise',
    cycle: 'month' | 'year' = 'month',
  ): Promise<MidtransTokenResponse> => {
    const res = await api.request<MidtransTokenResponse>('POST', '/v1/billing/midtrans-token', {
      plan: planId,
      cycle,
    });
    return {
      snapToken: res?.snapToken || '',
      redirectUrl: res?.redirectUrl,
      orderId: res?.orderId || '',
      clientKey: res?.clientKey || DEFAULT_MIDTRANS_CLIENT_KEY,
    };
  },

  createBoostToken: async (
    count: number,
    colonyId?: string,
  ): Promise<MidtransTokenResponse> => {
    const res = await api.request<MidtransTokenResponse>('POST', '/v1/billing/midtrans-token', {
      type: 'colony_boost',
      count,
      colonyId,
    });
    return {
      snapToken: res?.snapToken || '',
      redirectUrl: res?.redirectUrl,
      orderId: res?.orderId || '',
      clientKey: res?.clientKey || DEFAULT_MIDTRANS_CLIENT_KEY,
    };
  },

  verifyMidtransPayment: async (orderId: string): Promise<MidtransVerifyResponse> => {
    return api.request<MidtransVerifyResponse>('POST', '/v1/billing/midtrans-verify', {
      orderId,
    });
  },

  getSubscription: async (): Promise<UserSubscription> => {
    const sub = await api.request<UserSubscription>('GET', '/v1/billing/subscriptions');
    syncSubscriptionCache(sub);
    return sub;
  },

  cancelSubscription: async (immediate = false): Promise<UserSubscription> => {
    const sub = await api.request<UserSubscription>('POST', '/v1/billing/subscriptions/cancel', { immediate });
    syncSubscriptionCache(sub);
    return sub;
  },

  resumeSubscription: async (): Promise<UserSubscription> => {
    const sub = await api.request<UserSubscription>('POST', '/v1/billing/subscriptions/resume', {});
    syncSubscriptionCache(sub);
    return sub;
  },

  claimRewardChoice: async (choiceId: string): Promise<{
    success: boolean;
    claimedChoice?: NectarRewardChoiceOption;
    dewGranted?: number;
    newBalance?: { dew: number; orbs?: number; currencyCode?: string };
    subscription: UserSubscription;
    message: string;
  }> => {
    const res = await api.request<{
      success: boolean;
      claimedChoice?: NectarRewardChoiceOption;
      dewGranted?: number;
      newBalance?: { dew: number; orbs?: number; currencyCode?: string };
      subscription: UserSubscription;
      message: string;
    }>('POST', '/v1/billing/subscriptions/reward-choice', { choiceId });
    if (res?.subscription) {
      syncSubscriptionCache(res.subscription);
    }
    return res;
  },

  getCredits: async (): Promise<{ credits: SubscriptionCredit[]; availableCount: number }> => {
    return api.request<{ credits: SubscriptionCredit[]; availableCount: number }>('GET', '/v1/billing/credits');
  },

  applyCredit: async (
    creditId: string,
  ): Promise<{
    success: boolean;
    subscription: UserSubscription;
    credit: SubscriptionCredit;
    credits: SubscriptionCredit[];
    dewGranted?: number;
    newBalance?: { dew: number; orbs?: number; currencyCode?: string };
    message: string;
  }> => {
    const res = await api.request<{
      success: boolean;
      subscription: UserSubscription;
      credit: SubscriptionCredit;
      credits: SubscriptionCredit[];
      dewGranted?: number;
      newBalance?: { dew: number; orbs?: number; currencyCode?: string };
      message: string;
    }>('POST', `/v1/billing/credits/${creditId}/apply`, {});
    if (res?.subscription) {
      syncSubscriptionCache(res.subscription);
    }
    return res;
  },

  /**
   * Unified Mayar -> Midtrans Snap payment runner to keep all checkout flows 100% DRY.
   */
  runGatewayCheckout: async <TVerify extends { success?: boolean; message?: string } = MidtransVerifyResponse>(opts: {
    mayarPayload: {
      plan?: 'nectar_basic' | 'nectar_boost' | 'royal_enterprise';
      cycle?: 'month' | 'year';
      isGift?: boolean;
      giftType?: string;
      isBoost?: boolean;
      count?: number;
      colonyId?: string;
      isShop?: boolean;
      itemId?: string;
      itemName?: string;
      price?: number;
      allowDew?: boolean;
    };
    createMidtransToken: () => Promise<{
      snapToken: string;
      redirectUrl?: string;
      orderId: string;
      clientKey?: string;
    }>;
    verifyMidtransPayment: (orderId: string) => Promise<TVerify>;
    onVerified: (verifyRes: TVerify | undefined, gateway: 'Mayar' | 'Midtrans') => Promise<void> | void;
    onDone?: () => void;
    mayarOpenMessage?: string;
    verifyLoadingMessage?: string;
    pendingMessage?: string;
    errorMessage?: string;
    redirectMessage?: string;
  }): Promise<void> => {
    const handledByMayar = await subscriptionsApi.runMayarCheckout(
      opts.mayarPayload,
      async (verifyRes) => {
        await opts.onVerified(verifyRes as unknown as TVerify, 'Mayar');
      },
      opts.onDone,
    );
    if (handledByMayar) {
      toast.info(
        opts.mayarOpenMessage ||
          t('Halaman pembayaran Mayar dibuka. Selesaikan pembayaran untuk mengaktifkan pembelian.'),
      );
      return;
    }

    const tokenRes = await opts.createMidtransToken();
    if (!tokenRes?.snapToken) {
      const safeRedirect = sanitizeHref(tokenRes?.redirectUrl);
      if (safeRedirect) {
        window.open(safeRedirect, '_blank', 'noopener,noreferrer');
        toast.info(
          opts.redirectMessage ||
            t('Selesaikan pembayaran di tab baru, lalu cek status transaksi di tab Tagihan.'),
        );
        return;
      }
      throw new Error(t('Gagal mendapatkan token pembayaran dari gateway.'));
    }

    await loadMidtransSnap(tokenRes.clientKey || DEFAULT_MIDTRANS_CLIENT_KEY);

    if (typeof window !== 'undefined' && (window as any).snap) {
      (window as any).snap.pay(tokenRes.snapToken, {
        onSuccess: async () => {
          const toastId = `midtrans-verify-${tokenRes.orderId}`;
          toast.loading(opts.verifyLoadingMessage || t('Memverifikasi pembayaran...'), { id: toastId });
          try {
            const verifyRes = await opts.verifyMidtransPayment(tokenRes.orderId);
            if (!verifyRes?.success) {
              throw new Error(verifyRes?.message || t('Pembayaran belum terverifikasi.'));
            }
            toast.dismiss(toastId);
            await opts.onVerified(verifyRes, 'Midtrans');
          } catch (err: any) {
            toast.dismiss(toastId);
            toast.error(err?.message || t('Gagal memverifikasi pembayaran Midtrans'));
          }
        },
        onPending: () => {
          toast.info(
            opts.pendingMessage ||
              t('Pembayaran pending. Silakan selesaikan pembayaran di QRIS atau Virtual Account Anda.'),
          );
        },
        onError: () => {
          toast.error(opts.errorMessage || t('Pembayaran gagal atau dibatalkan.'));
        },
        onClose: () => {
          opts.onDone?.();
        },
      });
    } else if (sanitizeHref(tokenRes.redirectUrl)) {
      window.open(sanitizeHref(tokenRes.redirectUrl)!, '_blank', 'noopener,noreferrer');
      toast.info(
        opts.redirectMessage ||
          t('Selesaikan pembayaran di tab baru, lalu cek status transaksi di tab Tagihan.'),
      );
    } else {
      throw new Error(t('Gateway pembayaran tidak dapat dimuat di browser ini.'));
    }
  },
};
