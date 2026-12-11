export type SubscriptionPlanId = 'free' | 'nectar_basic' | 'nectar_boost' | 'royal_enterprise';
export type ThemeAccessTier = 'free' | 'pollen' | 'nectar' | 'royal';

export function canUseThemeTier(
  tier: ThemeAccessTier,
  planId: SubscriptionPlanId = getEffectivePlanId(),
): boolean {
  if (tier === 'free') return true;
  if (planId === 'royal_enterprise') return true;
  if (planId === 'nectar_boost') return tier === 'pollen' || tier === 'nectar';
  if (planId === 'nectar_basic') return tier === 'pollen';
  return false;
}

export function hasNectarThemeAccess(planId: SubscriptionPlanId = getEffectivePlanId()): boolean {
  return planId === 'nectar_boost' || planId === 'royal_enterprise';
}

export function hasCrossColonyEmojiAccess(planId: SubscriptionPlanId = getEffectivePlanId()): boolean {
  return planId !== 'free';
}

export function hasSuperReactionAccess(planId: SubscriptionPlanId = getEffectivePlanId()): boolean {
  return planId !== 'free';
}

const PRO_AI_MODEL_PATTERN = /(gpt-oss-120b|70b|405b|opus|sonnet|gpt-4o|\bo1\b|\bo3\b|\bo4\b|2\.5-pro|r1|large|pro\b)/i;

export function isProAiModelId(modelId?: string | null): boolean {
  const m = String(modelId || '').trim();
  return Boolean(m) && PRO_AI_MODEL_PATTERN.test(m);
}

export function hasProAiModelAccess(planId: SubscriptionPlanId = getEffectivePlanId()): boolean {
  return planId === 'nectar_boost' || planId === 'royal_enterprise';
}

export const FREE_DAILY_MANUAL_TRANSLATE_LIMIT = 20;

export function hasUnlimitedManualTranslateAccess(
  planId: SubscriptionPlanId = getEffectivePlanId(),
): boolean {
  return planId !== 'free';
}

export function hasDmAutoTranslateAccess(
  planId: SubscriptionPlanId = getEffectivePlanId(),
): boolean {
  return planId !== 'free';
}

export function hasColonyAutoTranslateBoost(colonyBoostTier = 0): boolean {
  return Number(colonyBoostTier || 0) >= 1;
}

export type EffectiveStreamResolution = '720p' | '1080p' | '1440p' | '2160p' | 'source';

export function hasHighResStreamAccess(planId: SubscriptionPlanId = getEffectivePlanId()): boolean {
  return planId === 'nectar_boost' || planId === 'royal_enterprise';
}

export function hasHighFpsStreamAccess(planId: SubscriptionPlanId = getEffectivePlanId()): boolean {
  return planId !== 'free';
}

export function resolveEffectiveStreamQuality(
  requestedResolution: EffectiveStreamResolution | string = '1080p',
  requestedFps: number = 60,
  planId: SubscriptionPlanId = getEffectivePlanId(),
): {
  resolution: EffectiveStreamResolution;
  width: number;
  height: number;
  fps: 15 | 30 | 60;
  maxBitrate: number;
  wasClamped: boolean;
} {
  const canHighRes = hasHighResStreamAccess(planId);
  const canHighFps = hasHighFpsStreamAccess(planId);
  const normalizedRes = (['720p', '1080p', '1440p', '2160p', 'source'].includes(String(requestedResolution))
    ? requestedResolution
    : '1080p') as EffectiveStreamResolution;

  const resolution: EffectiveStreamResolution = !canHighRes && normalizedRes !== '720p' ? '720p' : normalizedRes;
  const rawFps: 15 | 30 | 60 = requestedFps <= 15 ? 15 : requestedFps >= 60 ? 60 : 30;
  const fps: 15 | 30 | 60 = !canHighFps && rawFps > 30 ? 30 : rawFps;

  const dimensions =
    resolution === '2160p' || resolution === 'source'
      ? { width: 3840, height: 2160, maxBitrate: 8_000_000 }
      : resolution === '1440p'
        ? { width: 2560, height: 1440, maxBitrate: 4_500_000 }
        : resolution === '1080p'
          ? { width: 1920, height: 1080, maxBitrate: 2_800_000 }
          : { width: 1280, height: 720, maxBitrate: 1_500_000 };

  return {
    resolution,
    ...dimensions,
    fps,
    wasClamped: resolution !== normalizedRes || fps !== rawFps,
  };
}

export interface CachedSubscriptionSnapshot {
  planId: SubscriptionPlanId | string;
  planName?: string;
  status?: 'active' | 'canceled' | 'past_due' | 'none' | string;
  renewsAt?: string | null;
  boostSlots?: number;
}

