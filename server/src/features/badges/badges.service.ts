import { env } from '../../config/env';
import { dbQuery, kvGet, kvSet } from '../../infrastructure/db';
import { ensureBillingTables, getSubscriptionPlanMeta, loadUserDewBalance } from '../billing/order.service';

export type BadgeId =
  | 'account_age'
  | 'game_hours'
  | 'stream_hours'
  | 'legacy_account'
  | 'quest_champion'
  | 'nectar_subscriber'
  | 'colony_boosting'
  | 'dew_apprentice'
  | 'gifting'
  | 'game_variety'
  | 'anticeil_staff';

export type BadgeRarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary' | 'legacy' | 'staff';

export interface BadgeTierMeta {
  id: string;
  name: string;
  threshold: number;
  requirementLabel: string;
  color: string;
  tierIndex: number;
}

export interface BadgeDefinitionMeta {
  id: BadgeId;
  category: string;
  name: string;
  defaultTitle: string;
  description: string;
  lockedDescription: string;
  actionType?: 'nectar' | 'boost' | 'shop' | 'gifts' | 'quests' | 'games';
  actionLabel?: string;
  unitSingular: string;
  unitPlural: string;
  rarity?: BadgeRarity;
  staffOnly?: boolean;
  tiers: BadgeTierMeta[];
}

