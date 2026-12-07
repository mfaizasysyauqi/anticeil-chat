import type { FastifyRequest } from 'fastify';
import { dbQuery, getDbUserProfile, getReqUserId, kvGet, kvSet } from '../../infrastructure/db';
import { syncMediaPauseStates } from '../media/retention.service';
import { checkFamilySpendingCap, notifyGuardiansOfTeenPurchase } from '../family/family.service';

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

export function resolveBillingUserId(req: FastifyRequest): string {
  const resolved = getReqUserId(req);
  if (resolved && resolved !== 'default-user' && resolved !== 'me') return resolved;
  return '';
}

let billingTablesReady: Promise<void> | null = null;
let billingTablesRetryAfter = 0;

export async function ensureBillingTables(): Promise<void> {
  if (billingTablesReady) return billingTablesReady;
  if (Date.now() < billingTablesRetryAfter) return;
  billingTablesReady = (async () => {
    try {
      await dbQuery(`
        CREATE TABLE IF NOT EXISTS anticeil_user_subscriptions (
          user_id VARCHAR(128) PRIMARY KEY,
          plan_id VARCHAR(64) NOT NULL DEFAULT 'free',
          plan_name VARCHAR(128) NOT NULL DEFAULT 'Anticeil Free Tier',
          status VARCHAR(32) NOT NULL DEFAULT 'none',
          boost_slots INT DEFAULT 0,
          billing_cycle VARCHAR(16) DEFAULT 'month',
          cancel_at_period_end BOOLEAN DEFAULT FALSE,
          canceled_at TIMESTAMP WITH TIME ZONE,
          renews_at TIMESTAMP WITH TIME ZONE,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
          updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
        );
        ALTER TABLE anticeil_user_subscriptions ADD COLUMN IF NOT EXISTS billing_cycle VARCHAR(16) DEFAULT 'month';
        ALTER TABLE anticeil_user_subscriptions ADD COLUMN IF NOT EXISTS cancel_at_period_end BOOLEAN DEFAULT FALSE;
        ALTER TABLE anticeil_user_subscriptions ADD COLUMN IF NOT EXISTS canceled_at TIMESTAMP WITH TIME ZONE;

        CREATE TABLE IF NOT EXISTS anticeil_subscription_credits (
          id VARCHAR(128) PRIMARY KEY,
          user_id VARCHAR(128) NOT NULL,
          plan_id VARCHAR(64) NOT NULL,
          plan_name VARCHAR(128) NOT NULL,
          duration_days INT NOT NULL DEFAULT 30,
          remaining_days INT NOT NULL DEFAULT 30,
          source VARCHAR(64) NOT NULL DEFAULT 'gift',
          source_code VARCHAR(128),
          status VARCHAR(32) NOT NULL DEFAULT 'available',
          redeemed_at TIMESTAMP WITH TIME ZONE,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
          updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS anticeil_payment_methods (
          id VARCHAR(128) PRIMARY KEY,
          user_id VARCHAR(128) NOT NULL,
          name VARCHAR(128) NOT NULL,
          type VARCHAR(32) NOT NULL DEFAULT 'e-wallet',
          provider VARCHAR(64),
          details VARCHAR(255) NOT NULL,
          last4 VARCHAR(16),
          is_default BOOLEAN NOT NULL DEFAULT FALSE,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
          updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS anticeil_billing_transactions (
          id VARCHAR(128) PRIMARY KEY,
          user_id VARCHAR(128) NOT NULL,
          plan_id VARCHAR(64) NOT NULL,
          description VARCHAR(255) NOT NULL,
          amount INT NOT NULL,
          currency VARCHAR(10) DEFAULT 'IDR',
          status VARCHAR(32) NOT NULL DEFAULT 'pending',
          payment_type VARCHAR(64),
          gateway VARCHAR(32),
          snap_token TEXT,
          payment_url TEXT,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
          updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
        );
        ALTER TABLE anticeil_billing_transactions ADD COLUMN IF NOT EXISTS payment_url TEXT;
        ALTER TABLE anticeil_billing_transactions ADD COLUMN IF NOT EXISTS gateway VARCHAR(32);

        CREATE TABLE IF NOT EXISTS anticeil_gifts (
          id VARCHAR(128) PRIMARY KEY,
          sender_user_id VARCHAR(128) NOT NULL,
          code VARCHAR(64) UNIQUE NOT NULL,
          type VARCHAR(64) NOT NULL,
          title VARCHAR(128) NOT NULL,
          recipient_email VARCHAR(128),
          recipient_user_id VARCHAR(128),
          redeemed BOOLEAN DEFAULT FALSE,
          redeemed_at TIMESTAMP WITH TIME ZONE,
          order_id VARCHAR(128),
          created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
          updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
        );
      `);
    } catch {
      billingTablesReady = null;
      billingTablesRetryAfter = Date.now() + 30000;
    }
  })();
  return billingTablesReady;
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
    title: 'Bingkai Profil Gold Bee',
    description: 'Buka bingkai profil eksklusif Gold Bee permanen di inventaris Anda.',
    badge: 'Kosmetik',
  },
];

export interface BuiltinShopMeta {
  id: string;
  name: string;
  category: string;
  allowDew: boolean;
  priceIdr: number;
  priceDew: number;
}