export const SUBSCRIPTION_STORAGE_KEY = 'anticeil_user_subscription';

export const FREE_TIER_LIMIT = 25 * 1024 * 1024;
export const POLLEN_TIER_LIMIT = 50 * 1024 * 1024;
export const BOOST_LV3_LIMIT = 100 * 1024 * 1024;
export const NECTAR_TIER_LIMIT = 1024 * 1024 * 1024; // 1 GB
export const ROYAL_TIER_LIMIT = Number.MAX_SAFE_INTEGER;

export function normalizePlanId(raw?: string | null): SubscriptionPlanId {
  const val = String(raw || '').toLowerCase().trim();
  if (val === 'royal_enterprise' || val === 'royal') return 'royal_enterprise';
  if (val === 'nectar_boost' || val === 'nectar' || val === 'nectar_1y') return 'nectar_boost';
  if (val === 'nectar_basic' || val === 'pollen' || val === 'pollen_1m') return 'nectar_basic';
  return 'free';
}

export function isSubscriptionEntitled(sub?: CachedSubscriptionSnapshot | null): boolean {
  if (!sub) return false;
  const plan = normalizePlanId(sub.planId);
  if (plan === 'free') return false;
  if (sub.status === 'active') return true;
  if (sub.status === 'canceled' && sub.renewsAt) {
    const endMs = new Date(sub.renewsAt).getTime();
    return !Number.isNaN(endMs) && endMs > Date.now();
  }
  return false;
}

export function getEffectivePlanId(sub?: CachedSubscriptionSnapshot | null): SubscriptionPlanId {
  if (sub) {
    return isSubscriptionEntitled(sub) ? normalizePlanId(sub.planId) : 'free';
  }
  if (typeof window === 'undefined') return 'free';
  try {
    const raw = localStorage.getItem(SUBSCRIPTION_STORAGE_KEY);
    if (!raw) return 'free';
    const parsed = JSON.parse(raw) as CachedSubscriptionSnapshot;
    return isSubscriptionEntitled(parsed) ? normalizePlanId(parsed.planId) : 'free';
  } catch {
    return 'free';
  }
}

export function syncSubscriptionCache(sub: CachedSubscriptionSnapshot | null | undefined): void {
  if (typeof window === 'undefined') return;
  try {
    if (!sub) {
      localStorage.removeItem(SUBSCRIPTION_STORAGE_KEY);
    } else {
      localStorage.setItem(
        SUBSCRIPTION_STORAGE_KEY,
        JSON.stringify({
          planId: sub.planId,
          planName: sub.planName,
          status: sub.status,
          renewsAt: sub.renewsAt || null,
          boostSlots: sub.boostSlots ?? 0,
        }),
      );
    }
    window.dispatchEvent(new CustomEvent('anticeil_subscription_changed', { detail: sub || null }));
    window.dispatchEvent(new CustomEvent('anticeil_ai_credits_updated'));
  } catch {}
}

export function getEffectiveUploadLimitBytes(plan?: string, colonyBoostTier = 0): number {
  const normalized = normalizePlanId(plan);
  if (normalized === 'royal_enterprise') return ROYAL_TIER_LIMIT;
  const personalLimit =
    normalized === 'nectar_boost'
      ? NECTAR_TIER_LIMIT
      : normalized === 'nectar_basic'
      ? POLLEN_TIER_LIMIT
      : FREE_TIER_LIMIT;
  const boostLimit =
    colonyBoostTier >= 3 ? BOOST_LV3_LIMIT : colonyBoostTier >= 2 ? POLLEN_TIER_LIMIT : 0;
  return Math.max(personalLimit, boostLimit);
}

export function getPlanDisplayBadge(planId?: string): {
  planId: SubscriptionPlanId;
  label: string;
  emoji: string;
} | null {
  const normalized = normalizePlanId(planId);
  if (normalized === 'royal_enterprise') {
    return { planId: normalized, label: 'Royal Enterprise 👑', emoji: '👑' };
  }
  if (normalized === 'nectar_boost') {
    return { planId: normalized, label: 'Nectar VIP 🍯', emoji: '🍯' };
  }
  if (normalized === 'nectar_basic') {
    return { planId: normalized, label: 'Pollen Tier 🌼', emoji: '🌼' };
  }
  return null;
}
export { formatPlanIdr, PAID_PLAN_CATALOG, getPaidPlanById } from './paid-plan-catalog';
export type { PaidPlanId, PlanGiftKey, PlanPerkSpec, PaidPlanDefinition } from './paid-plan-catalog';
