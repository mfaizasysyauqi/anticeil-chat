import { billingApi } from '@/shared/api/billing/billing-api';
import { giftsApi } from '@/shared/api/billing/gifts-api';
import { subscriptionsApi } from '@/shared/api/billing/subscriptions-api';
import type { BillingRepository } from '@/shared/contracts/billing/billing-repository';

export const billingRepository: BillingRepository = {
  getPaymentMethods: () => billingApi.getPaymentMethods(),
  addPaymentMethod: (method) => billingApi.addPaymentMethod(method),
  updatePaymentMethod: (id, updates) => billingApi.updatePaymentMethod(id, updates),
  deletePaymentMethod: (id) => billingApi.deletePaymentMethod(id),
  getTransactions: (params) => billingApi.getTransactions(params),
  verifyTransaction: (id) => billingApi.verifyTransaction(id),
  cancelTransaction: (id) => billingApi.cancelTransaction(id),
  getGifts: () => giftsApi.getGifts(),
  getGiftsData: () => giftsApi.getGiftsData(),
  createGiftToken: (giftType) => giftsApi.createGiftToken(giftType),
  verifyGiftPayment: (orderId) => giftsApi.verifyGiftPayment(orderId),
  redeemCode: (code) => giftsApi.redeemCode(code),
  createMayarCheckout: (payload) => subscriptionsApi.createMayarCheckout(payload),
  verifyMayarPayment: (orderId, paymentId) => subscriptionsApi.verifyMayarPayment(orderId, paymentId),
  runMayarCheckout: (payload, onPaid, onDone) =>
    subscriptionsApi.runMayarCheckout(payload, onPaid, onDone),
  createMidtransToken: (planId, cycle) => subscriptionsApi.createMidtransToken(planId, cycle),
  createBoostToken: (count, colonyId) => subscriptionsApi.createBoostToken(count, colonyId),
  verifyMidtransPayment: (orderId) => subscriptionsApi.verifyMidtransPayment(orderId),
  getSubscription: () => subscriptionsApi.getSubscription(),
  cancelSubscription: (immediate) => subscriptionsApi.cancelSubscription(immediate),
  resumeSubscription: () => subscriptionsApi.resumeSubscription(),
  claimRewardChoice: (choiceId) => subscriptionsApi.claimRewardChoice(choiceId),
  getCredits: () => subscriptionsApi.getCredits(),
  applyCredit: (creditId) => subscriptionsApi.applyCredit(creditId),
  runGatewayCheckout: (opts) => subscriptionsApi.runGatewayCheckout(opts),
};


