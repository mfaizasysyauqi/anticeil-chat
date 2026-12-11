import { env } from '../../../../core/config/env';
import { dbQuery, kvGet, kvSet } from '../../../../core/infrastructure/db';
import { ensureBillingTables, getSubscriptionPlanMeta, loadUserDewBalance } from '../../../billing/data/repositories/order.service';
import { UserBadgesSummary, VALID_BADGE_IDS } from './badges.definitions';
import { getUserBadgesSummary } from './badges.summary';
import { loadStoredStats, saveStoredStats } from './badges.utils';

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