export const BADGE_DEFINITIONS: BadgeDefinitionMeta[] = [
  {
    id: 'game_hours',
    category: 'Playtime',
    name: 'Hours Played',
    defaultTitle: 'HOURS PLAYED',
    description: 'Play more hours of detectable PC games or Anticeil activities with Anticeil open to level up this badge.',
    lockedDescription: 'Play 1 hour of detectable games or Anticeil activities to unlock this badge.',
    actionType: 'games',
    actionLabel: 'Manage Games',
    unitSingular: 'hour of games',
    unitPlural: 'hours of games',
    tiers: [
      { id: 'casual', name: 'Casual', threshold: 1, requirementLabel: '1 hour', color: '#94a3b8', tierIndex: 0 },
      { id: 'recreational', name: 'Recreational', threshold: 5, requirementLabel: '5 hours', color: '#84cc16', tierIndex: 1 },
      { id: 'dedicated', name: 'Dedicated', threshold: 20, requirementLabel: '20 hours', color: '#22c55e', tierIndex: 2 },
      { id: 'committed', name: 'Committed', threshold: 75, requirementLabel: '75 hours', color: '#14b8a6', tierIndex: 3 },
      { id: 'serious', name: 'Serious', threshold: 150, requirementLabel: '150 hours', color: '#06b6d4', tierIndex: 4 },
      { id: 'devoted', name: 'Devoted', threshold: 300, requirementLabel: '300 hours', color: '#3b82f6', tierIndex: 5 },
      { id: 'seasoned', name: 'Seasoned', threshold: 500, requirementLabel: '500 hours', color: '#8b5cf6', tierIndex: 6 },
      { id: 'ironclad', name: 'Ironclad', threshold: 1000, requirementLabel: '1,000 hours', color: '#ec4899', tierIndex: 7 },
      { id: 'unshakeable', name: 'Unshakeable', threshold: 2000, requirementLabel: '2,000 hours', color: '#ef4444', tierIndex: 8 },
      { id: 'eternal', name: 'Eternal', threshold: 5000, requirementLabel: '5,000+ hours', color: '#f59e0b', tierIndex: 9 },
    ],
  },
  {
    id: 'stream_hours',
    category: 'Streaming',
    name: 'Streaming',
    defaultTitle: 'STREAMING',
    description: 'Stream more hours to other users in voice or stage channels to level up this badge.',
    lockedDescription: 'Stream for 1 hour in any voice or DM call to unlock this badge.',
    unitSingular: 'hour',
    unitPlural: 'hours',
    tiers: [
      { id: 'newcomer', name: 'Newcomer', threshold: 1, requirementLabel: '1 hour', color: '#94a3b8', tierIndex: 0 },
      { id: 'fledgling', name: 'Fledgling', threshold: 5, requirementLabel: '5 hours', color: '#84cc16', tierIndex: 1 },
      { id: 'breakout', name: 'Breakout', threshold: 20, requirementLabel: '20 hours', color: '#22c55e', tierIndex: 2 },
      { id: 'standout', name: 'Standout', threshold: 75, requirementLabel: '75 hours', color: '#14b8a6', tierIndex: 3 },
      { id: 'trendsetter', name: 'Trendsetter', threshold: 150, requirementLabel: '150 hours', color: '#06b6d4', tierIndex: 4 },
      { id: 'headliner', name: 'Headliner', threshold: 300, requirementLabel: '300 hours', color: '#3b82f6', tierIndex: 5 },
      { id: 'star', name: 'Star', threshold: 500, requirementLabel: '500 hours', color: '#8b5cf6', tierIndex: 6 },
      { id: 'sensation', name: 'Sensation', threshold: 1000, requirementLabel: '1,000 hours', color: '#ec4899', tierIndex: 7 },
      { id: 'visionary', name: 'Visionary', threshold: 2000, requirementLabel: '2,000 hours', color: '#ef4444', tierIndex: 8 },
      { id: 'phenomenon', name: 'Phenomenon', threshold: 5000, requirementLabel: '5,000+ hours', color: '#f59e0b', tierIndex: 9 },
    ],
  },
  {
    id: 'account_age',
    category: 'Account Age',
    name: 'Account Age',
    defaultTitle: 'ACCOUNT AGE',
    description: 'Keep an active Anticeil account to level up this badge. Time will do the rest.',
    lockedDescription: 'Reach 1 year with an active Anticeil account to unlock your first tree badge.',
    unitSingular: 'month',
    unitPlural: 'months',
    tiers: [
      { id: 'seed', name: 'Seed', threshold: 12, requirementLabel: '1 year', color: '#94a3b8', tierIndex: 0 },
      { id: 'sprout', name: 'Sprout', threshold: 24, requirementLabel: '2 years', color: '#84cc16', tierIndex: 1 },
      { id: 'sapling', name: 'Sapling', threshold: 36, requirementLabel: '3 years', color: '#22c55e', tierIndex: 2 },
      { id: 'bud', name: 'Bud', threshold: 48, requirementLabel: '4 years', color: '#14b8a6', tierIndex: 3 },
      { id: 'blossom', name: 'Blossom', threshold: 60, requirementLabel: '5 years', color: '#06b6d4', tierIndex: 4 },
      { id: 'redwood', name: 'Redwood', threshold: 72, requirementLabel: '6 years', color: '#3b82f6', tierIndex: 5 },
      { id: 'sequoia', name: 'Sequoia', threshold: 84, requirementLabel: '7 years', color: '#8b5cf6', tierIndex: 6 },
      { id: 'bristlecone', name: 'Bristlecone', threshold: 96, requirementLabel: '8 years', color: '#a855f7', tierIndex: 7 },
      { id: 'stromatolite', name: 'Stromatolite', threshold: 108, requirementLabel: '9 years', color: '#ef4444', tierIndex: 8 },
      { id: 'primordial', name: 'Primordial', threshold: 120, requirementLabel: '10+ years', color: '#f59e0b', tierIndex: 9 },
    ],
  },
  {
    id: 'legacy_account',
    category: 'Legacy Badge',
    name: 'Legacy Username',
    defaultTitle: 'LEGACY USERNAME',
    description: 'Unlocked with the release of the Anticeil handle & identity system.',
    lockedDescription: 'Claim a unique @username handle on your Anticeil account to unlock this badge.',
    unitSingular: 'handle',
    unitPlural: 'handles',
    rarity: 'legacy',
    tiers: [],
  },
  {
    id: 'quest_champion',
    category: 'Quests',
    name: 'Quest Champion',
    defaultTitle: 'COMPLETED A QUEST',
    description: 'Earned by completing and claiming rewards from an Anticeil Quest in the Quests hub.',
    lockedDescription: 'Complete and claim 1 Quest in Anticeil Quests to unlock this badge.',
    actionType: 'quests',
    actionLabel: 'Explore Quests',
    unitSingular: 'quest',
    unitPlural: 'quests',
    tiers: [],
  },
  {
    id: 'nectar_subscriber',
    category: 'Nectar',
    name: 'Nectar Starter',
    defaultTitle: 'NECTAR STARTER',
    description: 'Stay subscribed to Pollen, Nectar, or Royal Enterprise to evolve your supporter emblem.',
    lockedDescription: 'Subscribe to Nectar to unlock this badge.',
    actionType: 'nectar',
    actionLabel: 'Get Nectar',
    unitSingular: 'month',
    unitPlural: 'months',
    tiers: [
      { id: 'starter', name: 'Starter', threshold: 0, requirementLabel: 'Active plan', color: '#94a3b8', tierIndex: 0 },
      { id: 'bronze', name: 'Bronze', threshold: 1, requirementLabel: '1 month', color: '#ea580c', tierIndex: 1 },
      { id: 'silver', name: 'Silver', threshold: 3, requirementLabel: '3 months', color: '#cbd5e1', tierIndex: 2 },
      { id: 'gold', name: 'Gold', threshold: 6, requirementLabel: '6 months', color: '#f59e0b', tierIndex: 3 },
      { id: 'platinum', name: 'Platinum', threshold: 12, requirementLabel: '1 year', color: '#38bdf8', tierIndex: 4 },
      { id: 'diamond', name: 'Diamond', threshold: 24, requirementLabel: '2 years', color: '#a855f7', tierIndex: 5 },
      { id: 'emerald', name: 'Emerald', threshold: 36, requirementLabel: '3 years', color: '#4ade80', tierIndex: 6 },
      { id: 'ruby', name: 'Ruby', threshold: 60, requirementLabel: '5 years', color: '#f43f5e', tierIndex: 7 },
      { id: 'opal', name: 'Opal', threshold: 72, requirementLabel: '6+ years', color: '#ec4899', tierIndex: 8 },
    ],
  },
  {
    id: 'colony_boosting',
    category: 'Colony Boosting',
    name: 'Colony Boosting',
    defaultTitle: 'COLONY BOOSTING',
    description: 'Keep boosting your favorite Colonies to level up this crystal badge over time.',
    lockedDescription: 'Boost 1 colony to unlock this badge.',
    actionType: 'boost',
    actionLabel: 'Boost a colony',
    unitSingular: 'month',
    unitPlural: 'months',
    tiers: [
      { id: 'boost_1m', name: 'Booster I', threshold: 1, requirementLabel: '1 month', color: '#f472b6', tierIndex: 0 },
      { id: 'boost_2m', name: 'Booster II', threshold: 2, requirementLabel: '2 months', color: '#e879f9', tierIndex: 1 },
      { id: 'boost_3m', name: 'Booster III', threshold: 3, requirementLabel: '3 months', color: '#c084fc', tierIndex: 2 },
      { id: 'boost_6m', name: 'Booster IV', threshold: 6, requirementLabel: '6 months', color: '#a855f7', tierIndex: 3 },
      { id: 'boost_9m', name: 'Booster V', threshold: 9, requirementLabel: '9 months', color: '#ec4899', tierIndex: 4 },
      { id: 'boost_12m', name: 'Booster VI', threshold: 12, requirementLabel: '12 months', color: '#f43f5e', tierIndex: 5 },
      { id: 'boost_15m', name: 'Booster VII', threshold: 15, requirementLabel: '15 months', color: '#fb7185', tierIndex: 6 },
      { id: 'boost_18m', name: 'Booster VIII', threshold: 18, requirementLabel: '18 months', color: '#d946ef', tierIndex: 7 },
      { id: 'boost_24m', name: 'Booster IX', threshold: 24, requirementLabel: '24+ months', color: '#fbbf24', tierIndex: 8 },
    ],
  },
  {
    id: 'dew_apprentice',
    category: 'Dew Shop',
    name: 'Dew Apprentice',
    defaultTitle: 'DEW APPRENTICE',
    description: 'Unlocked automatically after buying your first item with Dew in the Dew Shop.',
    lockedDescription: 'Buy 1 item with Dew in the Dew Shop to unlock this badge automatically.',
    actionType: 'shop',
    actionLabel: 'Dew Shop',
    unitSingular: 'item',
    unitPlural: 'items',
    tiers: [],
  },
  {
    id: 'gifting',
    category: 'Gifting',
    name: 'Gifting',
    defaultTitle: 'GIFTING',
    description: 'Send Nectar or Colony Boost gifts to friends to evolve your Gifting badge.',
    lockedDescription: 'Send 1 gift to unlock this badge.',
    actionType: 'gifts',
    actionLabel: 'Send Gift',
    unitSingular: 'gift',
    unitPlural: 'gifts',
    tiers: [
      { id: 'patron', name: 'Patron', threshold: 1, requirementLabel: '1 gift', color: '#38bdf8', tierIndex: 0 },
      { id: 'champion', name: 'Champion', threshold: 2, requirementLabel: '2 gifts', color: '#2dd4bf', tierIndex: 1 },
      { id: 'luminary', name: 'Luminary', threshold: 3, requirementLabel: '3 gifts', color: '#f472b6', tierIndex: 2 },
      { id: 'icon', name: 'Icon', threshold: 6, requirementLabel: '6 gifts', color: '#a855f7', tierIndex: 3 },
      { id: 'hero', name: 'Hero', threshold: 10, requirementLabel: '10 gifts', color: '#d946ef', tierIndex: 4 },
      { id: 'legend', name: 'Legend', threshold: 20, requirementLabel: '20+ gifts', color: '#f59e0b', tierIndex: 5 },
    ],
  },
  {
    id: 'game_variety',
    category: 'Game Variety',
    name: 'Game Variety',
    defaultTitle: 'GAME VARIETY',
    description: 'Play more detectable games or Anticeil activities to level up this badge.',
    lockedDescription: 'Play 2 detectable PC games or Anticeil activities to unlock this badge.',
    actionType: 'games',
    actionLabel: 'Manage Games',
    unitSingular: 'game',
    unitPlural: 'games',
    tiers: [
      { id: 'sampler', name: 'Sampler', threshold: 2, requirementLabel: '2 games', color: '#94a3b8', tierIndex: 0 },
      { id: 'dabbler', name: 'Dabbler', threshold: 5, requirementLabel: '5 games', color: '#86efac', tierIndex: 1 },
      { id: 'enthusiast', name: 'Enthusiast', threshold: 10, requirementLabel: '10 games', color: '#22c55e', tierIndex: 2 },
      { id: 'ranger', name: 'Ranger', threshold: 15, requirementLabel: '15 games', color: '#06b6d4', tierIndex: 3 },
      { id: 'explorer', name: 'Explorer', threshold: 20, requirementLabel: '20 games', color: '#0ea5e9', tierIndex: 4 },
      { id: 'adventurer', name: 'Adventurer', threshold: 30, requirementLabel: '30 games', color: '#3b82f6', tierIndex: 5 },
      { id: 'voyager', name: 'Voyager', threshold: 40, requirementLabel: '40 games', color: '#8b5cf6', tierIndex: 6 },
      { id: 'maverick', name: 'Maverick', threshold: 60, requirementLabel: '60 games', color: '#d946ef', tierIndex: 7 },
      { id: 'polymath', name: 'Polymath', threshold: 80, requirementLabel: '80 games', color: '#ef4444', tierIndex: 8 },
      { id: 'universalist', name: 'Universalist', threshold: 100, requirementLabel: '100+ games', color: '#f59e0b', tierIndex: 9 },
    ],
  },
  {
    id: 'anticeil_staff',
    category: 'Platform',
    name: 'Anticeil Staff',
    defaultTitle: 'ANTICEIL STAFF',
    description: 'Official Anticeil platform administrator and engineering team member.',
    lockedDescription: 'Reserved for Anticeil team members.',
    unitSingular: 'role',
    unitPlural: 'roles',
    rarity: 'staff',
    staffOnly: true,
    tiers: [],
  },
];

