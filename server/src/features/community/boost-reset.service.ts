import { dbQuery } from '../../infrastructure/db';

export type BoostGrantSource = 'manual' | 'subscription' | 'purchase' | 'gift' | 'legacy';
export type BoostGrantStatus = 'active' | 'expired' | 'revoked';

export interface BoostLedgerRecord {
  id: string;
  hubId: string;
  userId: string;
  boostCount: number;
  startedAt: string;
  expiresAt: string;
  status: BoostGrantStatus;
  source: BoostGrantSource;
  expiredAt?: string | null;
}

export interface BoostScheduleTranche {
  startedAt: string;
  expiresAt: string;
  billingDayOfMonth: number;
  boostCount: number;
  source: string;
  projectedRemainingAfterThisReset: number;
  projectedTierAfterThisReset: number;
  isolatedRemainingIfExpired: number;
  isolatedTierIfExpired: number;
}

export interface BoostEvaluationResult {
  activeRecords: BoostLedgerRecord[];
  newlyExpiredRecords: BoostLedgerRecord[];
  activeBoostsCount: number;
  activeBoostTier: number;
  nextResetAt: string | null;
  schedule: BoostScheduleTranche[];
}

export interface HubBoostStatusSummary {
  hubId: string;
  boostsCount: number;
  boostTier: number;
  nextResetAt: string | null;
  activeBoosts: BoostLedgerRecord[];
  schedule: BoostScheduleTranche[];
}

export function computeBoostTier(boostsCount: number): number {
  const count = Math.max(0, Number(boostsCount) || 0);
  if (count >= 14) return 3;
  if (count >= 7) return 2;
  if (count >= 2) return 1;
  return 0;
}

function daysInUTCMonth(year: number, zeroBasedMonth: number): number {
  return new Date(Date.UTC(year, zeroBasedMonth + 1, 0)).getUTCDate();
}

/**
 * Adds whole calendar months in UTC while preserving the original billing day
 * (e.g. Nov 15 -> Dec 15, Nov 20 -> Dec 20) and clamping shorter months
 * (e.g. Jan 31 -> Feb 28/29 instead of overflowing into March).
 */
export function addCalendarMonthsUTC(from: Date | string, months = 1): Date {
  const base = from instanceof Date ? new Date(from.getTime()) : new Date(from);
  if (Number.isNaN(base.getTime())) {
    return addCalendarMonthsUTC(new Date(), months);
  }
  const origDay = base.getUTCDate();
  const totalMonths = base.getUTCFullYear() * 12 + base.getUTCMonth() + months;
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonth = ((totalMonths % 12) + 12) % 12;
  const maxDay = daysInUTCMonth(targetYear, targetMonth);
  const clampedDay = Math.min(origDay, maxDay);

  return new Date(
    Date.UTC(
      targetYear,
      targetMonth,
      clampedDay,
      base.getUTCHours(),
      base.getUTCMinutes(),
      base.getUTCSeconds(),
      base.getUTCMilliseconds()
    )
  );
}

/**
 * Pure evaluation of active vs expired colony boost grants at a point in time,
 * producing both updated totals/tier and a chronological per-anniversary reset schedule.
 */
