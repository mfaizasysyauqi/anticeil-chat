import type { FastifyPluginAsync } from 'fastify';
import { ensureBillingTables } from '../../data/repositories/order.service';
import { registerSubscriptionRoutes } from './billing.subscription.routes';
import { registerCreditRoutes } from './billing.credits.routes';
import { registerPaymentMethodRoutes } from './billing.payment-methods.routes';
import { registerTransactionRoutes } from './billing.transactions.routes';
import { registerMayarRoutes } from './billing.mayar.routes';
import { registerMidtransRoutes } from './billing.midtrans.routes';
import { registerGiftRoutes } from './billing.gifts.routes';

export const billingRoutes: FastifyPluginAsync = async (app) => {
  await ensureBillingTables().catch(() => {});
  const prefixes = ['/v1/billing', '/api/v1/billing'];

  for (const prefix of prefixes) {
    registerSubscriptionRoutes(app, prefix);
    registerCreditRoutes(app, prefix);
    registerPaymentMethodRoutes(app, prefix);
    registerTransactionRoutes(app, prefix);
    registerMayarRoutes(app, prefix);
    registerMidtransRoutes(app, prefix);
    registerGiftRoutes(app, prefix);
  }
};