const VALID_BADGE_IDS = new Set<string>(BADGE_DEFINITIONS.map((b) => b.id));

export interface StoredBadgeStats {
  userId: string;
  playtimeSeconds: number;
  streamSeconds: number;
  gamesPlayed: string[];
  hiddenBadges: string[];
  badgeOrder: string[];
  seenBadges: string[];
  unlockedAtMap: Record<string, string>;
}

export interface EvaluatedBadgeProgress {
  currentValue: number;
  nextThreshold: number | null;
  remaining: number;
  percent: number;
  remainingLabel: string | null;
}

export interface EvaluatedUserBadge {
  id: BadgeId;
  category: string;
  name: string;
  title: string;
  subtitle: string;
  unlocked: boolean;
  visibleOnProfile: boolean;
  isUnseen: boolean;
  rarity: BadgeRarity | null;
  unlockedAt: string | null;
  currentTierId: string | null;
  currentTierIndex: number;
  currentTierColor: string;
  nextTierId: string | null;
  nextTierName: string | null;
  nextTierColor: string | null;
  description: string;
  lockedDescription: string;
  actionType?: BadgeDefinitionMeta['actionType'];
  actionLabel?: string;
  progress: EvaluatedBadgeProgress;
  tiers: Array<BadgeTierMeta & { unlocked: boolean }>;
}

export interface UserBadgesSummary {
  userId: string;
  badges: EvaluatedUserBadge[];
  unlockedCount: number;
  unseenCount: number;
  dewBalance: number;
  stats: {
    accountCreatedAt: string | null;
    accountAgeMonths: number;
    playtimeSeconds: number;
    streamSeconds: number;
    uniqueGamesCount: number;
    giftsSentCount: number;
    questsClaimedCount: number;
    activeBoostsCount: number;
    boostMonths: number;
    subscriptionMonths: number;
    hasDewApprenticeItem: boolean;
    hiddenBadges: string[];
    badgeOrder: string[];
  };
}

let badgesSchemaReady: Promise<void> | null = null;
let badgesSchemaRetryAfter = 0;

export async function ensureBadgesSchema(): Promise<void> {
  if (badgesSchemaReady) return badgesSchemaReady;
  if (Date.now() < badgesSchemaRetryAfter) return;
  badgesSchemaReady = (async () => {
    try {
      await dbQuery(`
        CREATE TABLE IF NOT EXISTS anticeil_user_badge_stats (
          user_id VARCHAR(128) PRIMARY KEY,
          playtime_seconds BIGINT NOT NULL DEFAULT 0,
          stream_seconds BIGINT NOT NULL DEFAULT 0,
          games_played JSONB NOT NULL DEFAULT '[]'::jsonb,
          hidden_badges JSONB NOT NULL DEFAULT '[]'::jsonb,
          badge_order JSONB NOT NULL DEFAULT '[]'::jsonb,
          seen_badges JSONB NOT NULL DEFAULT '[]'::jsonb,
          unlocked_at_map JSONB NOT NULL DEFAULT '{}'::jsonb,
          updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
        );
      `);
    } catch {
      badgesSchemaReady = null;
      badgesSchemaRetryAfter = Date.now() + 30000;
    }
  })();
  return badgesSchemaReady;
}

