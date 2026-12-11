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
