import { api } from '@/lib/api';
import { billingApi } from './billing-api';

export interface UserSubscription {
  planId: 'free' | 'nectar_basic' | 'nectar_boost' | 'royal_enterprise';
  planName: string;
  status: 'active' | 'canceled' | 'past_due' | 'none';
  renewsAt?: string;
  boostSlots: number;
  perks: string[];
}

const SUBSCRIPTION_STORAGE_KEY = 'anticeil_user_subscription';

const DEFAULT_SUBSCRIPTION: UserSubscription = {
  planId: 'free',
  planName: 'Anticeil Free Tier',
  status: 'none',
  boostSlots: 0,
  perks: ['Akses chat standar', 'Upload file hingga 25MB', 'Voice chat 64kbps'],
};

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
  createMayarCheckout: async (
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
    }
  ): Promise<MayarCheckoutResponse> => {
    const res = await api.post<MayarCheckoutResponse>('/v1/billing/mayar-checkout', {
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
    paymentId?: string
  ): Promise<MidtransVerifyResponse> => {
    return api.post<MidtransVerifyResponse>('/v1/billing/mayar-verify', {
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
    onDone?: () => void
  ): Promise<boolean> => {
    const mayar = await subscriptionsApi.createMayarCheckout(payload);
    if (!mayar.configured) return false;
    if (!mayar.paymentUrl) {
      throw new Error(mayar.error || 'Gagal membuat link pembayaran Mayar');
    }

    window.open(mayar.paymentUrl, '_blank', 'noopener,noreferrer');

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
    const onFocus = () => { void checkMayar(); };
    window.addEventListener('focus', onFocus);
    const timer = window.setInterval(() => { void checkMayar(); }, 5000);
    window.setTimeout(() => {
      if (!settled) cleanup();
    }, 5 * 60 * 1000);

    return true;
  },

  createMidtransToken: async (
    planId: 'nectar_basic' | 'nectar_boost' | 'royal_enterprise'
  ): Promise<MidtransTokenResponse> => {
    const res = await api.post<MidtransTokenResponse>('/v1/billing/midtrans-token', {
      plan: planId,
      cycle: 'month',
    });
    return {
      snapToken: res?.snapToken || '',
      redirectUrl: res?.redirectUrl,
      orderId: res?.orderId || `AC-SUB-${Date.now()}`,
      clientKey: res?.clientKey || DEFAULT_MIDTRANS_CLIENT_KEY,
    };
  },

  createBoostToken: async (
    count: number,
    colonyId?: string
  ): Promise<MidtransTokenResponse> => {
    const res = await api.post<MidtransTokenResponse>('/v1/billing/midtrans-token', {
      type: 'colony_boost',
      count,
      colonyId,
    });
    return {
      snapToken: res?.snapToken || '',
      redirectUrl: res?.redirectUrl,
      orderId: res?.orderId || `AC-BST-${Date.now()}`,
      clientKey: res?.clientKey || DEFAULT_MIDTRANS_CLIENT_KEY,
    };
  },

  purchaseBoostSlots: async (
    count: number,
    colonyId?: string
  ): Promise<{ success: boolean; boostSlots: number }> => {
    const currentSub = await subscriptionsApi.getSubscription();
    const updatedSub: UserSubscription = {
      ...currentSub,
      boostSlots: (currentSub.boostSlots || 0) + count,
    };
    try {
      await api.post('/v1/billing/boosts', { count, colonyId });
    } catch {}

    localStorage.setItem(SUBSCRIPTION_STORAGE_KEY, JSON.stringify(updatedSub));

    const unitPrice = count >= 5 ? 30000 : count >= 3 ? 33000 : 35000;
    const totalAmount = unitPrice * count;

    await billingApi.createTransaction({
      description: `Pembelian ${count}x Colony Boost Slot`,
      amount: totalAmount,
      currency: 'IDR',
      status: 'settlement',
      paymentMethod: 'Midtrans QRIS / GoPay',
    }).catch(() => {});

    return { success: true, boostSlots: updatedSub.boostSlots };
  },

  verifyMidtransPayment: async (orderId: string): Promise<MidtransVerifyResponse> => {
    return api.post<MidtransVerifyResponse>('/v1/billing/midtrans-verify', {
      orderId,
    });
  },

  getSubscription: async (): Promise<UserSubscription> => {
    try {
      const data = await api.get<UserSubscription>('/v1/billing/subscriptions');
      if (data && data.planId) {
        localStorage.setItem(SUBSCRIPTION_STORAGE_KEY, JSON.stringify(data));
        return data;
      }
    } catch {}

    try {
      const stored = localStorage.getItem(SUBSCRIPTION_STORAGE_KEY);
      if (stored) return JSON.parse(stored);
    } catch {}

    return DEFAULT_SUBSCRIPTION;
  },

  subscribe: async (planId: 'nectar_basic' | 'nectar_boost' | 'royal_enterprise'): Promise<UserSubscription> => {
    const renewDate = new Date();
    renewDate.setMonth(renewDate.getMonth() + 1);

    const isRoyal = planId === 'royal_enterprise';
    const isNectar = planId === 'nectar_boost';

    const newSub: UserSubscription = {
      planId,
      planName: isRoyal ? 'Royal Enterprise Tier' : isNectar ? 'Nectar Tier' : 'Pollen Tier',
      status: 'active',
      renewsAt: renewDate.toISOString(),
      boostSlots: isRoyal ? 10 : isNectar ? 2 : 0,
      perks: isRoyal
        ? [
            'SSO SAML / Google Workspace & OIDC Login',
            'Corporate Domain Capture (JIT Auto-Provisioning)',
            'Unlimited Cloud Storage & File Upload',
            '10x Colony Boosts gratis tiap bulan',
            'Dedicated Enterprise SLA & Audit Log 365 Hari',
          ]
        : [
            'Custom Emojis di semua colony',
            'Upload file hingga 500MB',
            'Streaming HD 1080p 60fps',
            isNectar ? '2x Colony Boost gratis tiap bulan' : 'Akses lencana Pollen eksklusif',
          ],
    };

    try {
      await api.post('/v1/billing/subscriptions', newSub);
    } catch {}

    billingApi.createTransaction({
      description: isRoyal
        ? 'Langganan Royal Enterprise Tier (Bulanan)'
        : isNectar
        ? 'Langganan Nectar Tier (Bulanan)'
        : 'Langganan Pollen Tier (Bulanan)',
      amount: isRoyal ? 499000 : isNectar ? 85000 : 29000,
      currency: 'IDR',
      status: 'settlement',
      paymentMethod: 'Midtrans QRIS / GoPay',
    }).catch(() => {});

    localStorage.setItem(SUBSCRIPTION_STORAGE_KEY, JSON.stringify(newSub));
    return newSub;
  },

  cancelSubscription: async (): Promise<UserSubscription> => {
    try {
      await api.post('/v1/billing/subscriptions/cancel', {});
    } catch {}

    const canceledSub: UserSubscription = {
      ...DEFAULT_SUBSCRIPTION,
      status: 'none',
    };
    localStorage.setItem(SUBSCRIPTION_STORAGE_KEY, JSON.stringify(canceledSub));
    return canceledSub;
  },
};
