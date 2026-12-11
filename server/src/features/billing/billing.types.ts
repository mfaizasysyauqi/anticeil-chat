export interface SubscriptionCreditRow {
  id: string;
  planId: string;
  planName: string;
  durationDays: number;
  remainingDays: number;
  source: string;
  sourceCode?: string | null;
  status: 'available' | 'consumed' | 'expired';
  redeemedAt?: string | null;
  createdAt: string;
}

export interface PaymentMethodRow {
  id: string;
  name: string;
  type: 'e-wallet' | 'card' | 'bank_transfer';
  provider?: string | null;
  details: string;
  last4?: string | null;
  isDefault: boolean;
  createdAt: string;
}
