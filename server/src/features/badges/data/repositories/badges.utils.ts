import { env } from '../../../../core/config/env';
import { dbQuery, kvGet, kvSet } from '../../../../core/infrastructure/db';
import { ensureBillingTables, getSubscriptionPlanMeta, loadUserDewBalance } from '../../../billing/data/repositories/order.service';
import { BadgeRarity, StoredBadgeStats } from './badges.definitions';
import { ensureBadgesSchema } from './badges.schema';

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

export async function loadStoredStats(userId: string): Promise<StoredBadgeStats> {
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

export async function saveStoredStats(stats: StoredBadgeStats): Promise<void> {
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

export function diffMonthsAndParts(fromIso?: string | null): {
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

export function addMonthsToIso(baseIso: string | null, monthsToAdd: number): string {
  const base = baseIso ? new Date(baseIso) : new Date();
  const safe = Number.isNaN(base.getTime()) ? new Date() : base;
  const target = new Date(safe.getTime());
  target.setUTCMonth(target.getUTCMonth() + monthsToAdd);
  return target.toISOString();
}

export function computeRarityForTier(tierIndex: number, totalTiers: number): BadgeRarity {
  if (totalTiers <= 0) return 'common';
  const ratio = tierIndex / Math.max(1, totalTiers - 1);
  if (ratio >= 0.85) return 'legendary';
  if (ratio >= 0.6) return 'epic';
  if (ratio >= 0.35) return 'rare';
  if (ratio >= 0.15) return 'uncommon';
  return 'common';
}

export function formatShortDate(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const mm = d.getMonth() + 1;
  const dd = d.getDate();
  const yy = String(d.getFullYear()).slice(-2);
  return `${mm}/${dd}/${yy}`;
}