function parseJsonArray(val: unknown): string[] {
  if (Array.isArray(val)) return val.map((x) => String(x)).filter(Boolean);
  if (typeof val === 'string') {
    try {
      const parsed = JSON.parse(val);
      return Array.isArray(parsed) ? parsed.map((x) => String(x)).filter(Boolean) : [];
    } catch {
      return [];
    }
  }
  return [];
}

function parseJsonObject(val: unknown): Record<string, string> {
  if (val && typeof val === 'object' && !Array.isArray(val)) {
    return { ...(val as Record<string, string>) };
  }
  if (typeof val === 'string') {
    try {
      const parsed = JSON.parse(val);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, string>;
      }
    } catch {}
  }
  return {};
}

async function loadStoredStats(userId: string): Promise<StoredBadgeStats> {
  await ensureBadgesSchema();
  try {
    const rows = await dbQuery<any>(
      'SELECT * FROM anticeil_user_badge_stats WHERE user_id = $1 LIMIT 1',
      [userId]
    );
    if (rows[0]) {
      const r = rows[0];
      return {
        userId,
        playtimeSeconds: Number(r.playtime_seconds) || 0,
        streamSeconds: Number(r.stream_seconds) || 0,
        gamesPlayed: parseJsonArray(r.games_played),
        hiddenBadges: parseJsonArray(r.hidden_badges),
        badgeOrder: parseJsonArray(r.badge_order),
        seenBadges: parseJsonArray(r.seen_badges),
        unlockedAtMap: parseJsonObject(r.unlocked_at_map),
      };
    }
  } catch {}

  const kv = await kvGet<Partial<StoredBadgeStats> | null>(`user_badge_stats_${userId}`, null);
  return {
    userId,
    playtimeSeconds: Number(kv?.playtimeSeconds) || 0,
    streamSeconds: Number(kv?.streamSeconds) || 0,
    gamesPlayed: parseJsonArray(kv?.gamesPlayed),
    hiddenBadges: parseJsonArray(kv?.hiddenBadges),
    badgeOrder: parseJsonArray(kv?.badgeOrder),
    seenBadges: parseJsonArray(kv?.seenBadges),
    unlockedAtMap: parseJsonObject(kv?.unlockedAtMap),
  };
}

async function saveStoredStats(stats: StoredBadgeStats): Promise<void> {
  await ensureBadgesSchema();
  try {
    await dbQuery(
      `INSERT INTO anticeil_user_badge_stats
        (user_id, playtime_seconds, stream_seconds, games_played, hidden_badges, badge_order, seen_badges, unlocked_at_map, updated_at)
       VALUES ($1, $2, $3, $4::jsonb, $5::jsonb, $6::jsonb, $7::jsonb, $8::jsonb, NOW())
       ON CONFLICT (user_id) DO UPDATE SET
         playtime_seconds = $2,
         stream_seconds = $3,
         games_played = $4::jsonb,
         hidden_badges = $5::jsonb,
         badge_order = $6::jsonb,
         seen_badges = $7::jsonb,
         unlocked_at_map = $8::jsonb,
         updated_at = NOW()`,
      [
        stats.userId,
        Math.max(0, Math.round(stats.playtimeSeconds)),
        Math.max(0, Math.round(stats.streamSeconds)),
        JSON.stringify(stats.gamesPlayed),
        JSON.stringify(stats.hiddenBadges),
        JSON.stringify(stats.badgeOrder),
        JSON.stringify(stats.seenBadges),
        JSON.stringify(stats.unlockedAtMap),
      ]
    );
  } catch {}
  await kvSet(`user_badge_stats_${stats.userId}`, stats).catch(() => {});
}

function diffMonthsAndParts(fromIso?: string | null): {
  totalMonths: number;
  years: number;
  remainderMonths: number;
  formattedDuration: string;
} {
  if (!fromIso) {
    return { totalMonths: 0, years: 0, remainderMonths: 0, formattedDuration: '0 months' };
  }
  const start = new Date(fromIso);
  if (Number.isNaN(start.getTime())) {
    return { totalMonths: 0, years: 0, remainderMonths: 0, formattedDuration: '0 months' };
  }
  const now = new Date();
  let months = (now.getUTCFullYear() - start.getUTCFullYear()) * 12 + (now.getUTCMonth() - start.getUTCMonth());
  if (now.getUTCDate() < start.getUTCDate()) {
    months -= 1;
  }
  months = Math.max(0, months);
  const years = Math.floor(months / 12);
  const remainderMonths = months % 12;
  const parts: string[] = [];
  if (years > 0) parts.push(`${years} ${years === 1 ? 'year' : 'years'}`);
  if (remainderMonths > 0 || years === 0) {
    parts.push(`${remainderMonths} ${remainderMonths === 1 ? 'month' : 'months'}`);
  }
  return { totalMonths: months, years, remainderMonths, formattedDuration: parts.join(', ') };
}

function addMonthsToIso(baseIso: string | null, monthsToAdd: number): string {
  const base = baseIso ? new Date(baseIso) : new Date();
  const safe = Number.isNaN(base.getTime()) ? new Date() : base;
  const target = new Date(safe.getTime());
  target.setUTCMonth(target.getUTCMonth() + monthsToAdd);
  return target.toISOString();
}

function computeRarityForTier(tierIndex: number, totalTiers: number): BadgeRarity {
  if (totalTiers <= 0) return 'common';
  const ratio = tierIndex / Math.max(1, totalTiers - 1);
  if (ratio >= 0.85) return 'legendary';
  if (ratio >= 0.6) return 'epic';
  if (ratio >= 0.35) return 'rare';
  if (ratio >= 0.15) return 'uncommon';
  return 'common';
}

function formatShortDate(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const mm = d.getMonth() + 1;
  const dd = d.getDate();
  const yy = String(d.getFullYear()).slice(-2);
  return `${mm}/${dd}/${yy}`;
}