export const BUILTIN_SHOP_CATALOG: Record<string, BuiltinShopMeta> = {
  // Exclusive IDR items (Nectar Exclusive)
  cyber_headset: { id: 'cyber_headset', name: 'Cyber Headset', category: 'avatar_decoration', allowDew: false, priceIdr: 45000, priceDew: 0 },
  cyber_hud: { id: 'cyber_hud', name: 'Cyberpunk HUD _23', category: 'avatar_decoration', allowDew: false, priceIdr: 45000, priceDew: 0 },
  toxic_skull: { id: 'toxic_skull', name: 'Toxic Skull', category: 'avatar_decoration', allowDew: false, priceIdr: 45000, priceDew: 0 },
  sakura: { id: 'sakura', name: 'Sakura Blossom', category: 'avatar_decoration', allowDew: false, priceIdr: 45000, priceDew: 0 },
  flame_aura: { id: 'flame_aura', name: 'Inferno Flames', category: 'avatar_decoration', allowDew: false, priceIdr: 45000, priceDew: 0 },
  angel_wings: { id: 'angel_wings', name: 'Celestial Wings', category: 'avatar_decoration', allowDew: false, priceIdr: 45000, priceDew: 0 },

  // Dew-exclusive Avatar Decorations
  ghost_smoke: { id: 'ghost_smoke', name: 'Ghostly Smoke', category: 'avatar_decoration', allowDew: true, priceIdr: 0, priceDew: 180 },
  electric_ring: { id: 'electric_ring', name: 'Plasma Electric Ring', category: 'avatar_decoration', allowDew: true, priceIdr: 0, priceDew: 180 },
  galaxy_vortex: { id: 'galaxy_vortex', name: 'Galaxy Vortex', category: 'avatar_decoration', allowDew: true, priceIdr: 0, priceDew: 180 },
  rage_veins: { id: 'rage_veins', name: 'Crimson Anger', category: 'avatar_decoration', allowDew: true, priceIdr: 0, priceDew: 180 },
  mystic_fire: { id: 'mystic_fire', name: 'Mystical Cyan Fire', category: 'avatar_decoration', allowDew: true, priceIdr: 0, priceDew: 180 },
  silver_blade: { id: 'silver_blade', name: 'Silver Blade Ring', category: 'avatar_decoration', allowDew: true, priceIdr: 0, priceDew: 180 },

  // Dew-exclusive Nameplates
  manga_eyes: { id: 'manga_eyes', name: 'Manga Gaze', category: 'nameplate', allowDew: true, priceIdr: 0, priceDew: 160 },
  cosmic_blue: { id: 'cosmic_blue', name: 'Cosmic Blue Nebula', category: 'nameplate', allowDew: true, priceIdr: 0, priceDew: 160 },
  purple_singularity: { id: 'purple_singularity', name: 'Void Singularity', category: 'nameplate', allowDew: true, priceIdr: 0, priceDew: 160 },
  shadow_hands: { id: 'shadow_hands', name: 'Phantom Shadows', category: 'nameplate', allowDew: true, priceIdr: 0, priceDew: 160 },
  cyber_grid: { id: 'cyber_grid', name: 'Cyber Matrix Grid', category: 'nameplate', allowDew: true, priceIdr: 0, priceDew: 160 },
  golden_hive: { id: 'golden_hive', name: 'Golden Honeycomb', category: 'nameplate', allowDew: true, priceIdr: 0, priceDew: 160 },
  crimson_neon: { id: 'crimson_neon', name: 'Crimson Voltage', category: 'nameplate', allowDew: true, priceIdr: 0, priceDew: 160 },

  // Dew-exclusive Profile Effects
  teal_sparkles: { id: 'teal_sparkles', name: 'Teal Sparkles', category: 'profile_effect', allowDew: true, priceIdr: 0, priceDew: 140 },
  fireflies: { id: 'fireflies', name: 'Fireflies', category: 'profile_effect', allowDew: true, priceIdr: 0, priceDew: 140 },
  aurora_glow: { id: 'aurora_glow', name: 'Aurora Glow', category: 'profile_effect', allowDew: true, priceIdr: 0, priceDew: 140 },

  // Dew-exclusive Profile Frames
  teal_ring: { id: 'teal_ring', name: 'Teal Ring', category: 'profile_frame', allowDew: true, priceIdr: 0, priceDew: 140 },
  gold_bee: { id: 'gold_bee', name: 'Gold Bee', category: 'profile_frame', allowDew: true, priceIdr: 0, priceDew: 140 },
  cyber_matrix: { id: 'cyber_matrix', name: 'Cyber Matrix', category: 'profile_frame', allowDew: true, priceIdr: 0, priceDew: 140 },
  sakura_blossom: { id: 'sakura_blossom', name: 'Sakura Blossom', category: 'profile_frame', allowDew: true, priceIdr: 0, priceDew: 140 },
  dark_void: { id: 'dark_void', name: 'Dark Void', category: 'profile_frame', allowDew: true, priceIdr: 0, priceDew: 140 },

  // Dew-exclusive Profile Badges
  dew_apprentice_badge: { id: 'dew_apprentice_badge', name: 'Dew Apprentice Badge', category: 'profile_badge', allowDew: true, priceIdr: 0, priceDew: 50 },
};

export function isDewOnlyShopItem(item: any): boolean {
  if (!item) return false;
  return item.allowDew !== false && Number(item.priceDew ?? item.priceOrbs ?? 0) > 0;
}

