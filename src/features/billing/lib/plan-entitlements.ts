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
