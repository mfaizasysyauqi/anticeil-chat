import type { FastifyInstance } from 'fastify';
import { kvSet, requireAuthUserId } from '../../../../core/infrastructure/db';
import { creditCopilotDewSeconds } from '../../../copilot/data/repositories/copilot-entitlement.service';
import { NECTAR_REWARD_CHOICES, SUBSCRIPTION_PLANS, creditShopItemPurchase, loadUserDewBalance, type UserDewBalance } from '../../data/repositories/order.service';
import { loadUserSubscription, persistUserSubscriptionState } from '../../data/repositories/billing.state.service';

export function registerSubscriptionRoutes(app: FastifyInstance, prefix: string): void {
  app.get(`${prefix}/subscriptions`, async (req, reply) => {
    const userId = requireAuthUserId(req, reply);
    if (!userId) return;
    return loadUserSubscription(userId);
  });

  app.post(`${prefix}/subscriptions`, async (req, reply) => {
    const userId = requireAuthUserId(req, reply);
    if (!userId) return;
    const body = ((req as any).body || {}) as Record<string, any>;
    const requestedPlan = String(body.planId || 'free');
    if (requestedPlan !== 'free') {
      return reply.status(400).send({
        success: false,
        error: 'PAYMENT_VERIFICATION_REQUIRED',
        message: 'Aktivasi langganan berbayar memerlukan verifikasi pembayaran Mayar/Midtrans atau klaim kredit.',
      });
    }
    await persistUserSubscriptionState(userId, {
      planId: 'free',
      planName: SUBSCRIPTION_PLANS.free.planName,
      status: 'none',
      boostSlots: 0,
      billingCycle: 'month',
      cancelAtPeriodEnd: false,
      canceledAt: new Date().toISOString(),
      renewsAt: null,
    });
    return loadUserSubscription(userId);
  });

  app.post(`${prefix}/subscriptions/cancel`, async (req, reply) => {
    const userId = requireAuthUserId(req, reply);
    if (!userId) return;
    const body = ((req as any).body || {}) as Record<string, any>;
    const current = await loadUserSubscription(userId);
    const immediate = Boolean(body.immediate);
    const nowIso = new Date().toISOString();
    const hasFuturePeriod = Boolean(current.renewsAt && new Date(current.renewsAt).getTime() > Date.now());

    if (!immediate && current.planId !== 'free' && hasFuturePeriod) {
      await persistUserSubscriptionState(userId, {
        planId: current.planId,
        planName: current.planName,
        status: 'canceled',
        boostSlots: current.boostSlots,
        billingCycle: current.billingCycle,
        cancelAtPeriodEnd: true,
        canceledAt: nowIso,
        renewsAt: current.renewsAt || null,
      });
    } else {
      await persistUserSubscriptionState(userId, {
        planId: 'free',
        planName: SUBSCRIPTION_PLANS.free.planName,
        status: 'none',
        boostSlots: 0,
        billingCycle: 'month',
        cancelAtPeriodEnd: false,
        canceledAt: nowIso,
        renewsAt: null,
      });
    }
    return loadUserSubscription(userId);
  });

  app.post(`${prefix}/subscriptions/resume`, async (req, reply) => {
    const userId = requireAuthUserId(req, reply);
    if (!userId) return;
    const current = await loadUserSubscription(userId);
    if (current.planId === 'free' || !current.renewsAt || new Date(current.renewsAt).getTime() <= Date.now()) {
      return reply.status(400).send({
        success: false,
        message: 'Tidak ada langganan dibatalkan yang masih aktif periodenya untuk dilanjutkan.',
      });
    }
    await persistUserSubscriptionState(userId, {
      planId: current.planId,
      planName: current.planName,
      status: 'active',
      boostSlots: current.boostSlots,
      billingCycle: current.billingCycle,
      cancelAtPeriodEnd: false,
      canceledAt: null,
      renewsAt: current.renewsAt,
    });
    return loadUserSubscription(userId);
  });

  app.post(`${prefix}/subscriptions/reward-choice`, async (req, reply) => {
    const userId = requireAuthUserId(req, reply);
    if (!userId) return;
    const body = ((req as any).body || {}) as { choiceId?: string };
    const choiceId = String(body.choiceId || '').trim();
    const choice = NECTAR_REWARD_CHOICES.find((c) => c.id === choiceId);
    if (!choice) {
      return reply.status(400).send({ success: false, message: 'Pilihan hadiah tidak valid.' });
    }

    const current = await loadUserSubscription(userId);
    const isActivePaid =
      current.status === 'active' ||
      (current.status === 'canceled' && Boolean(current.renewsAt && new Date(current.renewsAt).getTime() > Date.now()));
    if (!isActivePaid || (current.planId !== 'nectar_boost' && current.planId !== 'royal_enterprise')) {
      return reply.status(403).send({
        success: false,
        error: 'NECTAR_REQUIRED',
        message: 'Free Reward Choice hanya tersedia bagi pelanggan aktif Nectar atau Royal Enterprise.',
      });
    }

    const periodKey = current.rewardChoice?.periodKey || new Date().toISOString().slice(0, 7);
    if (current.rewardChoice?.claimedChoiceId) {
      return reply.status(409).send({
        success: false,
        error: 'REWARD_ALREADY_CLAIMED',
        message: 'Anda sudah mengklaim hadiah pilihan pada periode langganan ini.',
        claimedChoiceId: current.rewardChoice.claimedChoiceId,
      });
    }

    let dewGranted = 0;
    let newBalance: UserDewBalance | undefined;

    if (choice.id === 'extra_dew_80' || choice.id === 'extra_dew_150') {
      await creditCopilotDewSeconds(userId, 80);
      dewGranted = 80;
      newBalance = await loadUserDewBalance(userId);
    } else if (choice.id === 'extra_boost_1') {
      await persistUserSubscriptionState(userId, {
        planId: current.planId,
        planName: current.planName,
        status: current.status,
        boostSlots: (current.boostSlots || 0) + 1,
        billingCycle: current.billingCycle || 'month',
        cancelAtPeriodEnd: Boolean(current.cancelAtPeriodEnd),
        canceledAt: current.canceledAt || null,
        renewsAt: current.renewsAt || null,
      });
    } else if (choice.id === 'gold_bee_frame') {
      await creditShopItemPurchase({
        targetUserId: userId,
        itemId: 'gilded_botanical_frame',
        orderId: `reward_${userId}_${periodKey}`,
        gateway: 'nectar_reward_choice',
      });
    }

    await kvSet(`nectar_reward_choice_${userId}`, {
      choiceId: choice.id,
      periodKey,
      claimedAt: new Date().toISOString(),
    });

    const subscription = await loadUserSubscription(userId);
    return reply.send({
      success: true,
      claimedChoice: choice,
      dewGranted,
      newBalance,
      subscription,
      message: `Hadiah "${choice.title}" berhasil diklaim ke akun Anda!`,
    });
  });
}
