import { api } from '@/core/network/api';
import type {
  CreatePaymentMethodPayload,
  PaymentMethodItem,
  TransactionItem,
  VerifyTransactionResponse,
} from '@/features/billing/domain/entities/index';

export type {
  CreatePaymentMethodPayload,
  PaymentMethodItem,
  TransactionItem,
  VerifyTransactionResponse,
} from '@/features/billing/domain/entities/index';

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
