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
