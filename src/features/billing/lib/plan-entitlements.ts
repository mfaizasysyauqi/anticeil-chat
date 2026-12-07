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

export type PaidPlanId = 'nectar_basic' | 'nectar_boost' | 'royal_enterprise';
export type PlanGiftKey = 'pollen' | 'nectar' | 'royal';

export interface PlanPerkSpec {
  icon: string;
  text: string;
  emphasis?: 'pollen' | 'nectar' | 'royal' | 'dew';
}

export interface PaidPlanDefinition {
  id: PaidPlanId;
  giftKey: PlanGiftKey;
  cardTitle: string;
  landingTitle: string;
  displayName: string;
  giftTitle: string;
  wishlistName: string;
  giftInventoryName: string;
  giftInventoryBadge: string;
  emoji: string;
  giftEmoji: string;
  badgeLabel: string;
  tagline: string;
  topBadge?: string;
  inlineBadge?: string;
  tierSubtitle?: string;
  monthlyPriceIdr: number;
  yearlyPriceIdr: number;
  yearlyMonthlyEquivalentIdr: number;
  dewMonthlyPrice: number;
  aiCreditsTag: string;
  summaryShort: string;
  summaryDescription: string;
  perks: readonly PlanPerkSpec[];
}

export function formatPlanIdr(amount: number): string {
  return `Rp ${Math.max(0, Math.round(amount)).toLocaleString('id-ID')}`;
}

