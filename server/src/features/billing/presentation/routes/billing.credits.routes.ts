import type { FastifyInstance } from 'fastify';
import { dbQuery, requireAuthUserId } from '../../../../core/infrastructure/db';
import { SUBSCRIPTION_PLANS, creditSubscriptionDewBonus, getSubscriptionPlanMeta } from '../../data/repositories/order.service';
import { loadUserCredits, loadUserSubscription, persistUserSubscriptionState, saveUserCredit } from '../../data/repositories/billing.state.service';
import type { SubscriptionCreditRow } from '../../domain/entities/billing.types';

export function registerCreditRoutes(app: FastifyInstance, prefix: string): void {
  app.get(`${prefix}/credits`, async (req, reply) => {
    const userId = requireAuthUserId(req, reply);
    if (!userId) return;
    const credits = await loadUserCredits(userId);
    return {
      credits,
      availableCount: credits.filter((c) => c.status === 'available').length,
    };
  });

  app.post(`${prefix}/credits/:id/apply`, async (req, reply) => {
    const userId = requireAuthUserId(req, reply);
    if (!userId) return;
    const { id } = req.params as { id: string };

    let target: SubscriptionCreditRow | undefined;
    let consumedInDb = false;
    try {
      const claimed = await dbQuery<any>(
        `UPDATE anticeil_subscription_credits
         SET status = 'consumed', remaining_days = 0, redeemed_at = NOW(), updated_at = NOW()
         WHERE id = $1 AND user_id = $2 AND status = 'available' AND remaining_days > 0
         RETURNING *`,
        [id, userId]
      );
      consumedInDb = true;
      if (claimed[0]) {
        target = {
          id: claimed[0].id,
          planId: claimed[0].plan_id,
          planName: claimed[0].plan_name,
          durationDays: Number(claimed[0].duration_days) || 30,
          remainingDays: Number(claimed[0].duration_days) || 30,
          source: claimed[0].source || 'gift',
          sourceCode: claimed[0].source_code || null,
          status: 'consumed',
          redeemedAt: claimed[0].redeemed_at || new Date().toISOString(),
          createdAt: claimed[0].created_at || new Date().toISOString(),
        };
      }
    } catch {
      consumedInDb = false;
    }

    if (!target) {
      if (consumedInDb) {
        const credits = await loadUserCredits(userId);
        const existing = credits.find((c) => c.id === id);
        if (!existing) {
          return reply.status(404).send({ success: false, message: 'Kredit langganan tidak ditemukan.' });
        }
        return reply.status(400).send({ success: false, message: 'Kredit langganan ini sudah digunakan atau kedaluwarsa.' });
      }
      const credits = await loadUserCredits(userId);
      const found = credits.find((c) => c.id === id);
      if (!found) {
        return reply.status(404).send({ success: false, message: 'Kredit langganan tidak ditemukan.' });
      }
      if (found.status !== 'available' || found.remainingDays <= 0) {
        return reply.status(400).send({ success: false, message: 'Kredit langganan ini sudah digunakan atau kedaluwarsa.' });
      }
      target = found;
    }

    const current = await loadUserSubscription(userId);
    const planMeta = getSubscriptionPlanMeta(target.planId);
    const resolvedPlanId = planMeta.planId === 'free' ? 'nectar_boost' : planMeta.planId;
    const resolvedMeta = SUBSCRIPTION_PLANS[resolvedPlanId];
    const addMs = target.remainingDays * 24 * 60 * 60 * 1000;
    const now = Date.now();
    let newRenewDate = new Date(now + addMs);

    if (current.status === 'active' && current.planId !== 'free' && current.renewsAt) {
      const currentRenewMs = new Date(current.renewsAt).getTime();
      if (currentRenewMs > now) {
        if (current.planId === resolvedPlanId) {
          newRenewDate = new Date(currentRenewMs + addMs);
        } else {
          const leftoverDays = Math.floor((currentRenewMs - now) / (24 * 60 * 60 * 1000));
          if (leftoverDays >= 1) {
            await saveUserCredit(userId, {
              id: `cred_sw_${Date.now()}`,
              planId: current.planId,
              planName: current.planName,
              durationDays: leftoverDays,
              remainingDays: leftoverDays,
              source: 'plan_switch',
              sourceCode: null,
              status: 'available',
              createdAt: new Date().toISOString(),
            });
          }
        }
      }
    }

    const renewIso = newRenewDate.toISOString();
    const consumedCredit: SubscriptionCreditRow = {
      ...target,
      remainingDays: 0,
      status: 'consumed',
      redeemedAt: new Date().toISOString(),
    };
    await saveUserCredit(userId, consumedCredit);

    const nextBoostSlots = Math.max(current.boostSlots || 0, resolvedMeta.boostSlots);
    await persistUserSubscriptionState(userId, {
      planId: resolvedPlanId,
      planName: resolvedMeta.planName,
      status: 'active',
      boostSlots: nextBoostSlots,
      billingCycle: target.durationDays >= 360 ? 'year' : 'month',
      cancelAtPeriodEnd: false,
      canceledAt: null,
      renewsAt: renewIso,
    });

    const dewCredit = await creditSubscriptionDewBonus(userId, resolvedPlanId, `credit_${target.id}`);
    const updatedSub = await loadUserSubscription(userId);
    return reply.send({
      success: true,
      subscription: updatedSub,
      credit: consumedCredit,
      credits: updatedSub.credits,
      dewGranted: dewCredit.dewGranted,
      newBalance: dewCredit.newBalance,
      message: `Kredit ${resolvedMeta.planName} (${target.durationDays} hari) berhasil diaktifkan!`,
    });
  });
}
