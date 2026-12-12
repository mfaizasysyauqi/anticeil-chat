/**
 * AI Credits Management Service for Atlas Agent
 *
 * Implements unit-economic cost control and tier-based limits:
 * - Free: 20 credits / day (auto-resets at 00:00)
 * - Pollen (nectar_basic): 100 credits / day
 * - Nectar VIP (nectar_boost): 500 credits / day
 * - Royal Enterprise (royal_enterprise): Unlimited (Fair Use)
 */

import { api } from '@/core/network/api';
import { getEffectivePlanId } from '@/shared/contracts/billing/plan-entitlements';

export interface PlanCreditsConfig {
  dailyCredits: number;
  name: string;
  badge: string;
}

export const PLAN_CREDITS_CONFIG: Record<string, PlanCreditsConfig> = {
  free: {
    dailyCredits: 20,
    name: 'Free Tier',
    badge: 'Free',
  },
  nectar_basic: {
    dailyCredits: 100,
    name: 'Pollen',
    badge: 'Pollen',
  },
  nectar_boost: {
    dailyCredits: 500,
    name: 'Nectar VIP',
    badge: 'Nectar',
  },
  royal_enterprise: {
    dailyCredits: Infinity,
    name: 'Royal Enterprise',
    badge: 'Royal 👑',
  },
};

const STORAGE_KEY_AI_CREDITS = 'anticeil_ai_credits_usage';
const STORAGE_KEY_DEW_BALANCE = 'anticeil_dew_balance_cache';
const STORAGE_KEY_SEASONAL_DEW = 'anticeil_seasonal_dew_cache';

