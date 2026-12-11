import type {
  CheckoutPayload,
  CreatePaymentMethodPayload,
  CreditApplyResult,
  GiftItem,
  GiftsResponse,
  MayarCheckoutResponse,
  MidtransTokenResponse,
  MidtransVerifyResponse,
  PaymentMethodItem,
  RewardChoiceClaimResult,
  SubscriptionCredit,
  TransactionItem,
  UserSubscription,
  VerifyTransactionResponse,
} from '../entities/index';

export type GiftTokenType =
  | 'nectar_basic'
  | 'nectar_boost'
  | 'boost_1m'
  | 'nectar_1y'
  | 'royal_enterprise'
  | 'royal'
  | 'pollen'
  | 'nectar';

export interface GiftTokenResult {
  snapToken: string;
  redirectUrl?: string;
  orderId: string;
  clientKey?: string;
}

export interface GiftPaymentVerifyResult {
  success: boolean;
  isGift?: boolean;
  code?: string;
  gift?: GiftItem;
  message: string;
}

export interface GiftRedeemResult {
  success: boolean;
  credited?: boolean;
  credit?: SubscriptionCredit;
  gift?: GiftItem;
  message: string;
}

export interface TransactionCancelResult {
  success: boolean;
  id: string;
  status: string;
  message?: string;
}

export interface GatewayCheckoutOptions<
  TVerify extends { success?: boolean; message?: string } = MidtransVerifyResponse,
> {
  mayarPayload: CheckoutPayload;
  createMidtransToken?: () => Promise<{
    snapToken: string;
    redirectUrl?: string;
    orderId: string;
    clientKey?: string;
  }>;
  verifyMidtransPayment?: (orderId: string) => Promise<TVerify>;
  onVerified: (verifyRes: TVerify | undefined, gateway: 'Mayar' | 'Midtrans') => Promise<void> | void;
  onDone?: () => void;
  mayarOpenMessage?: string;
  verifyLoadingMessage?: string;
  pendingMessage?: string;
  errorMessage?: string;
  redirectMessage?: string;
}

export interface BillingRepository {
  getPaymentMethods: () => Promise<PaymentMethodItem[]>;
  addPaymentMethod: (method: CreatePaymentMethodPayload) => Promise<PaymentMethodItem>;
  updatePaymentMethod: (
    id: string,
    updates: Partial<Pick<PaymentMethodItem, 'name' | 'details' | 'isDefault'>>,
  ) => Promise<PaymentMethodItem>;
  deletePaymentMethod: (id: string) => Promise<void>;
  getTransactions: (params?: {
    category?: 'all' | 'subscription' | 'boost' | 'gift';
    search?: string;
  }) => Promise<TransactionItem[]>;
  verifyTransaction: (id: string) => Promise<VerifyTransactionResponse>;
  cancelTransaction: (id: string) => Promise<TransactionCancelResult>;
  getGifts: () => Promise<GiftItem[]>;
  getGiftsData: () => Promise<GiftsResponse>;
  createGiftToken: (giftType: GiftTokenType) => Promise<GiftTokenResult>;
  verifyGiftPayment: (orderId: string) => Promise<GiftPaymentVerifyResult>;
  redeemCode: (code: string) => Promise<GiftRedeemResult>;
  createMayarCheckout: (payload: CheckoutPayload) => Promise<MayarCheckoutResponse>;
  verifyMayarPayment: (orderId: string, paymentId?: string) => Promise<MidtransVerifyResponse>;
  runMayarCheckout: (
    payload: CheckoutPayload,
    onPaid: (verify: MidtransVerifyResponse) => Promise<void> | void,
    onDone?: () => void,
  ) => Promise<boolean>;
  createMidtransToken: (
    planId: 'nectar_basic' | 'nectar_boost' | 'royal_enterprise',
    cycle?: 'month' | 'year',
  ) => Promise<MidtransTokenResponse>;
  createBoostToken: (count: number, colonyId?: string) => Promise<MidtransTokenResponse>;
  verifyMidtransPayment: (orderId: string) => Promise<MidtransVerifyResponse>;
  getSubscription: () => Promise<UserSubscription>;
  cancelSubscription: (immediate?: boolean) => Promise<UserSubscription>;
  resumeSubscription: () => Promise<UserSubscription>;
  claimRewardChoice: (choiceId: string) => Promise<RewardChoiceClaimResult>;
  getCredits: () => Promise<{ credits: SubscriptionCredit[]; availableCount: number }>;
  applyCredit: (creditId: string) => Promise<CreditApplyResult>;
  runGatewayCheckout: <
    TVerify extends { success?: boolean; message?: string } = MidtransVerifyResponse,
  >(
    opts: GatewayCheckoutOptions<TVerify>,
  ) => Promise<void>;
}
