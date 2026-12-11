export type SubscriptionPlanId = 'free' | 'nectar_basic' | 'nectar_boost' | 'royal_enterprise';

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
  id: 'extra_dew_80' | 'extra_dew_150' | 'extra_boost_1' | 'gold_bee_frame' | string;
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

export interface CheckoutPayload {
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

export interface RewardChoiceClaimResult {
  success: boolean;
  claimedChoice?: NectarRewardChoiceOption;
  dewGranted?: number;
  newBalance?: { dew: number; orbs?: number; currencyCode?: string };
  subscription: UserSubscription;
  message: string;
}

export interface CreditApplyResult {
  success: boolean;
  subscription: UserSubscription;
  credit: SubscriptionCredit;
  credits: SubscriptionCredit[];
  dewGranted?: number;
  newBalance?: { dew: number; orbs?: number; currencyCode?: string };
  message: string;
}
