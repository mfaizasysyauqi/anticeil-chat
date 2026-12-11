import { api } from '@/core/network/api';

export interface PaymentMethodItem {
  id: string;
  name: string;
  type: 'e-wallet' | 'card' | 'bank_transfer';
  provider?: string | null;
  details: string;
  last4?: string | null;
  isDefault: boolean;
  createdAt: string;
}

export interface CreatePaymentMethodPayload {
  type: 'e-wallet' | 'card' | 'bank_transfer';
  provider: string;
  accountNumber: string;
  name?: string;
  isDefault?: boolean;
}

export interface TransactionItem {
  id: string;
  planId?: string;
  description: string;
  amount: number;
  currency: string;
  status: 'settlement' | 'pending' | 'failed' | 'canceled';
  date: string;
  updatedAt?: string;
  paymentMethod: string;
  rawPaymentType?: string | null;
  gateway?: string;
  category?: 'subscription' | 'boost' | 'gift' | 'shop' | string;
  paymentUrl?: string | null;
  snapToken?: string | null;
  invoiceNumber?: string;
  customerName?: string;
  customerEmail?: string | null;
}

export interface VerifyTransactionResponse {
  success: boolean;
  status: string;
  plan?: string;
  code?: string;
  boostSlots?: number;
  dewGranted?: number;
  newBalance?: {
    dew: number;
    orbs?: number;
    currencyCode?: string;
  };
  message?: string;
}

export const billingApi = {
  getPaymentMethods: async (): Promise<PaymentMethodItem[]> => {
    const data = await api.request<PaymentMethodItem[]>('GET', '/v1/billing/payment-methods');
    return Array.isArray(data) ? data : [];
  },

  addPaymentMethod: async (method: CreatePaymentMethodPayload): Promise<PaymentMethodItem> => {
    return api.request<PaymentMethodItem>('POST', '/v1/billing/payment-methods', method);
  },

  updatePaymentMethod: async (
    id: string,
    updates: Partial<Pick<PaymentMethodItem, 'name' | 'details' | 'isDefault'>>,
  ): Promise<PaymentMethodItem> => {
    return api.request<PaymentMethodItem>('PATCH', `/v1/billing/payment-methods/${id}`, updates);
  },

  deletePaymentMethod: async (id: string): Promise<void> => {
    await api.request('DELETE', `/v1/billing/payment-methods/${id}`);
  },

  getTransactions: async (params?: {
    category?: 'all' | 'subscription' | 'boost' | 'gift';
    search?: string;
  }): Promise<TransactionItem[]> => {
    const data = await api.request<TransactionItem[]>('GET', '/v1/billing/transactions', undefined, {
      params,
    });
    return Array.isArray(data) ? data : [];
  },

  verifyTransaction: async (id: string): Promise<VerifyTransactionResponse> => {
    return api.request<VerifyTransactionResponse>('POST', `/v1/billing/transactions/${id}/verify`, {});
  },

  cancelTransaction: async (
    id: string,
  ): Promise<{ success: boolean; id: string; status: string; message?: string }> => {
    return api.request('POST', `/v1/billing/transactions/${id}/cancel`, {});
  },
};