export function getCachedDewBalance(): number {
  if (typeof window === 'undefined') return 0;
  try {
    const raw = localStorage.getItem(STORAGE_KEY_DEW_BALANCE);
    const parsed = raw ? Number(raw) : 0;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

export function setCachedDewBalance(dew: number): void {
  if (typeof window === 'undefined') return;
  try {
    const safe = Math.max(0, Number.isFinite(dew) ? dew : 0);
    localStorage.setItem(STORAGE_KEY_DEW_BALANCE, String(safe));
    window.dispatchEvent(new CustomEvent('anticeil_ai_credits_updated'));
  } catch {}
}

export function getCachedSeasonalDew(): number {
  if (typeof window === 'undefined') return 0;
  try {
    const raw = localStorage.getItem(STORAGE_KEY_SEASONAL_DEW);
    const parsed = raw ? Number(raw) : 0;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

export function setCachedSeasonalDew(seasonalDew: number): void {
  if (typeof window === 'undefined') return;
  try {
    const safe = Math.max(0, Number.isFinite(seasonalDew) ? seasonalDew : 0);
    localStorage.setItem(STORAGE_KEY_SEASONAL_DEW, String(safe));
  } catch {}
}

function getTodayKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

export interface AiCreditsStatus {
  planId: string;
  planName: string;
  dailyLimit: number;
  usedToday: number;
  remainingToday: number;
  dewBalance: number;
  seasonalDewBalance: number;
  usingDewFallback: boolean;
  isUnlimited: boolean;
  canSend: boolean;
  percentageUsed: number;
}

export function getAiCreditsStatus(): AiCreditsStatus {
  if (typeof window === 'undefined') {
    return {
      planId: 'free',
      planName: 'Free Tier',
      dailyLimit: 20,
      usedToday: 0,
      remainingToday: 20,
      dewBalance: 0,
      seasonalDewBalance: 0,
      usingDewFallback: false,
      isUnlimited: false,
      canSend: true,
      percentageUsed: 0,
    };
  }

  // 1. Resolve user plan (respects active & grace-period subscriptions)
  const planId = getEffectivePlanId();

  const config = PLAN_CREDITS_CONFIG[planId] || PLAN_CREDITS_CONFIG.free;
  const isUnlimited = !isFinite(config.dailyCredits);

  // 2. Resolve today's usage
  const today = getTodayKey();
  let usedToday = 0;
  try {
    const rawUsage = localStorage.getItem(STORAGE_KEY_AI_CREDITS);
    if (rawUsage) {
      const parsedUsage = JSON.parse(rawUsage);
      if (parsedUsage.date === today && typeof parsedUsage.used === 'number') {
        usedToday = parsedUsage.used;
      }
    }
  } catch {}

  const dailyLimit = config.dailyCredits;
  const remainingToday = isUnlimited ? Infinity : Math.max(0, dailyLimit - usedToday);
  const dewBalance = getCachedDewBalance();
  const seasonalDewBalance = getCachedSeasonalDew();
  const usingDewFallback = !isUnlimited && remainingToday === 0 && dewBalance >= 1;
  const canSend = isUnlimited || remainingToday > 0 || dewBalance >= 1;
  const percentageUsed = isUnlimited ? 0 : Math.min(100, Math.round((usedToday / dailyLimit) * 100));

  return {
    planId,
    planName: config.name,
    dailyLimit,
    usedToday,
    remainingToday,
    dewBalance,
    seasonalDewBalance,
    usingDewFallback,
    isUnlimited,
    canSend,
    percentageUsed,
  };
}

export async function syncAiCreditsFromServer(): Promise<AiCreditsStatus> {
  try {
    const res = await api.get<{
      dateKey?: string;
      usedToday?: number;
      dewBalance?: number;
      seasonalDew?: number;
    }>('/v1/users/me/ai-credits');
    if (res && typeof res.usedToday === 'number' && typeof window !== 'undefined') {
      localStorage.setItem(
        STORAGE_KEY_AI_CREDITS,
        JSON.stringify({ date: res.dateKey || getTodayKey(), used: res.usedToday }),
      );
      if (typeof res.seasonalDew === 'number') {
        setCachedSeasonalDew(res.seasonalDew);
      }
      if (typeof res.dewBalance === 'number') {
        setCachedDewBalance(res.dewBalance);
      } else {
        window.dispatchEvent(new CustomEvent('anticeil_ai_credits_updated'));
      }
    }
  } catch {}
  return getAiCreditsStatus();
}

export async function consumeAiCredit(
  amount: number = 1,
  opts?: { modelId?: string; usingOwnApiKey?: boolean },
): Promise<{ success: boolean; paidWithDew?: boolean; dewBalance?: number; status: AiCreditsStatus }> {
  const current = getAiCreditsStatus();
  const today = getTodayKey();

  try {
    const res = await api.request<{
      success?: boolean;
      dateKey?: string;
      usedToday?: number;
      paidWithDew?: boolean;
      dewBalance?: number;
      seasonalDew?: number;
      totalDew?: number;
      seasonKey?: string;
      seasonLabel?: string;
      seasonEndsAt?: string;
    }>('POST', '/v1/users/me/ai-credits/consume', {
      amount,
      ...(opts?.modelId ? { modelId: opts.modelId } : {}),
      ...(typeof opts?.usingOwnApiKey === 'boolean' ? { usingOwnApiKey: opts.usingOwnApiKey } : {}),
    });

    if (res && typeof res.usedToday === 'number' && typeof window !== 'undefined') {
      localStorage.setItem(
        STORAGE_KEY_AI_CREDITS,
        JSON.stringify({ date: res.dateKey || today, used: res.usedToday }),
      );
    }
    if (typeof res?.seasonalDew === 'number') {
      setCachedSeasonalDew(res.seasonalDew);
    }
    if (typeof res?.dewBalance === 'number') {
      setCachedDewBalance(res.dewBalance);
      if (res.paidWithDew && typeof window !== 'undefined') {
        const nextTotal =
          typeof res.totalDew === 'number'
            ? res.totalDew
            : res.dewBalance + (typeof res.seasonalDew === 'number' ? res.seasonalDew : current.seasonalDewBalance);
        window.dispatchEvent(
          new CustomEvent('anticeil_balance_changed', {
            detail: {
              dew: nextTotal,
              paidDew: res.dewBalance,
              seasonalDew: res.seasonalDew ?? current.seasonalDewBalance,
              seasonKey: res.seasonKey,
              seasonLabel: res.seasonLabel,
              seasonEndsAt: res.seasonEndsAt,
              orbs: Math.floor(nextTotal),
              currencyCode: 'IDR',
            },
          }),
        );
      }
    } else if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('anticeil_ai_credits_updated'));
    }

    return {
      success: res?.success !== false,
      paidWithDew: Boolean(res?.paidWithDew),
      dewBalance: res?.dewBalance,
      status: getAiCreditsStatus(),
    };
  } catch (err: any) {
    if (err?.status === 402 || err?.status === 403) {
      if (err?.status === 402) {
        setCachedDewBalance(0);
      }
      return { success: false, status: getAiCreditsStatus() };
    }

    // Offline fallback only when backend is unreachable
    if (!current.canSend && !opts?.usingOwnApiKey) {
      return { success: false, status: current };
    }
    if (!current.isUnlimited && !opts?.usingOwnApiKey && typeof window !== 'undefined') {
      if (current.remainingToday >= amount) {
        try {
          localStorage.setItem(
            STORAGE_KEY_AI_CREDITS,
            JSON.stringify({ date: today, used: current.usedToday + amount }),
          );
          window.dispatchEvent(new CustomEvent('anticeil_ai_credits_updated'));
        } catch {}
      } else if (current.dewBalance >= amount) {
        const nextDew = Math.max(0, Number((current.dewBalance - amount).toFixed(2)));
        const nextTotal = Math.round((nextDew + current.seasonalDewBalance) * 100) / 100;
        setCachedDewBalance(nextDew);
        window.dispatchEvent(
          new CustomEvent('anticeil_balance_changed', {
            detail: {
              dew: nextTotal,
              paidDew: nextDew,
              seasonalDew: current.seasonalDewBalance,
              orbs: Math.floor(nextTotal),
              currencyCode: 'IDR',
            },
          }),
        );
        return { success: true, paidWithDew: true, dewBalance: nextDew, status: getAiCreditsStatus() };
      }
    }
    return { success: true, paidWithDew: false, status: getAiCreditsStatus() };
  }
}

export function openUpgradeSubscription(_plan: 'nectar_basic' | 'nectar_boost' | 'royal_enterprise' = 'nectar_boost') {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('anticeil_open_user_settings', { detail: { section: 'nitro' } })
    );
  }
}
