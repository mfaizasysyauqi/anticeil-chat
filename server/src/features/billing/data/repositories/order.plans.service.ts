import { dbQuery, kvGet } from '../../../../core/infrastructure/db';

export interface SubscriptionPlanMeta {
  planId: 'free' | 'nectar_basic' | 'nectar_boost' | 'royal_enterprise';
  planName: string;
  monthlyPriceIdr: number;
  yearlyPriceIdr: number;
  boostSlots: number;
  dewBonus: number;
  perks: string[];
}

export const SUBSCRIPTION_PLANS: Record<SubscriptionPlanMeta['planId'], SubscriptionPlanMeta> = {
  free: {
    planId: 'free',
    planName: 'Anticeil Free Tier',
    monthlyPriceIdr: 0,
    yearlyPriceIdr: 0,
    boostSlots: 0,
    dewBonus: 0,
    perks: [
      'Akses chat standar, 20 Terjemahan Pesan/hari & retensi Media DM 90 hari',
      'Upload file hingga 25MB',
      'Streaming HD 720p 30fps',
      '20 Kredit AI Atlas / hari',
      'Atlas Copilot: 15 mnt/hari Warm-up & 2 suara Kokoro (Cewe/Cowo)',
    ],
  },
  nectar_basic: {
    planId: 'nectar_basic',
    planName: 'Pollen Tier',
    monthlyPriceIdr: 29000,
    yearlyPriceIdr: 290000,
    boostSlots: 0,
    dewBonus: 50,
    perks: [
      'Upload file hingga 50MB, Media DM aman & Translate unlimited + Auto-Translate DM/Group DM',
      'Custom Emojis di semua colony & Super Reactions tanpa batas',
      'Streaming HD 720p 60fps',
      '100 Kredit AI Atlas / hari & Badge Pollen',
      'Atlas Copilot: Warm-up Unlimited, 3 suara Kokoro & +50 Bonus Dew (hingga 100 mnt)',
    ],
  },
  nectar_boost: {
    planId: 'nectar_boost',
    planName: 'Nectar Tier',
    monthlyPriceIdr: 85000,
    yearlyPriceIdr: 850000,
    boostSlots: 2,
    dewBonus: 200,
    perks: [
      'Upload 1GB, Streaming 4K 60fps & Auto-Translate DM/Group DM',
      'Custom Emojis lintas colony, Super Reactions, Custom Banner & GIF',
      '2x Colony Boost gratis (buka Auto-Translate Colony), Media DM aman & Free Reward Choice',
      '500 Kredit AI Atlas / hari + akses Model AI Pro (120B)',
      'Atlas Copilot: Warm-up Unlimited, Full suara Kokoro, +200 Bonus Dew & diskon 15%',
    ],
  },
  royal_enterprise: {
    planId: 'royal_enterprise',
    planName: 'Royal Enterprise Tier',
    monthlyPriceIdr: 499000,
    yearlyPriceIdr: 4990000,
    boostSlots: 10,
    dewBonus: 1000,
    perks: [
      'Corporate SSO (SAML/OIDC) & JIT Domain + Audit Log 365 Hari',
      'Unlimited Upload, Streaming 4K 60fps, Auto-Translate DM & Dedicated SLA 99.9%',
      '10x Colony Boosts gratis (buka Auto-Translate semua Colony), Media DM aman & Badge Sovereign Crown',
      'Kredit AI Atlas Tanpa Batas + Model Pro (120B)',
      'Atlas Copilot: Custom Voice Cloning (2 slot), +1.000 Bonus Dew & diskon 15%',
    ],
  },
};

export function getSubscriptionPlanMeta(planId?: string): SubscriptionPlanMeta {
  const normalized = String(planId || '').toLowerCase();
  if (normalized === 'royal_enterprise' || normalized === 'royal') {
    return SUBSCRIPTION_PLANS.royal_enterprise;
  }
  if (normalized === 'nectar_boost' || normalized === 'nectar' || normalized === 'nectar_1y') {
    return SUBSCRIPTION_PLANS.nectar_boost;
  }
  if (normalized === 'nectar_basic' || normalized === 'pollen' || normalized === 'pollen_1m') {
    return SUBSCRIPTION_PLANS.nectar_basic;
  }
  return SUBSCRIPTION_PLANS.free;
}

