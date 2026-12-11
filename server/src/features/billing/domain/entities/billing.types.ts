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

export type SubscriptionPlanId = 'free' | 'nectar_basic' | 'nectar_boost' | 'royal_enterprise';

export type BillingSubscriptionStatus = 'active' | 'canceled' | 'past_due' | 'none';

export interface DewSeasonInfo {
  seasonKey: string;
  seasonLabel: string;
  seasonEndsAt: string;
}

export interface UserDewBalance {
  dew: number;
  orbs: number;
  paidDew: number;
  seasonalDew: number;
  seasonKey: string;
  seasonLabel: string;
  seasonEndsAt: string;
  currencyCode: string;
}

export interface RewardChoiceOption {
  id: string;
  title: string;
  description: string;
  badge: string;
}

export interface BillingSubscriptionState {
  planId: string;
  planName: string;
  status: BillingSubscriptionStatus;
  renewsAt?: string;
  billingCycle: 'month' | 'year';
  cancelAtPeriodEnd: boolean;
  canceledAt: string | null;
  boostSlots: number;
  perks: string[];
  credits: SubscriptionCreditRow[];
  rewardChoice?: {
    eligible: boolean;
    claimedChoiceId: string | null;
    claimedAt: string | null;
    periodKey: string;
    choices: RewardChoiceOption[];
  };
}

export interface SubscriptionStateInput {
  planId: string;
  planName: string;
  status: string;
  boostSlots: number;
  billingCycle: 'month' | 'year';
  cancelAtPeriodEnd: boolean;
  canceledAt?: string | null;
  renewsAt?: string | null;
}

export interface BillingTransactionInput {
  id: string;
  userId: string;
  planId: string;
  description: string;
  amount: number;
  currency?: string;
  status?: string;
  paymentType?: string | null;
  gateway?: string | null;
  snapToken?: string | null;
  paymentUrl?: string | null;
}

export interface BillingTransactionStatusUpdate {
  orderId: string;
  targetUserId?: string;
  status: string;
  paymentType?: string;
  gateway?: string;
}

export interface BillingTransactionView {
  id: string;
  planId: string;
  description: string;
  amount: number;
  currency: string;
  status: 'settlement' | 'pending' | 'failed' | 'canceled';
  date: string;
  updatedAt: string;
  paymentMethod: string;
  rawPaymentType: string | null;
  gateway: string;
  category: string;
  paymentUrl: string | null;
  snapToken: string | null;
  invoiceNumber: string;
  customerName: string;
  customerEmail: string | null;
}

export interface ShopItemRecord {
  id: string;
  name?: string;
  category?: string;
  allowDew?: boolean;
  paidOnly?: boolean;
  priceIdr?: number;
  priceDew?: number;
}

export interface ShopPurchaseInput {
  targetUserId: string;
  itemId?: string | null;
  orderId: string;
  gateway?: string;
}

export interface ShopPurchaseGrant {
  item: ShopItemRecord | null;
  alreadyOwned?: boolean;
}

export interface DewSpendResult {
  ok: boolean;
  balance: UserDewBalance;
  seasonalUsed: number;
  paidUsed: number;
}

export interface PaidDewSpendResult {
  ok: boolean;
  balance: UserDewBalance;
  seasonalDewOnly: boolean;
}

export interface SubscriptionDewCredit {
  dewGranted: number;
  newBalance?: UserDewBalance;
}

export interface BillingFulfillmentInput {
  orderId: string;
  planId: string;
  targetUserId: string;
  itemDesc: string;
  paymentType?: string;
  gateway?: string;
  cycle?: 'month' | 'year';
  isGift?: boolean;
  isShop?: boolean;
  itemId?: string;
  isBoost?: boolean;
  count?: number;
}

export interface BillingFulfillmentResult {
  success: boolean;
  status: string;
  message: string;
  isGift?: boolean;
  code?: string;
  gift?: unknown;
  isShop?: boolean;
  itemId?: string;
  item?: ShopItemRecord;
  boostSlots?: number;
  plan?: string;
  planName?: string;
  renewsAt?: string;
  dewGranted?: number;
  newBalance?: UserDewBalance;
}