export function evaluateBoostReset(
  records: BoostLedgerRecord[],
  nowInput: Date | string = new Date()
): BoostEvaluationResult {
  const now = nowInput instanceof Date ? nowInput : new Date(nowInput);
  const nowMs = now.getTime();
  const nowIso = now.toISOString();

  const activeRecords: BoostLedgerRecord[] = [];
  const newlyExpiredRecords: BoostLedgerRecord[] = [];

  for (const rec of records || []) {
    if (!rec) continue;
    const count = Math.max(1, Number(rec.boostCount) || 1);
    const expMs = rec.expiresAt ? new Date(rec.expiresAt).getTime() : NaN;
    if (rec.status === 'active') {
      if (!Number.isNaN(expMs) && expMs <= nowMs) {
        newlyExpiredRecords.push({
          ...rec,
          boostCount: count,
          status: 'expired',
          expiredAt: rec.expiredAt || nowIso,
        });
      } else {
        activeRecords.push({
          ...rec,
          boostCount: count,
        });
      }
    }
  }

  activeRecords.sort((a, b) => {
    const aMs = new Date(a.expiresAt).getTime();
    const bMs = new Date(b.expiresAt).getTime();
    return (Number.isNaN(aMs) ? Number.MAX_SAFE_INTEGER : aMs) -
      (Number.isNaN(bMs) ? Number.MAX_SAFE_INTEGER : bMs);
  });

  const activeBoostsCount = activeRecords.reduce((sum, r) => sum + r.boostCount, 0);
  const activeBoostTier = computeBoostTier(activeBoostsCount);

  // Group active grants by expiresAt instant (or calendar tranche) so boosts with the
  // same billing reset moment (e.g. Level 1 on the 15th vs Level 2 on the 20th) aggregate cleanly.
  const trancheMap = new Map<
    string,
    {
      startedAt: string;
      expiresAt: string;
      billingDayOfMonth: number;
      boostCount: number;
      source: string;
    }
  >();

  for (const rec of activeRecords) {
    const expDate = new Date(rec.expiresAt);
    const startDate = new Date(rec.startedAt);
    const key = Number.isNaN(expDate.getTime()) ? rec.id : expDate.toISOString();
    const existing = trancheMap.get(key);
    if (existing) {
      existing.boostCount += rec.boostCount;
    } else {
      trancheMap.set(key, {
        startedAt: Number.isNaN(startDate.getTime()) ? rec.startedAt : startDate.toISOString(),
        expiresAt: Number.isNaN(expDate.getTime()) ? rec.expiresAt : expDate.toISOString(),
        billingDayOfMonth: Number.isNaN(expDate.getTime()) ? 1 : expDate.getUTCDate(),
        boostCount: rec.boostCount,
        source: rec.source,
      });
    }
  }

  let runningRemaining = activeBoostsCount;
  const schedule: BoostScheduleTranche[] = [];
  for (const tranche of trancheMap.values()) {
    runningRemaining = Math.max(0, runningRemaining - tranche.boostCount);
    const isolatedRemaining = Math.max(0, activeBoostsCount - tranche.boostCount);
    schedule.push({
      startedAt: tranche.startedAt,
      expiresAt: tranche.expiresAt,
      billingDayOfMonth: tranche.billingDayOfMonth,
      boostCount: tranche.boostCount,
      source: tranche.source,
      projectedRemainingAfterThisReset: runningRemaining,
      projectedTierAfterThisReset: computeBoostTier(runningRemaining),
      isolatedRemainingIfExpired: isolatedRemaining,
      isolatedTierIfExpired: computeBoostTier(isolatedRemaining),
    });
  }

  return {
    activeRecords,
    newlyExpiredRecords,
    activeBoostsCount,
    activeBoostTier,
    nextResetAt: schedule[0]?.expiresAt ?? null,
    schedule,
  };
}

let schemaPromise: Promise<void> | null = null;
let lastGlobalSweepAt = 0;