export async function resolveShopItemById(itemId?: string | null): Promise<any | null> {
  if (!itemId) return null;
  const cleanId = String(itemId).trim();
  const storedItems = await kvGet<any[]>('community_shop_items', []);
  const foundStored = (Array.isArray(storedItems) ? storedItems : []).find((i) => i?.id === cleanId);
  if (foundStored) return foundStored;
  return BUILTIN_SHOP_CATALOG[cleanId] || null;
}

export async function creditShopItemPurchase(opts: {
  targetUserId: string;
  itemId?: string | null;
  orderId: string;
  gateway?: string;
}): Promise<{ item: any | null; alreadyOwned?: boolean }> {
  const { targetUserId, itemId, orderId, gateway } = opts;
  if (!targetUserId || !itemId || targetUserId === 'me' || targetUserId === 'default-user' || targetUserId === 'anonymous') {
    return { item: null };
  }

  const targetItem = await resolveShopItemById(itemId);
  if (!targetItem) return { item: null };

  const idempKey = `shop_credited_${orderId}`;
  const existingCredit = await kvGet<{ item?: any } | null>(idempKey, null);
  const invKey = `community_shop_inventory_${targetUserId}`;
  const rawInv = await kvGet<any[]>(invKey, []);
  const inventory = Array.isArray(rawInv) ? rawInv : [];
  const existingOwned = inventory.find((i) => i?.id === targetItem.id);
  if (existingOwned) {
    return { item: existingOwned, alreadyOwned: true };
  }
  if (existingCredit?.item) {
    const updated = [...inventory, existingCredit.item];
    await kvSet(invKey, updated);
    return { item: existingCredit.item };
  }

  const purchasedRecord = {
    ...targetItem,
    purchasedAt: new Date().toISOString(),
    transactionId: orderId,
    paymentGateway: gateway || 'midtrans',
  };
  await kvSet(invKey, [...inventory, purchasedRecord]);
  await kvSet(idempKey, { item: purchasedRecord, creditedAt: purchasedRecord.purchasedAt });
  return { item: purchasedRecord };
}

export interface DewSeasonInfo {
  seasonKey: string;
  seasonLabel: string;
  seasonEndsAt: string;
}

export interface UserDewBalance {
  dew: number;
  orbs: number;
  paidDew: number;
  seasonalDew: number;
  seasonKey: string;
  seasonLabel: string;
  seasonEndsAt: string;
  currencyCode: string;
}

const dewBalanceLocks = new Map<string, Promise<unknown>>();

function withDewBalanceLock<T>(userId: string, fn: () => Promise<T>): Promise<T> {
  const prev = dewBalanceLocks.get(userId) || Promise.resolve();
  const next = prev.catch(() => undefined).then(fn);
  const cleanup = next.finally(() => {
    if (dewBalanceLocks.get(userId) === cleanup) dewBalanceLocks.delete(userId);
  });
  dewBalanceLocks.set(userId, cleanup);
  return next;
}

function roundDew(val: number): number {
  const safe = Number.isFinite(val) ? Math.max(0, val) : 0;
  return Math.round(safe * 100) / 100;
}

/**
 * Computes the active calendar quarter season in WIB (UTC+7): Q1..Q4.
 * Seasonal Dew earned from Quests resets at the end of each quarter.
 */
export function getCurrentDewSeason(nowMs = Date.now()): DewSeasonInfo {
  const wib = new Date(nowMs + 7 * 3600_000);
  const year = wib.getUTCFullYear();
  const quarter = Math.floor(wib.getUTCMonth() / 3) + 1;
  const nextQuarterStartUtcMs =
    quarter === 4
      ? Date.UTC(year + 1, 0, 1) - 7 * 3600_000
      : Date.UTC(year, quarter * 3, 1) - 7 * 3600_000;
  return {
    seasonKey: `${year}-Q${quarter}`,
    seasonLabel: `Q${quarter} ${year}`,
    seasonEndsAt: new Date(nextQuarterStartUtcMs - 1).toISOString(),
  };
}

function buildDewBalanceDto(
  paidDewRaw: number,
  seasonalDewRaw: number,
  season: DewSeasonInfo,
  currencyCode = 'IDR',
): UserDewBalance {
  const paidDew = roundDew(paidDewRaw);
  const seasonalDew = roundDew(seasonalDewRaw);
  const totalDew = roundDew(paidDew + seasonalDew);
  return {
    dew: totalDew,
    orbs: Math.floor(totalDew),
    paidDew,
    seasonalDew,
    seasonKey: season.seasonKey,
    seasonLabel: season.seasonLabel,
    seasonEndsAt: season.seasonEndsAt,
    currencyCode,
  };
}

async function syncPaidDewToCopilotWallet(userId: string, paidDew: number): Promise<void> {
  const nextSeconds = Math.max(0, Math.round(paidDew * 60));
  await dbQuery(
    `UPDATE user_copilot_wallets SET dew_balance_seconds = $2, updated_at = NOW() WHERE user_id = $1`,
    [userId, nextSeconds],
  ).catch(() => {});
  const kvWallet = await kvGet<Record<string, any> | null>(`copilot_wallet_${userId}`, null);
  if (kvWallet) {
    await kvSet(`copilot_wallet_${userId}`, {
      ...kvWallet,
      dewBalanceSeconds: nextSeconds,
      updatedAt: new Date().toISOString(),
    });
  }
}