async function fetchUserAccountMeta(userId: string): Promise<{
  createdAt: string | null;
  username: string | null;
  email: string | null;
  platformRole: string | null;
  verified: boolean;
}> {
  try {
    const rows = await dbQuery<any>(
      `SELECT u.created, u."platformRole", ui.email, ui.username, ui.verified
       FROM "user" u
       LEFT JOIN "user_identity" ui ON u."identityId" = ui.id
       WHERE u.id = $1 OR ui.id = $1
       ORDER BY CASE WHEN u.id = $1 THEN 0 ELSE 1 END
       LIMIT 1`,
      [userId]
    );
    if (rows[0]) {
      return {
        createdAt: rows[0].created ? new Date(rows[0].created).toISOString() : null,
        username: typeof rows[0].username === 'string' && rows[0].username.trim() ? rows[0].username.trim() : null,
        email: rows[0].email || null,
        platformRole: rows[0].platformRole || null,
        verified: Boolean(rows[0].verified),
      };
    }
  } catch (err: any) {
    if (err?.code === '42703') {
      try {
        const rows = await dbQuery<any>(
          `SELECT u.created, u."platformRole", ui.email, ui.verified
           FROM "user" u
           LEFT JOIN "user_identity" ui ON u."identityId" = ui.id
           WHERE u.id = $1 OR ui.id = $1
           ORDER BY CASE WHEN u.id = $1 THEN 0 ELSE 1 END
           LIMIT 1`,
          [userId]
        );
        if (rows[0]) {
          return {
            createdAt: rows[0].created ? new Date(rows[0].created).toISOString() : null,
            username: null,
            email: rows[0].email || null,
            platformRole: rows[0].platformRole || null,
            verified: Boolean(rows[0].verified),
          };
        }
      } catch {}
    }
  }

  try {
    const pRows = await dbQuery<any>(
      'SELECT created_at FROM anticeil_user_profiles WHERE user_id = $1 LIMIT 1',
      [userId]
    );
    if (pRows[0]?.created_at) {
      return {
        createdAt: new Date(pRows[0].created_at).toISOString(),
        username: null,
        email: null,
        platformRole: null,
        verified: false,
      };
    }
  } catch {}

  return {
    createdAt: null,
    username: null,
    email: null,
    platformRole: null,
    verified: false,
  };
}

async function fetchSubscriptionSummary(userId: string): Promise<{
  isEntitled: boolean;
  planId: string;
  months: number;
  firstSubscribedAt: string | null;
}> {
  await ensureBillingTables();
  let subRow: any = null;
  let settledCountMonths = 0;
  let earliestAt: string | null = null;

  try {
    const subRows = await dbQuery<any>(
      'SELECT plan_id, status, billing_cycle, renews_at, created_at FROM anticeil_user_subscriptions WHERE user_id = $1 LIMIT 1',
      [userId]
    );
    subRow = subRows[0] || null;
  } catch {
    subRow = await kvGet<any>(`user_subscription_${userId}`, null);
  }

  try {
    const txRows = await dbQuery<any>(
      `SELECT plan_id, description, created_at
       FROM anticeil_billing_transactions
       WHERE user_id = $1 AND status = 'settlement'
       ORDER BY created_at ASC`,
      [userId]
    );
    for (const tx of txRows) {
      const pid = String(tx.plan_id || '').toLowerCase();
      if (
        pid.includes('nectar') ||
        pid.includes('pollen') ||
        pid.includes('royal')
      ) {
        const isYear = pid.includes('1y') || String(tx.description || '').toLowerCase().includes('tahun');
        settledCountMonths += isYear ? 12 : 1;
        if (!earliestAt && tx.created_at) {
          earliestAt = new Date(tx.created_at).toISOString();
        }
      }
    }
  } catch {}

  const status = String(subRow?.status || '').toLowerCase();
  const renewsAt = subRow?.renews_at ?? subRow?.renewsAt;
  const renewMs = renewsAt ? new Date(renewsAt).getTime() : NaN;
  const planMeta = getSubscriptionPlanMeta(subRow?.plan_id ?? subRow?.planId);
  const entitled =
    planMeta.planId !== 'free' &&
    (status === 'active' || (status === 'canceled' && !Number.isNaN(renewMs) && renewMs > Date.now()));

  if (!earliestAt && entitled && (subRow?.created_at || subRow?.createdAt)) {
    earliestAt = new Date(subRow.created_at || subRow.createdAt).toISOString();
  }

  const elapsedMonths = earliestAt ? diffMonthsAndParts(earliestAt).totalMonths : 0;
  const months = entitled ? elapsedMonths : 0;

  return {
    isEntitled: entitled,
    planId: entitled ? planMeta.planId : 'free',
    months,
    firstSubscribedAt: earliestAt,
  };
}

async function fetchBoostSummary(userId: string): Promise<{
  activeCount: number;
  months: number;
  firstBoostAt: string | null;
}> {
  let activeCount = 0;
  let totalBoostDays = 0;
  let earliestAt: string | null = null;

  try {
    const rows = await dbQuery<any>(
      `SELECT boost_count, started_at, expires_at, expired_at, status
       FROM anticeil_community_boosters
       WHERE user_id = $1
       ORDER BY started_at ASC`,
      [userId]
    );
    const nowMs = Date.now();
    for (const r of rows) {
      const startMs = r.started_at ? new Date(r.started_at).getTime() : nowMs;
      if (!earliestAt && r.started_at) {
        earliestAt = new Date(r.started_at).toISOString();
      }
      const isActive =
        String(r.status || 'active') === 'active' &&
        (!r.expires_at || new Date(r.expires_at).getTime() > nowMs);
      const count = Math.max(1, Number(r.boost_count) || 1);
      if (isActive) {
        activeCount += count;
      }
      const endMs = isActive
        ? nowMs
        : r.expired_at
        ? new Date(r.expired_at).getTime()
        : r.expires_at
        ? Math.min(nowMs, new Date(r.expires_at).getTime())
        : nowMs;
      const elapsedDays = Math.max(0, (endMs - startMs) / (1000 * 60 * 60 * 24));
      totalBoostDays += elapsedDays;
    }
  } catch {}

  const computedMonths = Math.floor(totalBoostDays / 30);
  const effectiveMonths = activeCount > 0 ? Math.max(1, computedMonths) : computedMonths;

  return {
    activeCount,
    months: effectiveMonths,
    firstBoostAt: earliestAt,
  };
}