export async function ensureBoostLedgerSchema(): Promise<void> {
  if (schemaPromise) return schemaPromise;
  schemaPromise = (async () => {
    await dbQuery(`
      CREATE TABLE IF NOT EXISTS anticeil_community_boosters (
        id VARCHAR(128) PRIMARY KEY,
        hub_id VARCHAR(128) NOT NULL,
        user_id VARCHAR(128) NOT NULL,
        boost_count INT NOT NULL DEFAULT 1,
        started_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
        expires_at TIMESTAMP WITH TIME ZONE,
        status VARCHAR(32) NOT NULL DEFAULT 'active',
        expired_at TIMESTAMP WITH TIME ZONE,
        source VARCHAR(32) NOT NULL DEFAULT 'manual',
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      );
      ALTER TABLE anticeil_community_boosters ADD COLUMN IF NOT EXISTS boost_count INT NOT NULL DEFAULT 1;
      ALTER TABLE anticeil_community_boosters ADD COLUMN IF NOT EXISTS started_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW();
      ALTER TABLE anticeil_community_boosters ADD COLUMN IF NOT EXISTS expires_at TIMESTAMP WITH TIME ZONE;
      ALTER TABLE anticeil_community_boosters ADD COLUMN IF NOT EXISTS status VARCHAR(32) NOT NULL DEFAULT 'active';
      ALTER TABLE anticeil_community_boosters ADD COLUMN IF NOT EXISTS expired_at TIMESTAMP WITH TIME ZONE;
      ALTER TABLE anticeil_community_boosters ADD COLUMN IF NOT EXISTS source VARCHAR(32) NOT NULL DEFAULT 'manual';
      CREATE INDEX IF NOT EXISTS idx_acb_hub_status_exp
        ON anticeil_community_boosters (hub_id, status, expires_at);
      CREATE INDEX IF NOT EXISTS idx_acb_status_exp
        ON anticeil_community_boosters (status, expires_at)
        WHERE status = 'active';
    `);

    // Backfill historical booster rows that predate monthly expiration tracking
    await dbQuery(`
      UPDATE anticeil_community_boosters
      SET started_at = COALESCE(started_at, created_at, NOW()),
          expires_at = COALESCE(started_at, created_at, NOW()) + INTERVAL '1 month',
          status = COALESCE(status, 'active'),
          boost_count = GREATEST(1, COALESCE(boost_count, 1))
      WHERE expires_at IS NULL
    `).catch(() => {});

    // Backfill any hubs that currently carry boosts_count without matching active booster ledger rows
    await dbQuery(`
      INSERT INTO anticeil_community_boosters (
        id, hub_id, user_id, boost_count, started_at, expires_at, status, source, created_at
      )
      SELECT
        'bst_legacy_' || h.id,
        h.id,
        COALESCE(h.owner_id, 'system'),
        GREATEST(0, COALESCE(h.boosts_count, 0) - COALESCE(b.active_sum, 0)),
        COALESCE(h.updated_at, h.created_at, NOW()),
        COALESCE(h.updated_at, h.created_at, NOW()) + INTERVAL '1 month',
        'active',
        'legacy',
        COALESCE(h.updated_at, h.created_at, NOW())
      FROM anticeil_community_hubs h
      LEFT JOIN (
        SELECT hub_id, SUM(GREATEST(1, COALESCE(boost_count, 1)))::int AS active_sum
        FROM anticeil_community_boosters
        WHERE COALESCE(status, 'active') = 'active'
        GROUP BY hub_id
      ) b ON b.hub_id = h.id
      WHERE h.id != 'anticeil'
        AND COALESCE(h.boosts_count, 0) > COALESCE(b.active_sum, 0)
      ON CONFLICT (id) DO NOTHING
    `).catch(() => {});
  })().catch((err) => {
    schemaPromise = null;
    throw err;
  });
  return schemaPromise;
}

function mapBoosterRow(r: any): BoostLedgerRecord {
  const startedAtDate = r.started_at ? new Date(r.started_at) : r.created_at ? new Date(r.created_at) : new Date();
  const expiresAtDate = r.expires_at ? new Date(r.expires_at) : addCalendarMonthsUTC(startedAtDate, 1);
  return {
    id: String(r.id),
    hubId: String(r.hub_id),
    userId: String(r.user_id),
    boostCount: Math.max(1, Number(r.boost_count ?? 1)),
    startedAt: startedAtDate.toISOString(),
    expiresAt: expiresAtDate.toISOString(),
    status: (r.status || 'active') as BoostGrantStatus,
    source: (r.source || 'manual') as BoostGrantSource,
    expiredAt: r.expired_at ? new Date(r.expired_at).toISOString() : null,
  };
}