async function persistDewBalanceUnlocked(
  userId: string,
  paidDew: number,
  seasonalDew: number,
  season: DewSeasonInfo,
  currencyCode = 'IDR',
  syncWallet = true,
): Promise<UserDewBalance> {
  const dto = buildDewBalanceDto(paidDew, seasonalDew, season, currencyCode);
  await kvSet(`community_shop_balance_${userId}`, dto);
  if (syncWallet) {
    await syncPaidDewToCopilotWallet(userId, dto.paidDew);
  }
  return dto;
}

async function readOrMigrateDewBalanceUnlocked(userId: string): Promise<UserDewBalance> {
  const season = getCurrentDewSeason();
  const balanceKey = `community_shop_balance_${userId}`;
  const raw = await kvGet<any>(balanceKey, null);
  const currencyCode = raw?.currencyCode || 'IDR';

  if (raw && (typeof raw.paidDew === 'number' || typeof raw.seasonalDew === 'number')) {
    const paidDew = roundDew(Number(raw.paidDew || 0));
    const storedSeason = typeof raw.seasonKey === 'string' ? raw.seasonKey : season.seasonKey;
    const seasonalDew = storedSeason === season.seasonKey ? roundDew(Number(raw.seasonalDew || 0)) : 0;
    if (
      storedSeason !== season.seasonKey ||
      typeof raw.paidDew !== 'number' ||
      typeof raw.seasonalDew !== 'number' ||
      raw.seasonLabel !== season.seasonLabel ||
      raw.seasonEndsAt !== season.seasonEndsAt
    ) {
      return persistDewBalanceUnlocked(userId, paidDew, seasonalDew, season, currencyCode, false);
    }
    return buildDewBalanceDto(paidDew, seasonalDew, season, currencyCode);
  }

  let legacyDew = roundDew(
    typeof raw?.dew === 'number' ? raw.dew : typeof raw?.orbs === 'number' ? raw.orbs : 0,
  );
  if (legacyDew === 1500) {
    const claimed = await kvGet<any[]>(`community_quests_claimed_${userId}`, []);
    if (!Array.isArray(claimed) || claimed.length === 0) {
      legacyDew = 0;
    }
  }
  if (raw !== null || legacyDew > 0) {
    return persistDewBalanceUnlocked(userId, legacyDew, 0, season, currencyCode, false);
  }
  return buildDewBalanceDto(0, 0, season, currencyCode);
}

export function loadUserDewBalance(userId: string): Promise<UserDewBalance> {
  return withDewBalanceLock(userId, () => readOrMigrateDewBalanceUnlocked(userId));
}

export function creditPaidDew(userId: string, amount: number): Promise<UserDewBalance> {
  const safeAdd = Math.max(0, Number(amount || 0));
  return withDewBalanceLock(userId, async () => {
    const season = getCurrentDewSeason();
    const cur = await readOrMigrateDewBalanceUnlocked(userId);
    if (safeAdd <= 0) return cur;
    return persistDewBalanceUnlocked(userId, cur.paidDew + safeAdd, cur.seasonalDew, season, cur.currencyCode, true);
  });
}

export function creditSeasonalDew(userId: string, amount: number): Promise<UserDewBalance> {
  const safeAdd = Math.max(0, Number(amount || 0));
  return withDewBalanceLock(userId, async () => {
    const season = getCurrentDewSeason();
    const cur = await readOrMigrateDewBalanceUnlocked(userId);
    if (safeAdd <= 0) return cur;
    return persistDewBalanceUnlocked(userId, cur.paidDew, cur.seasonalDew + safeAdd, season, cur.currencyCode, false);
  });
}

export function spendShopDew(
  userId: string,
  cost: number,
): Promise<{ ok: boolean; balance: UserDewBalance; seasonalUsed: number; paidUsed: number }> {
  const safeCost = roundDew(Number(cost || 0));
  return withDewBalanceLock(userId, async () => {
    const season = getCurrentDewSeason();
    const cur = await readOrMigrateDewBalanceUnlocked(userId);
    if (safeCost <= 0 || cur.dew < safeCost) {
      return { ok: false, balance: cur, seasonalUsed: 0, paidUsed: 0 };
    }
    const seasonalUsed = roundDew(Math.min(cur.seasonalDew, safeCost));
    const paidUsed = roundDew(safeCost - seasonalUsed);
    const nextBalance = await persistDewBalanceUnlocked(
      userId,
      cur.paidDew - paidUsed,
      cur.seasonalDew - seasonalUsed,
      season,
      cur.currencyCode,
      paidUsed > 0,
    );
    return { ok: true, balance: nextBalance, seasonalUsed, paidUsed };
  });
}

export function spendPaidDew(
  userId: string,
  cost: number,
): Promise<{ ok: boolean; balance: UserDewBalance; seasonalDewOnly: boolean }> {
  const safeCost = roundDew(Number(cost || 0));
  return withDewBalanceLock(userId, async () => {
    const season = getCurrentDewSeason();
    const cur = await readOrMigrateDewBalanceUnlocked(userId);
    if (safeCost <= 0 || cur.paidDew < safeCost) {
      return { ok: false, balance: cur, seasonalDewOnly: cur.seasonalDew > 0 && cur.paidDew < safeCost };
    }
    const nextBalance = await persistDewBalanceUnlocked(
      userId,
      cur.paidDew - safeCost,
      cur.seasonalDew,
      season,
      cur.currencyCode,
      true,
    );
    return { ok: true, balance: nextBalance, seasonalDewOnly: false };
  });
}