async function fetchGiftsSummary(userId: string): Promise<{
  sentCount: number;
  firstGiftAt: string | null;
}> {
  try {
    const rows = await dbQuery<any>(
      `SELECT created_at FROM anticeil_gifts WHERE sender_user_id = $1 ORDER BY created_at ASC`,
      [userId]
    );
    return {
      sentCount: rows.length,
      firstGiftAt: rows[0]?.created_at ? new Date(rows[0].created_at).toISOString() : null,
    };
  } catch {
    return { sentCount: 0, firstGiftAt: null };
  }
}

export async function getUserBadgesSummary(userId: string): Promise<UserBadgesSummary> {
  const cleanUserId = String(userId || '').trim();
  const [stored, account, sub, boost, gifts, claimedQuestsRaw, invRaw, gamesRaw, balRaw] = await Promise.all([
    loadStoredStats(cleanUserId),
    fetchUserAccountMeta(cleanUserId),
    fetchSubscriptionSummary(cleanUserId),
    fetchBoostSummary(cleanUserId),
    fetchGiftsSummary(cleanUserId),
    kvGet<any[]>(`community_quests_claimed_${cleanUserId}`, []),
    kvGet<any[]>(`community_shop_inventory_${cleanUserId}`, []),
    kvGet<any[]>(`community_games_${cleanUserId}`, []),
    loadUserDewBalance(cleanUserId),
  ]);

  const claimedQuests = Array.isArray(claimedQuestsRaw) ? claimedQuestsRaw : [];
  const inventory = Array.isArray(invRaw) ? invRaw : [];
  const registeredGames = Array.isArray(gamesRaw) ? gamesRaw : [];

  const gameSet = new Set<string>(stored.gamesPlayed.map((g) => g.trim().toLowerCase()).filter(Boolean));
  for (const g of registeredGames) {
    const name = String(g?.name || '').trim().toLowerCase();
    if (name) gameSet.add(name);
  }
  const uniqueGamesCount = gameSet.size;
  const playHours = Math.floor(stored.playtimeSeconds / 3600);
  const streamHours = Math.floor(stored.streamSeconds / 3600);
  const ageInfo = diffMonthsAndParts(account.createdAt);
  const firstDewPurchase = inventory.find((item) => {
    if (!item) return false;
    if (
      item.id === 'dew_apprentice_badge' ||
      item.id === 'orbs_apprentice_badge' ||
      item.category === 'profile_badge'
    ) {
      return true;
    }
    const txId = String(item.transactionId || '');
    if (txId.startsWith('GFT-') || item.paymentGateway === 'dew_gift') {
      return false;
    }
    if (txId.startsWith('dew_') || txId.startsWith('orb_')) {
      return true;
    }
    const dewPrice = Number(item.priceDew ?? item.priceOrbs ?? 0);
    return item.allowDew !== false && dewPrice > 0 && !item.paymentGateway;
  });
  const hasDewApprenticeItem = Boolean(firstDewPurchase);
  const dewBalance =
    typeof balRaw?.dew === 'number'
      ? balRaw.dew
      : typeof balRaw?.orbs === 'number'
      ? balRaw.orbs
      : 0;

  const hiddenSet = new Set(stored.hiddenBadges);
  const seenSet = new Set(stored.seenBadges);
  const unlockedAtMap = { ...stored.unlockedAtMap };
  let unlockedAtChanged = false;

  const evaluateMultiTierBadge = (
    def: BadgeDefinitionMeta,
    metricValue: number,
    options: {
      forceLocked?: boolean;
      unlockedSubtitle?: (tier: BadgeTierMeta) => string;
      deterministicUnlockedAt?: (tier: BadgeTierMeta) => string | null;
      formatRemaining?: (remaining: number) => string;
    } = {}
  ): EvaluatedUserBadge => {
    const unlockedTiers = options.forceLocked
      ? []
      : def.tiers.filter((t) => metricValue >= t.threshold);
    const isUnlocked = unlockedTiers.length > 0;
    const currentTier = isUnlocked ? unlockedTiers[unlockedTiers.length - 1] : null;
    const nextTier =
      def.tiers.find((t) => !isUnlocked ? true : t.tierIndex === (currentTier?.tierIndex ?? -1) + 1) ||
      null;

    const unlockKey = currentTier ? `${def.id}:${currentTier.id}` : def.id;
    let unlockedAt: string | null = null;
    if (isUnlocked && currentTier) {
      unlockedAt =
        options.deterministicUnlockedAt?.(currentTier) ||
        unlockedAtMap[unlockKey] ||
        null;
      if (!unlockedAt) {
        unlockedAt = new Date().toISOString();
        unlockedAtMap[unlockKey] = unlockedAt;
        unlockedAtChanged = true;
      } else if (!unlockedAtMap[unlockKey]) {
        unlockedAtMap[unlockKey] = unlockedAt;
        unlockedAtChanged = true;
      }
    }

    const nextThreshold = nextTier ? nextTier.threshold : null;
    const prevThreshold = currentTier ? currentTier.threshold : 0;
    const remaining = nextThreshold !== null ? Math.max(0, nextThreshold - metricValue) : 0;
    const span = nextThreshold !== null ? Math.max(1, nextThreshold - prevThreshold) : 1;
    const percent =
      nextThreshold !== null
        ? Math.min(100, Math.max(0, Math.round(((metricValue - prevThreshold) / span) * 100)))
        : 100;

    const remainingUnit = remaining === 1 ? def.unitSingular : def.unitPlural;
    const remainingLabel =
      nextThreshold !== null
        ? options.formatRemaining
          ? options.formatRemaining(remaining)
          : `${remaining} more ${remainingUnit}`
        : null;

    const rarity = currentTier
      ? computeRarityForTier(currentTier.tierIndex, def.tiers.length)
      : null;

    const unlockedDateShort = formatShortDate(unlockedAt);
    const defaultUnlockedSub = currentTier
      ? `${metricValue.toLocaleString()} ${metricValue === 1 ? def.unitSingular : def.unitPlural}${
          unlockedDateShort ? ` • Unlocked ${unlockedDateShort}` : ''
        }`
      : 'Not unlocked yet';

    const subtitle = isUnlocked
      ? options.unlockedSubtitle
        ? `${options.unlockedSubtitle(currentTier!)}${unlockedDateShort ? ` • Unlocked ${unlockedDateShort}` : ''}`
        : defaultUnlockedSub
      : 'Not unlocked yet';

    return {
      id: def.id,
      category: def.category,
      name: def.name,
      title: currentTier ? currentTier.name.toUpperCase() : def.defaultTitle,
      subtitle,
      unlocked: isUnlocked,
      visibleOnProfile: isUnlocked && !hiddenSet.has(def.id),
      isUnseen: !seenSet.has(isUnlocked && currentTier ? `${def.id}:${currentTier.id}` : def.id),
      rarity,
      unlockedAt,
      currentTierId: currentTier?.id || null,
      currentTierIndex: currentTier?.tierIndex ?? -1,
      currentTierColor: currentTier?.color || def.tiers[0]?.color || '#64748b',
      nextTierId: nextTier?.id || null,
      nextTierName: nextTier?.name || null,
      nextTierColor: nextTier?.color || null,
      description: def.description,
      lockedDescription: def.lockedDescription,
      actionType: def.actionType,
      actionLabel: def.actionLabel,
      progress: {
        currentValue: metricValue,
        nextThreshold,
        remaining,
        percent,
        remainingLabel,
      },
      tiers: def.tiers.map((t) => ({
        ...t,
        unlocked: !options.forceLocked && metricValue >= t.threshold,
      })),
    };
  };

  const evaluateSingleBadge = (
    def: BadgeDefinitionMeta,
    isUnlocked: boolean,
    metricValue: number,
    options: {
      subtitle: string;
      color: string;
      deterministicUnlockedAt?: string | null;
      target?: number;
    }
  ): EvaluatedUserBadge => {
    let unlockedAt: string | null = null;
    if (isUnlocked) {
      unlockedAt = options.deterministicUnlockedAt || unlockedAtMap[def.id] || null;
      if (!unlockedAt) {
        unlockedAt = new Date().toISOString();
        unlockedAtMap[def.id] = unlockedAt;
        unlockedAtChanged = true;
      } else if (!unlockedAtMap[def.id]) {
        unlockedAtMap[def.id] = unlockedAt;
        unlockedAtChanged = true;
      }
    }

    const target = options.target ?? 1;
    const remaining = isUnlocked ? 0 : Math.max(0, target - metricValue);
    return {
      id: def.id,
      category: def.category,
      name: def.name,
      title: def.defaultTitle,
      subtitle: isUnlocked ? options.subtitle : 'Not unlocked yet',
      unlocked: isUnlocked,
      visibleOnProfile: isUnlocked && !hiddenSet.has(def.id),
      isUnseen: !seenSet.has(def.id),
      rarity: isUnlocked ? def.rarity || null : null,
      unlockedAt,
      currentTierId: isUnlocked ? def.id : null,
      currentTierIndex: isUnlocked ? 0 : -1,
      currentTierColor: options.color,
      nextTierId: null,
      nextTierName: null,
      nextTierColor: null,
      description: def.description,
      lockedDescription: def.lockedDescription,
      actionType: def.actionType,
      actionLabel: def.actionLabel,
      progress: {
        currentValue: metricValue,
        nextThreshold: isUnlocked ? null : target,
        remaining,
        percent: isUnlocked ? 100 : Math.min(100, Math.round((metricValue / Math.max(1, target)) * 100)),
        remainingLabel: remaining > 0 ? `${remaining} ${def.unitSingular} needed` : null,
      },
      tiers: [],
    };
  };

  const evaluatedList: EvaluatedUserBadge[] = [];
  for (const def of BADGE_DEFINITIONS) {
    if (def.id === 'anticeil_staff') {
      const isStaff =
        env.isOfficialPlatformAdminEmail(account.email) ||
        String(account.platformRole || '').toUpperCase() === 'STAFF';
      if (!isStaff) continue;
      evaluatedList.push(
        evaluateSingleBadge(def, true, 1, {
          subtitle: `Anticeil Team • ${formatShortDate(account.createdAt) || 'Verified'}`,
          color: '#38bdf8',
          deterministicUnlockedAt: account.createdAt,
        })
      );
    } else if (def.id === 'game_hours') {
      evaluatedList.push(evaluateMultiTierBadge(def, playHours));
    } else if (def.id === 'stream_hours') {
      evaluatedList.push(evaluateMultiTierBadge(def, streamHours));
    } else if (def.id === 'account_age') {
      evaluatedList.push(
        evaluateMultiTierBadge(def, ageInfo.totalMonths, {
          unlockedSubtitle: () => ageInfo.formattedDuration,
          deterministicUnlockedAt: (tier) => addMonthsToIso(account.createdAt, tier.threshold),
          formatRemaining: (rem) => `${rem} more ${rem === 1 ? 'month' : 'months'}`,
        })
      );
    } else if (def.id === 'legacy_account') {
      const hasHandle = Boolean(account.username);
      const unlockedDate = formatShortDate(account.createdAt);
      evaluatedList.push(
        evaluateSingleBadge(def, hasHandle, hasHandle ? 1 : 0, {
          subtitle: account.username
            ? `@${account.username} • ${unlockedDate ? `Unlocked ${unlockedDate}` : 'iykyk'}`
            : 'Unlocked',
          color: '#10b981',
          deterministicUnlockedAt: account.createdAt,
        })
      );
    } else if (def.id === 'quest_champion') {
      const count = claimedQuests.length;
      const badge = evaluateSingleBadge(def, count >= 1, count, {
        subtitle: `${count} ${count === 1 ? 'quest' : 'quests'} completed`,
        color: '#818cf8',
      });
      evaluatedList.push(badge);
    } else if (def.id === 'nectar_subscriber') {
      const evaluated = evaluateMultiTierBadge(def, sub.months, {
        forceLocked: !sub.isEntitled,
        unlockedSubtitle: (tier) =>
          tier.threshold === 0
            ? `${getSubscriptionPlanMeta(sub.planId).planName}`
            : `${sub.months} ${sub.months === 1 ? 'month' : 'months'} subscribed`,
        deterministicUnlockedAt: () => sub.firstSubscribedAt,
        formatRemaining: (rem) => `${rem} more ${rem === 1 ? 'month' : 'months'}`,
      });
      if (sub.isEntitled) {
        if (sub.planId === 'royal_enterprise') {
          evaluated.name = 'Sovereign Crown';
          evaluated.title = 'SOVEREIGN CROWN 👑';
          evaluated.currentTierColor = '#f59e0b';
        } else if (sub.planId === 'nectar_basic') {
          evaluated.name = 'Pollen Tier';
          evaluated.title = 'POLLEN 🌼';
          evaluated.currentTierColor = '#facc15';
        }
      }
      evaluatedList.push(evaluated);
    } else if (def.id === 'colony_boosting') {
      evaluatedList.push(
        evaluateMultiTierBadge(def, boost.months, {
          forceLocked: boost.activeCount <= 0 && boost.months <= 0,
          unlockedSubtitle: () =>
            `${boost.months} ${boost.months === 1 ? 'month' : 'months'} boosting`,
          deterministicUnlockedAt: () => boost.firstBoostAt,
          formatRemaining: (rem) => `${rem} more ${rem === 1 ? 'month' : 'months'}`,
        })
      );
    } else if (def.id === 'dew_apprentice') {
      const dateStr = formatShortDate(firstDewPurchase?.purchasedAt || null);
      evaluatedList.push(
        evaluateSingleBadge(def, hasDewApprenticeItem, hasDewApprenticeItem ? 1 : 0, {
          subtitle: dateStr ? `Dew Shop • Unlocked ${dateStr}` : 'Unlocked on 1st Dew Purchase',
          color: '#a855f7',
          deterministicUnlockedAt: firstDewPurchase?.purchasedAt || null,
        })
      );
    } else if (def.id === 'gifting') {
      evaluatedList.push(
        evaluateMultiTierBadge(def, gifts.sentCount, {
          unlockedSubtitle: () =>
            `${gifts.sentCount} ${gifts.sentCount === 1 ? 'gift' : 'gifts'} sent`,
          deterministicUnlockedAt: (tier) => (tier.tierIndex === 0 ? gifts.firstGiftAt : null),
          formatRemaining: (rem) => `${rem} more ${rem === 1 ? 'gift' : 'gifts'}`,
        })
      );
    } else if (def.id === 'game_variety') {
      evaluatedList.push(
        evaluateMultiTierBadge(def, uniqueGamesCount, {
          unlockedSubtitle: () =>
            `${uniqueGamesCount} ${uniqueGamesCount === 1 ? 'game' : 'games'} played`,
          formatRemaining: (rem) => `${rem} more ${rem === 1 ? 'game' : 'games'}`,
        })
      );
    }
  }

  if (unlockedAtChanged && cleanUserId && cleanUserId !== 'default-user' && cleanUserId !== 'me') {
    await saveStoredStats({
      ...stored,
      unlockedAtMap,
    }).catch(() => {});
  }

  // Sort unlocked badges according to user's saved badgeOrder (then natural order)
  const orderMap = new Map<string, number>();
  stored.badgeOrder.forEach((id, idx) => orderMap.set(id, idx));
  evaluatedList.sort((a, b) => {
    if (a.unlocked !== b.unlocked) return a.unlocked ? -1 : 1;
    const idxA = orderMap.has(a.id) ? orderMap.get(a.id)! : 999;
    const idxB = orderMap.has(b.id) ? orderMap.get(b.id)! : 999;
    return idxA - idxB;
  });

  const unlockedCount = evaluatedList.filter((b) => b.unlocked).length;
  const unseenCount = evaluatedList.filter((b) => b.isUnseen).length;

  return {
    userId: cleanUserId,
    badges: evaluatedList,
    unlockedCount,
    unseenCount,
    dewBalance,
    stats: {
      accountCreatedAt: account.createdAt,
      accountAgeMonths: ageInfo.totalMonths,
      playtimeSeconds: stored.playtimeSeconds,
      streamSeconds: stored.streamSeconds,
      uniqueGamesCount,
      giftsSentCount: gifts.sentCount,
      questsClaimedCount: claimedQuests.length,
      activeBoostsCount: boost.activeCount,
      boostMonths: boost.months,
      subscriptionMonths: sub.months,
      hasDewApprenticeItem,
      hiddenBadges: stored.hiddenBadges,
      badgeOrder: stored.badgeOrder,
    },
  };
}

