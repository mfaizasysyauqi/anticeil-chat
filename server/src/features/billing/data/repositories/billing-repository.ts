import type { BillingRepository } from '../../domain/repositories/billing-repository';
import { ensureBillingTables } from './order.tables.service';
import { getEffectiveUserPlan } from './order.plans.service';
import {
  loadUserCredits,
  loadUserPaymentMethods,
  loadUserSubscription,
  loadUserTransactions,
  persistUserSubscriptionState,
  saveUserCredit,
} from './billing.state.service';
import { recordBillingTransaction, updateBillingTransactionStatus } from './order.transaction.service';
import { fulfillBillingOrder } from './order.fulfillment.service';
import {
  creditPaidDew,
  creditSeasonalDew,
  creditSubscriptionDewBonus,
  loadUserDewBalance,
  setPaidDewFromWalletSeconds,
  spendPaidDew,
  spendShopDew,
} from './order.dew.service';
import { creditShopItemPurchase, resolveShopItemById } from './order.shop.service';

export const billingRepository: BillingRepository = {
  ensureTables: ensureBillingTables,
  getEffectiveUserPlan,
  loadUserSubscription,
  persistUserSubscriptionState,
  loadUserCredits,
  saveUserCredit,
  loadUserPaymentMethods,
  loadUserTransactions,
  recordBillingTransaction,
  updateBillingTransactionStatus,
  fulfillBillingOrder,
  loadUserDewBalance,
  creditPaidDew,
  creditSeasonalDew,
  spendShopDew,
  spendPaidDew,
  setPaidDewFromWalletSeconds,
  creditSubscriptionDewBonus,
  resolveShopItemById,
  creditShopItemPurchase,
};