export async function recomputeHubBoostSummary(
  hubId: string,
  nowInput: Date | string = new Date()
): Promise<{
  hubId: string;
  boostsCount: number;
  boostTier: number;
  previousCount: number;
  previousTier: number;
  nextResetAt: string | null;
  activeBoosts: BoostLedgerRecord[];
  schedule: BoostScheduleTranche[];
}> {
  const now = nowInput instanceof Date ? nowInput : new Date(nowInput);
  const hubRows = await dbQuery<{ boosts_count: number; boost_tier: number }>(
    'SELECT boosts_count, boost_tier FROM anticeil_community_hubs WHERE id = $1 LIMIT 1',
    [hubId]
  );
  const previousCount = Number(hubRows[0]?.boosts_count || 0);
  const previousTier = Number(hubRows[0]?.boost_tier || 0);

  const activeRows = await dbQuery<any>(
    `SELECT * FROM anticeil_community_boosters
     WHERE hub_id = $1 AND COALESCE(status, 'active') = 'active'
     ORDER BY expires_at ASC, started_at ASC`,
    [hubId]
  );
  const evaluated = evaluateBoostReset(activeRows.map(mapBoosterRow), now);

  if (previousCount !== evaluated.activeBoostsCount || previousTier !== evaluated.activeBoostTier) {
    await dbQuery(
      'UPDATE anticeil_community_hubs SET boosts_count = $1, boost_tier = $2, updated_at = NOW() WHERE id = $3',
      [evaluated.activeBoostsCount, evaluated.activeBoostTier, hubId]
    );
  }

  return {
    hubId,
    boostsCount: evaluated.activeBoostsCount,
    boostTier: evaluated.activeBoostTier,
    previousCount,
    previousTier,
    nextResetAt: evaluated.nextResetAt,
    activeBoosts: evaluated.activeRecords,
    schedule: evaluated.schedule,
  };
}

export async function recordBoostGrant(input: {
  hubId: string;
  userId: string;
  count?: number;
  startedAt?: Date | string;
  expiresAt?: Date | string;
  source?: BoostGrantSource;
}): Promise<HubBoostStatusSummary & { grantedRecord: BoostLedgerRecord }> {
  await ensureBoostLedgerSchema();

  const count = Math.max(1, Number(input.count) || 1);
  const startedDate = input.startedAt ? new Date(input.startedAt) : new Date();
  const expiresDate = input.expiresAt
    ? new Date(input.expiresAt)
    : addCalendarMonthsUTC(startedDate, 1);
  const grantId = `bst_${input.hubId}_${input.userId}_${Date.now()}_${Math.random()
    .toString(36)
    .slice(2, 6)}`;
  const source: BoostGrantSource = input.source || 'manual';

  await dbQuery(
    `INSERT INTO anticeil_community_boosters
       (id, hub_id, user_id, boost_count, started_at, expires_at, status, source, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, 'active', $7, $5)`,
    [
      grantId,
      input.hubId,
      input.userId,
      count,
      startedDate.toISOString(),
      expiresDate.toISOString(),
      source,
    ]
  );

  const summary = await recomputeHubBoostSummary(input.hubId, startedDate);
  return {
    hubId: summary.hubId,
    boostsCount: summary.boostsCount,
    boostTier: summary.boostTier,
    nextResetAt: summary.nextResetAt,
    activeBoosts: summary.activeBoosts,
    schedule: summary.schedule,
    grantedRecord: {
      id: grantId,
      hubId: input.hubId,
      userId: input.userId,
      boostCount: count,
      startedAt: startedDate.toISOString(),
      expiresAt: expiresDate.toISOString(),
      status: 'active',
      source,
    },
  };
}

