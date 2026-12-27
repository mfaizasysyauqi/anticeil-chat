import { toast } from 'sonner';
import { translate as t } from '@/core/i18n/index';
import { api } from '@/core/network/api';
import { syncSubscriptionCache } from '@/shared/contracts/billing/plan-entitlements';


import type {
  SubscriptionCredit,
  NectarRewardChoiceOption,
  UserSubscription,
  MidtransTokenResponse,
  MidtransVerifyResponse,
} from '@/shared/api/billing/subscriptions-types';
import { DEFAULT_MIDTRANS_CLIENT_KEY, openMidtransSnap } from '@/shared/api/billing/midtrans';

export type {
  SubscriptionCredit,
  NectarRewardChoiceOption,
  RewardChoiceState,
  UserSubscription,
  MidtransTokenResponse,
  MidtransVerifyResponse,
} from '@/shared/api/billing/subscriptions-types';
export { DEFAULT_MIDTRANS_CLIENT_KEY, isMidtransProduction, loadMidtransSnap } from '@/shared/api/billing/midtrans';

export const subscriptionsApi = {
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
      isProduction: res?.isProduction,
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
      isProduction: res?.isProduction,
    };
  },

  claimDailyDew: async (): Promise<{
    ok: boolean;
    claimed: boolean;
    amount: number;
    waterDew: number;
    honeyDew: number;
    seasonEndsAt?: string;
    nextDailyClaimAt?: string;
  }> => {
    return api.request('POST', '/v1/billing/dew/daily-claim', {});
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

  debugSetPlan: async (
    planId: 'free' | 'nectar_basic' | 'nectar_boost' | 'royal_enterprise',
  ): Promise<UserSubscription> => {
    const sub = await api.request<UserSubscription>('POST', '/v1/billing/debug/set-plan', {
      planId,
    });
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
   * Unified Midtrans Snap payment runner for every checkout flow.
   */
  runGatewayCheckout: async <TVerify extends { success?: boolean; message?: string } = MidtransVerifyResponse>(opts: {
    checkoutPayload?: {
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
    createMidtransToken?: () => Promise<{
      snapToken: string;
      redirectUrl?: string;
      orderId: string;
      clientKey?: string;
      isProduction?: boolean;
    }>;
    verifyMidtransPayment?: (orderId: string) => Promise<TVerify>;
    onVerified: (verifyRes: TVerify | undefined) => Promise<void> | void;
    onDone?: () => void;
    openMessage?: string;
    verifyLoadingMessage?: string;
    pendingMessage?: string;
    errorMessage?: string;
    redirectMessage?: string;
  }): Promise<void> => {
    const token = opts.createMidtransToken
      ? await opts.createMidtransToken()
      : await subscriptionsApi.createMidtransToken(
          opts.checkoutPayload?.plan ?? 'nectar_basic',
          opts.checkoutPayload?.cycle ?? 'month',
        );

    await new Promise<void>((resolve, reject) => {
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        opts.onDone?.();
        resolve();
      };

      const verify = async () => {
        const loading = opts.verifyLoadingMessage
          ? toast.loading(opts.verifyLoadingMessage)
          : undefined;
        try {
          const verifyRes = opts.verifyMidtransPayment
            ? await opts.verifyMidtransPayment(token.orderId)
            : await subscriptionsApi.verifyMidtransPayment(token.orderId);
          await opts.onVerified(verifyRes as TVerify);
        } catch {
          toast.error(opts.errorMessage || t('Gagal memverifikasi pembayaran.'));
        } finally {
          if (loading !== undefined) toast.dismiss(loading);
          finish();
        }
      };

      void openMidtransSnap({
        snapToken: token.snapToken,
        redirectUrl: token.redirectUrl,
        clientKey: token.clientKey,
        isProduction: token.isProduction,
        callbacks: {
          onSuccess: () => {
            void verify();
          },
          onPending: () => {
            toast.info(
              opts.pendingMessage ||
                t('Pembayaran pending. Silakan selesaikan pembayaran di QRIS atau Virtual Account Anda.'),
            );
            finish();
          },
          onError: () => {
            toast.error(opts.errorMessage || t('Pembayaran gagal atau dibatalkan.'));
            finish();
          },
          onClose: () => {
            toast.info(
              opts.openMessage ||
                t('Jendela pembayaran ditutup. Cek status transaksi di tab Tagihan.'),
            );
            finish();
          },
        },
        onIframeClose: () => {
          void verify();
        },
      }).then((mode) => {
        if (mode === 'none') {
          opts.onDone?.();
          if (!settled) {
            settled = true;
            reject(new Error(t('Gagal membuka pembayaran Midtrans.')));
          }
        }
      });
    });
  },
};