export const PAID_PLAN_CATALOG: readonly PaidPlanDefinition[] = [
  {
    id: 'nectar_basic',
    giftKey: 'pollen',
    cardTitle: 'POLLEN',
    landingTitle: 'Pollen',
    displayName: 'Pollen',
    giftTitle: 'POLLEN 🌼',
    wishlistName: 'Pollen (Basic)',
    giftInventoryName: 'Pollen Pass (1 Bulan)',
    giftInventoryBadge: 'Starter Gift',
    emoji: '🌼',
    giftEmoji: '🌼',
    badgeLabel: 'BASIC',
    tagline: 'Siap untuk rangkaian interview perdana & chat premium',
    inlineBadge: 'BASIC',
    monthlyPriceIdr: 29000,
    yearlyPriceIdr: 290000,
    yearlyMonthlyEquivalentIdr: 24167,
    dewMonthlyPrice: 290,
    aiCreditsTag: '100 Kredit / Hari',
    summaryShort: 'Upload 50MB, HD 720p, Auto-Translate DM, +150 Dew & Warm-up Unlimited',
    summaryDescription:
      'Upload file hingga 50MB & Streaming HD 720p 60fps, Translate unlimited & Auto-Translate DM/Group DM, Media DM aman (+90 hari), Emoji kustom & Super Reactions, Badge Pollen, 100 Kredit AI Atlas/hari, Warm-up Unlimited, 3 suara Kokoro & +150 Bonus Dew.',
    perks: [
      { icon: '↑', text: 'Upload file hingga 50MB & Streaming HD 720p 60fps', emphasis: 'pollen' },
      { icon: '🌐', text: 'Translate pesan unlimited & Auto-Translate DM / Group DM', emphasis: 'pollen' },
      { icon: '⏳', text: 'Media DM aman selama aktif (+90 hari setelah berakhir)' },
      { icon: '😊', text: 'Emoji kustom lintas Colony & Super Reactions tanpa batas' },
      { icon: '🛡️', text: 'Badge profil spesial Pollen' },
      { icon: '⚡', text: '100 Kredit AI Atlas / hari', emphasis: 'pollen' },
      { icon: '🎙️', text: 'Copilot: Warm-up Unlimited & 3 suara profesional Kokoro' },
      { icon: '💧', text: '+150 Bonus Dew / bln (hingga 300 mnt Live Dub / Interview)', emphasis: 'dew' },
    ],
  },
  {
    id: 'nectar_boost',
    giftKey: 'nectar',
    cardTitle: 'NECTAR',
    landingTitle: 'Nectar',
    displayName: 'Nectar VIP',
    giftTitle: 'NECTAR 🍯',
    wishlistName: 'Nectar (Paket VIP)',
    giftInventoryName: 'Nectar VIP Pass (1 Bulan)',
    giftInventoryBadge: 'Paling Populer',
    emoji: '🚀',
    giftEmoji: '🍯',
    badgeLabel: 'Paling Populer',
    tagline: 'Paling hemat untuk final round, kreator & komunitas',
    topBadge: 'POPULAR',
    monthlyPriceIdr: 85000,
    yearlyPriceIdr: 850000,
    yearlyMonthlyEquivalentIdr: 70833,
    dewMonthlyPrice: 850,
    aiCreditsTag: '500 Kredit / Hari',
    summaryShort: '500 Kredit AI + Model Pro, 4K 60fps, Auto-Translate DM, 2 Boost & +500 Dew',
    summaryDescription:
      'Upload 1GB & Streaming HD 4K 60fps, Translate unlimited + Auto-Translate DM + 2 Boost Colony, Media DM aman (+90 hari), Emoji kustom & Super Reactions, Banner/Avatar/GIF, 500 Kredit AI/hari + Model Pro (120B), Warm-up Unlimited, Full Kokoro + diskon 15% Dew & +500 Bonus Dew.',
    perks: [
      { icon: '↑', text: 'Upload file hingga 1GB & Streaming HD 4K 60fps', emphasis: 'nectar' },
      { icon: '🌐', text: 'Translate unlimited, Auto-Translate DM + 2 Boost Colony (Auto-Translate Colony)', emphasis: 'nectar' },
      { icon: '⏳', text: 'Media DM aman selama aktif (+90 hari setelah berakhir)' },
      { icon: '😊', text: 'Emoji kustom lintas Colony & Super Reactions tanpa batas' },
      { icon: '💎', text: '2 Free Colony Boosts & Free Reward Choice (3 pilihan bonus)' },
      { icon: '👤', text: 'Banner, avatar & animasi GIF profil kustom + Badge Nectar' },
      { icon: '⚡', text: '500 Kredit AI Atlas / hari & Akses Model Pro (120B)', emphasis: 'nectar' },
      { icon: '🎙️', text: 'Copilot: Warm-up Unlimited, Full suara Kokoro (US/UK/Exec) & diskon 15% Dew' },
      { icon: '💧', text: '+500 Bonus Dew / bln (hingga 1.000 mnt Live Dub / Interview)', emphasis: 'dew' },
    ],
  },
  {
    id: 'royal_enterprise',
    giftKey: 'royal',
    cardTitle: 'ROYAL',
    landingTitle: 'Royal Enterprise',
    displayName: 'Royal Enterprise',
    giftTitle: 'ROYAL 👑',
    wishlistName: 'Royal Enterprise',
    giftInventoryName: 'Royal Enterprise (1 Bulan)',
    giftInventoryBadge: 'Enterprise',
    emoji: '👑',
    giftEmoji: '👑',
    badgeLabel: 'Pro & Team',
    tagline: 'Untuk eksekutif, konsultan & tim Colony Enterprise',
    topBadge: 'ROYAL ENTERPRISE',
    tierSubtitle: 'Sovereign Colony Tier',
    monthlyPriceIdr: 499000,
    yearlyPriceIdr: 4990000,
    yearlyMonthlyEquivalentIdr: 415833,
    dewMonthlyPrice: 4990,
    aiCreditsTag: 'Unlimited',
    summaryShort: 'AI Unlimited, Auto-Translate DM + 10 Boost, Custom Voice Clone, SSO & +2.500 Dew',
    summaryDescription:
      'Corporate SSO (SAML/OIDC) & JIT Domain, Upload tanpa batas & Streaming HD 4K 60fps, Translate unlimited + Auto-Translate DM + 10 Colony Boosts, Media DM aman (+90 hari), Emoji kustom & Super Reactions, Audit Log 365 hari, SLA 99.9%, Kredit AI Unlimited + Model Pro (120B), Voice Cloning (2 slot) & +2.500 Bonus Dew.',
    perks: [
      { icon: '★', text: 'Corporate SSO (SAML/OIDC), JIT Domain & Sovereign Team Access', emphasis: 'royal' },
      { icon: '↑', text: 'Upload file tanpa batas & Streaming HD 4K 60fps', emphasis: 'royal' },
      { icon: '🌐', text: 'Translate unlimited, Auto-Translate DM + 10 Boost Colony', emphasis: 'royal' },
      { icon: '⏳', text: 'Media DM aman (+90 hari), Emoji kustom & Super Reactions' },
      { icon: '💎', text: '10 Free Colony Boosts & Custom Banner / Avatar / GIF' },
      { icon: '📋', text: 'Retensi Audit Log 365 hari, Dedicated SLA 99.9% & Badge Sovereign Crown' },
      { icon: '⚡', text: 'Kredit AI Atlas Unlimited & Akses Model Pro (120B)', emphasis: 'royal' },
      { icon: '🎙️', text: 'Copilot: Warm-up Unlimited, Custom Voice Cloning (2 slot) & diskon 15% Dew' },
      { icon: '💧', text: '+2.500 Bonus Dew / bln (hingga 5.000 mnt Live Dub / Interview)', emphasis: 'dew' },
    ],
  },
] as const;

export function getPaidPlanById(planOrGift?: string | null): PaidPlanDefinition {
  const raw = String(planOrGift || '').toLowerCase().trim();
  if (raw === 'royal' || raw === 'royal_enterprise') return PAID_PLAN_CATALOG[2];
  if (raw === 'nectar' || raw === 'nectar_boost' || raw === 'nitro' || raw === 'nectar_1y') {
    return PAID_PLAN_CATALOG[1];
  }
  return PAID_PLAN_CATALOG[0];
}