export function setPaidDewFromWalletSeconds(
  userId: string,
  dewBalanceSeconds: number,
): Promise<UserDewBalance> {
  const nextPaid = roundDew(Math.max(0, Number(dewBalanceSeconds || 0) / 60));
  return withDewBalanceLock(userId, async () => {
    const season = getCurrentDewSeason();
    const cur = await readOrMigrateDewBalanceUnlocked(userId);
    return persistDewBalanceUnlocked(userId, nextPaid, cur.seasonalDew, season, cur.currencyCode, false);
  });
}

export async function creditSubscriptionDewBonus(
  targetUserId: string,
  planId: string,
  orderId: string
): Promise<{ dewGranted: number; newBalance?: UserDewBalance }> {
  const bonus = PLAN_DEW_REWARDS[planId] || 0;
  if (!bonus || !targetUserId || targetUserId === 'me' || targetUserId === 'default-user') {
    return { dewGranted: 0 };
  }

  const idempKey = `mayar_dew_credited_${orderId}`;
  const alreadyCredited = await kvGet<{ dewGranted?: number } | null>(idempKey, null);
  if (alreadyCredited) {
    const existingBal = await loadUserDewBalance(targetUserId);
    return {
      dewGranted: alreadyCredited.dewGranted || 0,
      newBalance: existingBal,
    };
  }

  const newBalance = await creditPaidDew(targetUserId, bonus);
  await kvSet(idempKey, { dewGranted: bonus, planId, creditedAt: new Date().toISOString() });
  return { dewGranted: bonus, newBalance };
}

export async function resolveOrderPricingAndMeta(req: FastifyRequest) {
  const currentUserId = resolveBillingUserId(req);
  if (!currentUserId) {
    throw new Error('AUTHENTICATION_REQUIRED: Silakan login terlebih dahulu.');
  }
  const body = ((req as any).body || {}) as Record<string, any>;

  const { plan, cycle, isGift, giftType, type, count, isShop, itemId, itemName, colonyId } = body;
  const billingCycle: 'month' | 'year' = cycle === 'year' ? 'year' : 'month';
  const isGiftOrder = isGift === true || Boolean(giftType) || (typeof plan === 'string' && plan.startsWith('gift_'));
  const isBoostOrder = body.isBoost === true || type === 'colony_boost' || plan === 'colony_boost';
  const isShopOrder = Boolean(isShop || itemId);

  let planId = 'nectar_boost';
  let grossAmount = 85000;
  let finalItemName = 'Anticeil Nectar VIP Monthly Subscription';

  if (isGiftOrder) {
    const giftKey = String(giftType || plan || '').toLowerCase();
    if (giftKey === 'royal' || giftKey === 'royal_enterprise' || giftKey === 'gift_royal') {
      planId = 'royal_enterprise';
      grossAmount = 499000;
      finalItemName = 'Hadiah Anticeil: Royal Enterprise (1 Bulan)';
    } else if (giftKey === 'nectar_basic' || giftKey === 'pollen' || giftKey === 'pollen_1m' || giftKey === 'gift_pollen') {
      planId = 'nectar_basic';
      grossAmount = 29000;
      finalItemName = 'Hadiah Anticeil: Pollen Tier (1 Bulan)';
    } else if (giftKey === 'boost_1m' || giftKey === 'gift_boost') {
      planId = 'boost_1m';
      grossAmount = 65000;
      finalItemName = 'Hadiah Anticeil: 2x Colony Boost (1 Bulan)';
    } else if (giftKey === 'nectar_1y' || giftKey === 'gift_nectar_1y') {
      planId = 'nectar_1y';
      grossAmount = 850000;
      finalItemName = 'Hadiah Anticeil: Nectar VIP (1 Tahun)';
    } else {
      planId = 'nectar_boost';
      grossAmount = 85000;
      finalItemName = 'Hadiah Anticeil: Nectar VIP (1 Bulan)';
    }
  } else if (isBoostOrder) {
    const parsedCount = Number(count ?? 1);
    if (!Number.isInteger(parsedCount) || parsedCount < 1 || parsedCount > 100) {
      throw new Error('INVALID_BOOST_COUNT: Jumlah Colony Boost harus bilangan bulat antara 1 dan 100.');
    }
    const boostCount = parsedCount;
    const unitPrice = boostCount >= 5 ? 30000 : boostCount >= 3 ? 33000 : 35000;
    planId = 'colony_boost';
    grossAmount = unitPrice * boostCount;
    finalItemName = `Anticeil: ${boostCount}x Colony Boost Slot`;
  } else if (isShopOrder) {
    const resolvedItem = await resolveShopItemById(itemId);
    if (!resolvedItem) {
      throw new Error('SHOP_ITEM_NOT_FOUND: Item Shop tidak ditemukan di database.');
    }
    if (isDewOnlyShopItem(resolvedItem)) {
      throw new Error('DEW_ONLY_ITEM: Item Toko Dew eksklusif hanya dapat dibeli menggunakan saldo Dew.');
    }
    const authoritativePriceIdr = Math.round(Number(resolvedItem.priceIdr || 0));
    if (!authoritativePriceIdr || authoritativePriceIdr <= 0) {
      throw new Error('INVALID_SHOP_PRICE: Harga IDR item tidak valid.');
    }
    planId = `shop_${resolvedItem.id}`;
    grossAmount = authoritativePriceIdr;
    finalItemName = resolvedItem.name || itemName || `Item Shop #${resolvedItem.id}`;
  } else {
    const planMeta = getSubscriptionPlanMeta(String(plan || 'nectar_boost'));
    planId = planMeta.planId === 'free' ? 'nectar_boost' : planMeta.planId;
    const resolvedMeta = SUBSCRIPTION_PLANS[planId as keyof typeof SUBSCRIPTION_PLANS];
    grossAmount = billingCycle === 'year' ? resolvedMeta.yearlyPriceIdr : resolvedMeta.monthlyPriceIdr;
    finalItemName =
      planId === 'royal_enterprise'
        ? `Anticeil Royal Enterprise ${billingCycle === 'year' ? 'Yearly' : 'Monthly'} Subscription`
        : planId === 'nectar_basic'
        ? `Anticeil Pollen ${billingCycle === 'year' ? 'Yearly' : 'Monthly'} Subscription`
        : `Anticeil Nectar VIP ${billingCycle === 'year' ? 'Yearly' : 'Monthly'} Subscription`;
  }

  const orderId = isGiftOrder
    ? `AC-GFT-${planId === 'royal_enterprise' ? 'ROY' : planId === 'nectar_basic' ? 'POL' : planId === 'boost_1m' ? 'BST' : planId === 'nectar_1y' ? 'YEA' : 'NEC'}-${Date.now()}`
    : isBoostOrder
    ? `AC-BST-${count || 1}-${Date.now()}`
    : isShopOrder
    ? `AC-SHP-${Date.now()}`
    : `AC-SUB-${planId === 'royal_enterprise' ? 'ROY' : planId === 'nectar_basic' ? 'POL' : 'NEC'}-${Date.now()}`;

  const isSubscriptionOrder = !isShopOrder && !isGiftOrder && !isBoostOrder;
  const capCheck = await checkFamilySpendingCap(currentUserId, grossAmount, {
    isSubscription: isSubscriptionOrder,
  });
  if (!capCheck.allowed) {
    throw new Error(`FAMILY_SPENDING_CAP_EXCEEDED: ${capCheck.message}`);
  }

  const profile = await getDbUserProfile(currentUserId);
  return {
    currentUserId,
    userName: profile?.name || 'Anticeil User',
    userEmail: profile?.email || 'anticeil.user@gmail.com',
    orderId,
    planId,
    cycle: billingCycle,
    grossAmount,
    itemName: finalItemName,
    isGiftOrder,
    isBoostOrder,
    isShopOrder,
    itemId,
    count: Number.isInteger(Number(count)) && Number(count) >= 1 && Number(count) <= 100 ? Number(count) : 1,
    colonyId,
  };
}

