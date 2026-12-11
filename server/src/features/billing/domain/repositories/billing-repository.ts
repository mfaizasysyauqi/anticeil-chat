import type {
  BillingFulfillmentInput,
  BillingFulfillmentResult,
  BillingSubscriptionState,
  BillingTransactionInput,
  BillingTransactionStatusUpdate,
  BillingTransactionView,
  DewSpendResult,
  PaidDewSpendResult,
  PaymentMethodRow,
  ShopItemRecord,
  ShopPurchaseGrant,
  ShopPurchaseInput,
  SubscriptionCreditRow,
  SubscriptionDewCredit,
  SubscriptionPlanId,
  SubscriptionStateInput,
  UserDewBalance,
} from '../entities/billing.types';

export interface BillingRepository {
  ensureTables(): Promise<void>;
  getEffectiveUserPlan(userId: string): Promise<SubscriptionPlanId>;
  loadUserSubscription(userId: string): Promise<BillingSubscriptionState>;
  persistUserSubscriptionState(userId: string, sub: SubscriptionStateInput): Promise<void>;
  loadUserCredits(userId: string): Promise<SubscriptionCreditRow[]>;
  saveUserCredit(userId: string, credit: SubscriptionCreditRow): Promise<void>;
  loadUserPaymentMethods(userId: string): Promise<PaymentMethodRow[]>;
  loadUserTransactions(userId: string): Promise<BillingTransactionView[]>;
  recordBillingTransaction(tx: BillingTransactionInput): Promise<void>;
  updateBillingTransactionStatus(opts: BillingTransactionStatusUpdate): Promise<void>;
  fulfillBillingOrder(opts: BillingFulfillmentInput): Promise<BillingFulfillmentResult>;
  loadUserDewBalance(userId: string): Promise<UserDewBalance>;
  creditPaidDew(userId: string, amount: number): Promise<UserDewBalance>;
  creditSeasonalDew(userId: string, amount: number): Promise<UserDewBalance>;
  spendShopDew(userId: string, cost: number): Promise<DewSpendResult>;
  spendPaidDew(userId: string, cost: number): Promise<PaidDewSpendResult>;
  setPaidDewFromWalletSeconds(userId: string, dewBalanceSeconds: number): Promise<UserDewBalance>;
  creditSubscriptionDewBonus(userId: string, planId: string, orderId: string): Promise<SubscriptionDewCredit>;
  resolveShopItemById(itemId?: string | null): Promise<ShopItemRecord | null>;
  creditShopItemPurchase(opts: ShopPurchaseInput): Promise<ShopPurchaseGrant>;
}
