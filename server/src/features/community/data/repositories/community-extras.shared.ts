import type { FastifyInstance } from 'fastify';
import { kvGet, kvSet } from '../../../../core/infrastructure/db';
import {
  getDailyAiCreditsLimitForPlan,
  getEffectiveUserPlan,
  hasProAiModelAccess,
  isProAiModel,
  loadUserDewBalance,
  spendPaidDew,
} from '../../../billing/data/repositories/order.service';

const giftBalanceLocks = new Map<string, Promise<unknown>>();

async function withGiftBalanceLock<T>(userId: string, fn: () => Promise<T>): Promise<T> {
  const prev = giftBalanceLocks.get(userId) || Promise.resolve();
  const next = prev.then(fn, fn);
  giftBalanceLocks.set(userId, next.catch(() => undefined));
  try {
    return await next;
  } finally {
    if (giftBalanceLocks.get(userId) === next) {
      giftBalanceLocks.delete(userId);
    }
  }
}

type HttpMethod = 'get' | 'post' | 'put' | 'patch' | 'delete';

function registerDual(
  app: FastifyInstance,
  method: HttpMethod,
  v1Path: string,
  handler: (req: any, reply: any) => Promise<any> | any
) {
  for (const fullUrl of [v1Path, `/api${v1Path}`]) {
    if (!app.hasRoute({ method: method.toUpperCase() as any, url: fullUrl })) {
      (app[method] as any)(fullUrl, handler);
    }
  }
}

type AiCreditConsumeResult =
  | { ok: true; payload: Record<string, any> }
  | { ok: false; status: number; payload: Record<string, any> };

async function consumeAiCredits(params: {
  userId: string;
  amount: number;
  modelId: string;
  usingOwnApiKey: boolean;
}): Promise<AiCreditConsumeResult> {
  const { userId, amount, modelId, usingOwnApiKey } = params;
  const todayKey = new Date().toISOString().slice(0, 10);
  const plan = await getEffectiveUserPlan(userId).catch(() => 'free' as const);
  const isUnlimited = plan === 'royal_enterprise';
  const proModelsUnlocked = hasProAiModelAccess(plan);

  if (modelId && isProAiModel(modelId) && !usingOwnApiKey && !proModelsUnlocked) {
    return {
      ok: false,
      status: 403,
      payload: {
        error: 'PRO_MODEL_REQUIRES_NECTAR',
        message: 'Akses Model AI Pro (120B / Reasoning / Pro) membutuhkan paket Nectar VIP atau Royal Enterprise.',
        plan,
        proModelsUnlocked: false,
      },
    };
  }

  return withGiftBalanceLock(userId, async () => {
    const maxDailyCredits = getDailyAiCreditsLimitForPlan(plan);
    const saved = await kvGet<{ dateKey?: string; used?: number }>(`ai_credits_${userId}`, { dateKey: todayKey, used: 0 });
    const prevUsed = saved?.dateKey === todayKey ? Number(saved.used || 0) : 0;

    if (!isUnlimited && prevUsed + amount > maxDailyCredits) {
      if (usingOwnApiKey) {
        const bal = await loadUserDewBalance(userId).catch(() => null);
        return {
          ok: true,
          payload: {
            success: true,
            plan,
            dateKey: todayKey,
            usedToday: prevUsed,
            maxDailyCredits,
            remainingCredits: 0,
            isUnlimited: false,
            proModelsUnlocked,
            paidWithDew: false,
            dewSpent: 0,
            dewBalance: bal?.paidDew ?? 0,
            seasonalDew: bal?.seasonalDew ?? 0,
            totalDew: bal?.dew ?? 0,
            seasonKey: bal?.seasonKey,
            seasonLabel: bal?.seasonLabel,
            seasonEndsAt: bal?.seasonEndsAt,
          },
        };
      }

      const dewRes = await spendPaidDew(userId, amount);
      if (!dewRes.ok) {
        return {
          ok: false,
          status: 402,
          payload: {
            error: 'AI_CREDITS_EXHAUSTED',
            message: dewRes.seasonalDewOnly
              ? 'Kredit AI harian habis. Dew Musiman dari Misi hanya untuk Toko Dew — isi Dew Permanen atau upgrade paket untuk melanjutkan.'
              : 'Kredit AI harian dan saldo Dew Permanen Anda tidak mencukupi. Isi saldo Dew atau upgrade paket untuk melanjutkan.',
            usedToday: prevUsed,
            maxDailyCredits,
            remainingCredits: 0,
            isUnlimited: false,
            proModelsUnlocked,
            dewBalance: dewRes.balance.paidDew,
            seasonalDew: dewRes.balance.seasonalDew,
            seasonalDewOnly: dewRes.seasonalDewOnly,
          },
        };
      }

      return {
        ok: true,
        payload: {
          success: true,
          plan,
          dateKey: todayKey,
          usedToday: prevUsed,
          maxDailyCredits,
          remainingCredits: 0,
          isUnlimited: false,
          proModelsUnlocked,
          paidWithDew: true,
          dewSpent: amount,
          dewBalance: dewRes.balance.paidDew,
          seasonalDew: dewRes.balance.seasonalDew,
          totalDew: dewRes.balance.dew,
          seasonKey: dewRes.balance.seasonKey,
          seasonLabel: dewRes.balance.seasonLabel,
          seasonEndsAt: dewRes.balance.seasonEndsAt,
        },
      };
    }

    const nextUsed = isUnlimited ? prevUsed : prevUsed + amount;
    if (!isUnlimited) {
      await kvSet(`ai_credits_${userId}`, { dateKey: todayKey, used: nextUsed });
    }
    const bal = await loadUserDewBalance(userId).catch(() => null);
    return {
      ok: true,
      payload: {
        success: true,
        plan,
        dateKey: todayKey,
        usedToday: nextUsed,
        maxDailyCredits,
        remainingCredits: isUnlimited ? 999999 : Math.max(0, maxDailyCredits - nextUsed),
        isUnlimited,
        proModelsUnlocked,
        paidWithDew: false,
        dewSpent: 0,
        dewBalance: bal?.paidDew ?? 0,
        seasonalDew: bal?.seasonalDew ?? 0,
        totalDew: bal?.dew ?? 0,
        seasonKey: bal?.seasonKey,
        seasonLabel: bal?.seasonLabel,
        seasonEndsAt: bal?.seasonEndsAt,
      },
    };
  });
}

export { consumeAiCredits, registerDual, withGiftBalanceLock };
export type { AiCreditConsumeResult, HttpMethod };