export async function updateBadgePreferences(
  userId: string,
  prefs: { hiddenBadges?: string[]; badgeOrder?: string[] }
): Promise<UserBadgesSummary> {
  const stored = await loadStoredStats(userId);
  const nextHidden = Array.isArray(prefs.hiddenBadges)
    ? Array.from(new Set(prefs.hiddenBadges.filter((id) => VALID_BADGE_IDS.has(id))))
    : stored.hiddenBadges;
  const nextOrder = Array.isArray(prefs.badgeOrder)
    ? Array.from(new Set(prefs.badgeOrder.filter((id) => VALID_BADGE_IDS.has(id))))
    : stored.badgeOrder;

  await saveStoredStats({
    ...stored,
    hiddenBadges: nextHidden,
    badgeOrder: nextOrder,
  });
  return getUserBadgesSummary(userId);
}

export async function markBadgesSeen(
  userId: string,
  badgeKeys: string[]
): Promise<UserBadgesSummary> {
  const stored = await loadStoredStats(userId);
  const seenSet = new Set(stored.seenBadges);
  for (const key of badgeKeys) {
    if (typeof key === 'string' && key.trim()) {
      seenSet.add(key.trim());
    }
  }
  await saveStoredStats({
    ...stored,
    seenBadges: Array.from(seenSet),
  });
  return getUserBadgesSummary(userId);
}

export async function recordBadgeTelemetry(
  userId: string,
  payload: {
    kind: 'game' | 'stream';
    deltaSeconds?: number;
    gameName?: string;
    appId?: string;
  }
): Promise<UserBadgesSummary> {
  const stored = await loadStoredStats(userId);
  const clampedDelta = Math.max(0, Math.min(300, Math.round(Number(payload.deltaSeconds) || 0)));

  let playtimeSeconds = stored.playtimeSeconds;
  let streamSeconds = stored.streamSeconds;
  const gamesSet = new Set<string>(stored.gamesPlayed);

  if (payload.kind === 'game') {
    playtimeSeconds += clampedDelta;
    const rawGame = String(payload.gameName || payload.appId || '').trim().toLowerCase();
    if (rawGame) {
      gamesSet.add(rawGame);
    }
  } else if (payload.kind === 'stream') {
    streamSeconds += clampedDelta;
  }

  await saveStoredStats({
    ...stored,
    playtimeSeconds,
    streamSeconds,
    gamesPlayed: Array.from(gamesSet).slice(0, 200),
  });

  return getUserBadgesSummary(userId);
}