export async function syncExpiredColonyBoosts(options?: {
  hubId?: string;
  now?: Date | string;
  io?: any;
  onTierChanged?: (hubId: string, previousTier: number, nextTier: number) => Promise<void> | void;
}): Promise<{
  expiredGrantCount: number;
  expiredBoostCount: number;
  affectedHubs: Array<{
    hubId: string;
    previousCount: number;
    previousTier: number;
    boostsCount: number;
    boostTier: number;
  }>;
}> {
  await ensureBoostLedgerSchema();
  const now = options?.now ? new Date(options.now) : new Date();
  const nowIso = now.toISOString();

  const expiredRows = options?.hubId
    ? await dbQuery<any>(
        `UPDATE anticeil_community_boosters
         SET status = 'expired', expired_at = COALESCE(expired_at, $1)
         WHERE hub_id = $2
           AND COALESCE(status, 'active') = 'active'
           AND expires_at IS NOT NULL
           AND expires_at <= $1
         RETURNING id, hub_id, user_id, boost_count, started_at, expires_at`,
        [nowIso, options.hubId]
      )
    : await dbQuery<any>(
        `UPDATE anticeil_community_boosters
         SET status = 'expired', expired_at = COALESCE(expired_at, $1)
         WHERE COALESCE(status, 'active') = 'active'
           AND expires_at IS NOT NULL
           AND expires_at <= $1
         RETURNING id, hub_id, user_id, boost_count, started_at, expires_at`,
        [nowIso]
      );

  const hubIds = new Set<string>(expiredRows.map((r) => String(r.hub_id)));
  if (options?.hubId) {
    hubIds.add(options.hubId);
  }

  const affectedHubs: Array<{
    hubId: string;
    previousCount: number;
    previousTier: number;
    boostsCount: number;
    boostTier: number;
  }> = [];

  for (const hubId of hubIds) {
    const expiredForHub = expiredRows
      .filter((r) => String(r.hub_id) === hubId)
      .reduce((acc, r) => acc + Math.max(1, Number(r.boost_count ?? 1)), 0);

    const summary = await recomputeHubBoostSummary(hubId, now);
    const changed =
      summary.previousCount !== summary.boostsCount ||
      summary.previousTier !== summary.boostTier;

    if (changed || expiredForHub > 0) {
      affectedHubs.push({
        hubId,
        previousCount: summary.previousCount,
        previousTier: summary.previousTier,
        boostsCount: summary.boostsCount,
        boostTier: summary.boostTier,
      });
    }

    if (changed) {
      const logId = `aud_bst_exp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      await dbQuery(
        `INSERT INTO anticeil_community_audit_log (id, hub_id, action, actor_name, target_name, details, created_at)
         VALUES ($1, $2, 'SERVER_BOOST_EXPIRED', 'Sistem', $3, $4, NOW())`,
        [
          logId,
          hubId,
          `Level ${summary.previousTier} -> Level ${summary.boostTier}`,
          JSON.stringify({
            previousCount: summary.previousCount,
            newCount: summary.boostsCount,
            previousTier: summary.previousTier,
            newTier: summary.boostTier,
            expiredBoosts: expiredForHub,
          }),
        ]
      ).catch(() => {});

      if (options?.io) {
        options.io.emit('COMMUNITY_SERVER_BOOSTED', {
          id: hubId,
          boostsCount: summary.boostsCount,
          boostTier: summary.boostTier,
          previousTier: summary.previousTier,
          expiredCount: expiredForHub,
          reason: 'monthly_reset',
        });
      }

      if (summary.previousTier !== summary.boostTier && options?.onTierChanged) {
        await Promise.resolve(
          options.onTierChanged(hubId, summary.previousTier, summary.boostTier)
        ).catch(() => {});
      }
    }
  }

  return {
    expiredGrantCount: expiredRows.length,
    expiredBoostCount: expiredRows.reduce(
      (sum, r) => sum + Math.max(1, Number(r.boost_count ?? 1)),
      0
    ),
    affectedHubs,
  };
}

export async function maybeSyncExpiredBoostsThrottled(options?: {
  io?: any;
  minIntervalMs?: number;
  onTierChanged?: (hubId: string, previousTier: number, nextTier: number) => Promise<void> | void;
}): Promise<void> {
  const interval = options?.minIntervalMs ?? 30_000;
  const nowMs = Date.now();
  if (nowMs - lastGlobalSweepAt < interval) return;
  lastGlobalSweepAt = nowMs;
  try {
    await syncExpiredColonyBoosts({
      io: options?.io,
      now: new Date(nowMs),
      onTierChanged: options?.onTierChanged,
    });
  } catch {
    // Allow retry soon if DB query failed transiently
    lastGlobalSweepAt = 0;
  }
}

export async function getColonyBoostStatus(
  hubId: string,
  options?: { now?: Date | string; io?: any }
): Promise<HubBoostStatusSummary> {
  const now = options?.now ? new Date(options.now) : new Date();
  await syncExpiredColonyBoosts({ hubId, now, io: options?.io });
  const summary = await recomputeHubBoostSummary(hubId, now);
  return {
    hubId: summary.hubId,
    boostsCount: summary.boostsCount,
    boostTier: summary.boostTier,
    nextResetAt: summary.nextResetAt,
    activeBoosts: summary.activeBoosts,
    schedule: summary.schedule,
  };
}