export const PLAN_DEW_REWARDS: Record<string, number> = {
  nectar_basic: 50,
  nectar_boost: 200,
  nectar_1y: 1800,
  royal_enterprise: 1000,
};

export async function getEffectiveUserPlan(
  userId?: string | null
): Promise<SubscriptionPlanMeta['planId']> {
  if (!userId || userId === 'me' || userId === 'default-user') return 'free';
  let row: any = null;
  try {
    const rows = await dbQuery<any>(
      'SELECT plan_id, status, renews_at FROM anticeil_user_subscriptions WHERE user_id = $1 LIMIT 1',
      [userId]
    );
    row = rows[0] || null;
  } catch {
    row = await kvGet<any>(`user_subscription_${userId}`, null);
  }
  if (!row) return 'free';

  const status = String(row.status || '').toLowerCase();
  const renewsAt = row.renews_at ?? row.renewsAt;
  const renewMs = renewsAt ? new Date(renewsAt).getTime() : NaN;
  const stillEntitled =
    status === 'active' ||
    (status === 'canceled' && !Number.isNaN(renewMs) && renewMs > Date.now());
  if (!stillEntitled) return 'free';

  const meta = getSubscriptionPlanMeta(row.plan_id ?? row.planId);
  return meta.planId;
}

export function getMaxMessageCharsForPlan(planId?: string): number {
  const normalized = getSubscriptionPlanMeta(planId).planId;
  return normalized === 'nectar_boost' || normalized === 'royal_enterprise' ? 4000 : 2000;
}

export function getMaxUploadBytesForPlan(planId?: string, colonyBoostTier = 0): number {
  const normalized = getSubscriptionPlanMeta(planId).planId;
  const boostLimit =
    colonyBoostTier >= 3
      ? 100 * 1024 * 1024
      : colonyBoostTier >= 2
      ? 50 * 1024 * 1024
      : 0;
  if (normalized === 'royal_enterprise') return Number.MAX_SAFE_INTEGER;
  const personalLimit =
    normalized === 'nectar_boost'
      ? 1024 * 1024 * 1024
      : normalized === 'nectar_basic'
      ? 50 * 1024 * 1024
      : 25 * 1024 * 1024;
  return Math.max(personalLimit, boostLimit);
}

export const DAILY_AI_CREDITS_BY_PLAN: Record<SubscriptionPlanMeta['planId'], number> = {
  free: 20,
  nectar_basic: 100,
  nectar_boost: 500,
  royal_enterprise: 999999,
};

export function getDailyAiCreditsLimitForPlan(planId?: string): number {
  const normalized = getSubscriptionPlanMeta(planId).planId;
  return DAILY_AI_CREDITS_BY_PLAN[normalized] ?? 20;
}

const PRO_AI_MODEL_PATTERN = /(gpt-oss-120b|70b|405b|opus|sonnet|gpt-4o|\bo1\b|\bo3\b|\bo4\b|2\.5-pro|r1|large|pro\b)/i;

export function isProAiModel(modelId?: string | null): boolean {
  const m = String(modelId || '').trim();
  return Boolean(m) && PRO_AI_MODEL_PATTERN.test(m);
}

export function hasProAiModelAccess(planId?: string): boolean {
  const normalized = getSubscriptionPlanMeta(planId).planId;
  return normalized === 'nectar_boost' || normalized === 'royal_enterprise';
}

export interface NectarRewardChoiceOption {
  id: 'extra_dew_80' | 'extra_dew_150' | 'extra_boost_1' | 'gold_bee_frame';
  title: string;
  description: string;
  badge: string;
}

export const NECTAR_REWARD_CHOICES: NectarRewardChoiceOption[] = [
  {
    id: 'extra_dew_80',
    title: '+80 Bonus Dew Ekstra',
    description: 'Tambahan 80 Dew Permanen langsung untuk Toko Dew, Atlas Copilot, atau Atlas Agent.',
    badge: 'Dew',
  },
  {
    id: 'extra_boost_1',
    title: '+1 Slot Colony Boost Gratis',
    description: 'Tambahkan 1 slot Boost ekstra untuk meningkatkan level Colony.',
    badge: 'Boost',
  },
  {
    id: 'gold_bee_frame',
    title: 'Bingkai Profil Botanical Gold',
    description: 'Buka bingkai profil eksklusif Botanical Filigree permanen di inventaris Anda.',
    badge: 'Kosmetik',
  },
];
