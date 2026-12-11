import { api } from '@/core/network/api';
import { translate as t } from '@/core/i18n/index';
import {
  loadMidtransSnap,
  DEFAULT_MIDTRANS_CLIENT_KEY,
  type SubscriptionCredit,
} from '@/features/billing/data/datasources/subscriptions-api';
import { emitBadgesUpdated } from '@/features/badges/index';
export { loadMidtransSnap, DEFAULT_MIDTRANS_CLIENT_KEY };

export interface GiftItem {
  id: string;
  code: string;
  type: 'nectar_basic' | 'nectar_boost' | 'nectar_1m' | 'nectar_1y' | 'boost_1m' | 'royal_enterprise' | string;
  title: string;
  senderUserId?: string;
  senderName?: string;
  recipientEmail?: string;
  recipientUserId?: string;
  redeemed: boolean;
  redeemedAt?: string;
  orderId?: string;
  createdAt: string;
}

export interface GiftsResponse {
  gifts: GiftItem[];
  giftingCount: number;
}

declare global {
  interface Window {
    snap?: {
      pay: (
        token: string,
        callbacks?: {
          onSuccess?: (result: any) => void;
          onPending?: (result: any) => void;
          onError?: (result: any) => void;
          onClose?: () => void;
        },
      ) => void;
    };
  }
}

export const giftsApi = {
  getGifts: async (): Promise<GiftItem[]> => {
    const res = await api.request<any>('GET', '/v1/billing/gifts');
    const list = Array.isArray(res) ? res : res?.gifts;
    return Array.isArray(list) ? list : [];
  },

  getGiftsData: async (): Promise<GiftsResponse> => {
    const res = await api.request<any>('GET', '/v1/billing/gifts');
    const gifts = Array.isArray(res) ? res : Array.isArray(res?.gifts) ? res.gifts : [];
    return {
      gifts,
      giftingCount: typeof res?.giftingCount === 'number' ? res.giftingCount : gifts.length,
    };
  },

  createGiftToken: async (
    giftType: 'nectar_basic' | 'nectar_boost' | 'boost_1m' | 'nectar_1y' | 'royal_enterprise' | 'royal' | 'pollen' | 'nectar',
  ): Promise<{ snapToken: string; redirectUrl?: string; orderId: string; clientKey?: string }> => {
    const res = await api.request<{ snapToken: string; redirectUrl?: string; orderId: string; clientKey?: string }>(
      'POST',
      '/v1/billing/midtrans-token',
      { isGift: true, giftType, plan: giftType },
    );
    return {
      snapToken: res?.snapToken || '',
      redirectUrl: res?.redirectUrl,
      orderId: res?.orderId || '',
      clientKey: res?.clientKey || DEFAULT_MIDTRANS_CLIENT_KEY,
    };
  },

  verifyGiftPayment: async (
    orderId: string,
  ): Promise<{ success: boolean; isGift?: boolean; code?: string; gift?: GiftItem; message: string }> => {
    const res = await api.request<{ success: boolean; isGift?: boolean; code?: string; gift?: GiftItem; message: string }>(
      'POST',
      '/v1/billing/midtrans-verify',
      { orderId },
    );
    if (res?.success) emitBadgesUpdated();
    return res;
  },

  redeemCode: async (
    code: string,
  ): Promise<{ success: boolean; credited?: boolean; credit?: SubscriptionCredit; gift?: GiftItem; message: string }> => {
    const cleanCode = code.trim().toUpperCase();
    if (!cleanCode) {
      return { success: false, message: t('Kode hadiah tidak boleh kosong') };
    }
    try {
      const res = await api.request<{
        success: boolean;
        credited?: boolean;
        credit?: SubscriptionCredit;
        gift?: GiftItem;
        message: string;
      }>('POST', '/v1/billing/gifts/redeem', { code: cleanCode });
      if (res?.success) emitBadgesUpdated();
      return res;
    } catch (e: any) {
      return {
        success: false,
        message: e?.message || t('Kode hadiah tidak valid atau gagal diverifikasi'),
      };
    }
  },
};