export async function recordBillingTransaction(tx: {
  id: string;
  userId: string;
  planId: string;
  description: string;
  amount: number;
  currency?: string;
  status?: string;
  paymentType?: string | null;
  gateway?: string | null;
  snapToken?: string | null;
  paymentUrl?: string | null;
}): Promise<void> {
  await ensureBillingTables();
  const nowIso = new Date().toISOString();
  try {
    await dbQuery(
      `INSERT INTO anticeil_billing_transactions
        (id, user_id, plan_id, description, amount, currency, status, snap_token, payment_type, payment_url, gateway)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
       ON CONFLICT (id) DO UPDATE SET
         snap_token = COALESCE($8, anticeil_billing_transactions.snap_token),
         payment_type = COALESCE($9, anticeil_billing_transactions.payment_type),
         payment_url = COALESCE($10, anticeil_billing_transactions.payment_url),
         gateway = COALESCE($11, anticeil_billing_transactions.gateway),
         updated_at = NOW()`,
      [
        tx.id,
        tx.userId,
        tx.planId,
        tx.description,
        Math.round(Number(tx.amount) || 0),
        tx.currency || 'IDR',
        tx.status || 'pending',
        tx.snapToken || null,
        tx.paymentType || null,
        tx.paymentUrl || null,
        tx.gateway || null,
      ]
    );
    return;
  } catch {}

  const kvKey = `billing_transactions_${tx.userId}`;
  const list = await kvGet<any[]>(kvKey, []);
  const clean = Array.isArray(list) ? list.filter((item) => item?.id !== tx.id) : [];
  await kvSet(kvKey, [
    {
      id: tx.id,
      userId: tx.userId,
      planId: tx.planId,
      description: tx.description,
      amount: Math.round(Number(tx.amount) || 0),
      currency: tx.currency || 'IDR',
      status: tx.status || 'pending',
      paymentType: tx.paymentType || null,
      gateway: tx.gateway || null,
      snapToken: tx.snapToken || null,
      paymentUrl: tx.paymentUrl || null,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    ...clean,
  ]);
}

export async function updateBillingTransactionStatus(opts: {
  orderId: string;
  targetUserId?: string;
  status: string;
  paymentType?: string;
  gateway?: string;
}): Promise<void> {
  await ensureBillingTables();
  const nowIso = new Date().toISOString();
  try {
    await dbQuery(
      `UPDATE anticeil_billing_transactions
       SET status = $2,
           payment_type = COALESCE($3, payment_type),
           gateway = COALESCE($4, gateway),
           updated_at = NOW()
       WHERE id = $1`,
      [opts.orderId, opts.status, opts.paymentType || null, opts.gateway || null]
    );
  } catch {}

  if (opts.targetUserId) {
    const kvKey = `billing_transactions_${opts.targetUserId}`;
    const list = await kvGet<any[]>(kvKey, []);
    if (Array.isArray(list) && list.some((item) => item?.id === opts.orderId)) {
      await kvSet(
        kvKey,
        list.map((item) =>
          item?.id === opts.orderId
            ? {
                ...item,
                status: opts.status,
                paymentType: opts.paymentType || item.paymentType,
                gateway: opts.gateway || item.gateway,
                updatedAt: nowIso,
              }
            : item
        )
      );
    }
  }
}

export async function fulfillBillingOrder(opts: {
  orderId: string;
  planId: string;
  targetUserId: string;
  itemDesc: string;
  paymentType?: string;
  gateway?: string;
  cycle?: 'month' | 'year';
  isGift?: boolean;
  isShop?: boolean;
  itemId?: string;
  isBoost?: boolean;
  count?: number;
}) {
  await ensureBillingTables();
  await updateBillingTransactionStatus({
    orderId: opts.orderId,
    targetUserId: opts.targetUserId,
    status: 'settlement',
    paymentType: opts.paymentType,
    gateway: opts.gateway,
  });

  if (opts.isGift) {
    try {
      const existingGifts = await dbQuery<any>(
        'SELECT * FROM anticeil_gifts WHERE order_id = $1 LIMIT 1',
        [opts.orderId]
      );
      if (existingGifts[0]) {
        return {
          success: true,
          status: 'settlement',
          isGift: true,
          code: existingGifts[0].code,
          gift: existingGifts[0],
          message: 'Hadiah berhasil diverifikasi!',
        };
      }
    } catch {
      const kvGifts = await kvGet<any[]>('billing_gifts', []);
      const existingKv = (Array.isArray(kvGifts) ? kvGifts : []).find((g) => g?.orderId === opts.orderId);
      if (existingKv) {
        return {
          success: true,
          status: 'settlement',
          isGift: true,
          code: existingKv.code,
          gift: existingKv,
          message: 'Hadiah berhasil diverifikasi!',
        };
      }
    }

    const prefix =
      opts.planId === 'royal_enterprise'
        ? 'ROYAL'
        : opts.planId === 'nectar_basic'
        ? 'POLLEN'
        : opts.planId === 'boost_1m'
        ? 'BOOST'
        : 'NECTAR';
    const rand1 = Math.random().toString(36).substring(2, 6).toUpperCase();
    const rand2 = Math.random().toString(36).substring(2, 6).toUpperCase();
    const code = `${prefix}-${rand1}-${rand2}`;
    const giftId = `gift-${Date.now()}-${rand1}`;
    const giftTitle =
      opts.itemDesc ||
      (opts.planId === 'royal_enterprise'
        ? 'Hadiah Royal Enterprise (1 Bulan)'
        : opts.planId === 'nectar_basic'
        ? 'Hadiah Pollen (1 Bulan)'
        : opts.planId === 'boost_1m'
        ? 'Hadiah 2x Colony Boost'
        : opts.planId === 'nectar_1y'
        ? 'Hadiah Nectar VIP (1 Tahun)'
        : 'Hadiah Nectar VIP (1 Bulan)');
    const createdAt = new Date().toISOString();
    const giftRecord = {
      id: giftId,
      senderUserId: opts.targetUserId,
      code,
      type: opts.planId,
      title: giftTitle,
      orderId: opts.orderId,
      redeemed: false,
      createdAt,
    };

    try {
      await dbQuery(
        `INSERT INTO anticeil_gifts (id, sender_user_id, code, type, title, order_id, redeemed, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, FALSE, NOW(), NOW())`,
        [giftId, opts.targetUserId, code, opts.planId, giftTitle, opts.orderId]
      );
    } catch {
      const kvGifts = await kvGet<any[]>('billing_gifts', []);
      await kvSet('billing_gifts', [
        giftRecord,
        ...(Array.isArray(kvGifts) ? kvGifts.filter((g) => g?.id !== giftId) : []),
      ]);
    }

    void notifyGuardiansOfTeenPurchase(
      undefined,
      opts.targetUserId,
      giftTitle,
      `Hadiah (${opts.planId})`,
    );

    return {
      success: true,
      status: 'settlement',
      isGift: true,
      code,
      gift: giftRecord,
      message: 'Hadiah berhasil dibeli! Kode voucher telah siap dibagikan.',
    };
  }

  if (opts.isShop) {
    const resolvedItemId =
      opts.itemId ||
      (typeof opts.planId === 'string' && opts.planId.startsWith('shop_')
        ? opts.planId.slice('shop_'.length)
        : undefined);
    const shopGrant = await creditShopItemPurchase({
      targetUserId: opts.targetUserId,
      itemId: resolvedItemId,
      orderId: opts.orderId,
      gateway: opts.gateway,
    });
    void notifyGuardiansOfTeenPurchase(
      undefined,
      opts.targetUserId,
      shopGrant.item?.name || opts.itemDesc || 'Item Shop',
      shopGrant.item?.priceIdr ? `Rp ${Number(shopGrant.item.priceIdr).toLocaleString('id-ID')}` : 'Toko Anticeil',
    );
    return {
      success: true,
      status: 'settlement',
      isShop: true,
      itemId: resolvedItemId,
      item: shopGrant.item || undefined,
      message: shopGrant.item
        ? `Pembelian ${shopGrant.item.name} berhasil diverifikasi!`
        : 'Item berhasil dibeli!',
    };
  }

  if (opts.isBoost || opts.planId === 'colony_boost') {
    const qty = Math.max(1, Number(opts.count) || 1);
    const boostIdempKey = `boost_credited_${opts.orderId}`;
    const alreadyCredited = await kvGet<{ boostSlots?: number } | null>(boostIdempKey, null);
    let boostSlots = alreadyCredited?.boostSlots;

    if (!alreadyCredited) {
      const subKey = `user_subscription_${opts.targetUserId}`;
      const existingSub = await kvGet<any>(subKey, {
        ...SUBSCRIPTION_PLANS.free,
        status: 'none',
      });
      boostSlots = Number(existingSub?.boostSlots || 0) + qty;
      try {
        const rows = await dbQuery<{ boost_slots: number }>(
          `INSERT INTO anticeil_user_subscriptions (user_id, plan_id, plan_name, status, boost_slots, updated_at)
           VALUES ($1, 'free', 'Anticeil Free Tier', 'none', $2, NOW())
           ON CONFLICT (user_id) DO UPDATE SET
             boost_slots = COALESCE(anticeil_user_subscriptions.boost_slots, 0) + $2,
             updated_at = NOW()
           RETURNING boost_slots`,
          [opts.targetUserId, qty]
        );
        if (rows[0] && typeof rows[0].boost_slots === 'number') {
          boostSlots = Number(rows[0].boost_slots);
        }
      } catch {}
      await kvSet(subKey, { ...existingSub, boostSlots });
      await kvSet(boostIdempKey, { boostSlots, qty, creditedAt: new Date().toISOString() });
    }

    return {
      success: true,
      status: 'settlement',
      boostSlots,
      message: `Berhasil menambahkan ${qty} Colony Boost!`,
    };
  }

  const planMeta = getSubscriptionPlanMeta(opts.planId);
  const resolvedPlanId = planMeta.planId === 'free' ? 'nectar_boost' : planMeta.planId;
  const resolvedMeta = SUBSCRIPTION_PLANS[resolvedPlanId];
  const cycle: 'month' | 'year' =
    opts.cycle === 'year' || opts.planId === 'nectar_1y' || String(opts.itemDesc || '').toLowerCase().includes('yearly')
      ? 'year'
      : 'month';

  const renewDate = new Date();
  if (cycle === 'year') {
    renewDate.setFullYear(renewDate.getFullYear() + 1);
  } else {
    renewDate.setMonth(renewDate.getMonth() + 1);
  }

  const renewIso = renewDate.toISOString();
  let boostSlots = resolvedMeta.boostSlots;

  try {
    const existingRows = await dbQuery<{ boost_slots: number; plan_id: string }>(
      'SELECT boost_slots, plan_id FROM anticeil_user_subscriptions WHERE user_id = $1 LIMIT 1',
      [opts.targetUserId]
    );
    const prevSlots = Number(existingRows[0]?.boost_slots || 0);
    boostSlots = Math.max(prevSlots, resolvedMeta.boostSlots);
    await dbQuery(
      `INSERT INTO anticeil_user_subscriptions (user_id, plan_id, plan_name, status, boost_slots, billing_cycle, cancel_at_period_end, canceled_at, renews_at, updated_at)
       VALUES ($1, $2, $3, 'active', $4, $5, FALSE, NULL, $6, NOW())
       ON CONFLICT (user_id) DO UPDATE SET
         plan_id = $2,
         plan_name = $3,
         status = 'active',
         boost_slots = $4,
         billing_cycle = $5,
         cancel_at_period_end = FALSE,
         canceled_at = NULL,
         renews_at = $6,
         updated_at = NOW()`,
      [opts.targetUserId, resolvedPlanId, resolvedMeta.planName, boostSlots, cycle, renewIso]
    );
    await syncMediaPauseStates({ userId: opts.targetUserId });
  } catch {
    await kvSet(`user_subscription_${opts.targetUserId}`, {
      planId: resolvedPlanId,
      planName: resolvedMeta.planName,
      status: 'active',
      billingCycle: cycle,
      cancelAtPeriodEnd: false,
      boostSlots,
      renewsAt: renewIso,
      perks: resolvedMeta.perks,
    });
  }

  const dewCredit = await creditSubscriptionDewBonus(opts.targetUserId, resolvedPlanId, opts.orderId);

  return {
    success: true,
    status: 'settlement',
    plan: resolvedPlanId,
    planName: resolvedMeta.planName,
    boostSlots,
    renewsAt: renewIso,
    dewGranted: dewCredit.dewGranted,
    newBalance: dewCredit.newBalance,
    message:
      dewCredit.dewGranted > 0
        ? `Langganan berhasil diaktifkan (+${dewCredit.dewGranted} Bonus Dew)!`
        : 'Langganan berhasil diaktifkan!',
  };
}
