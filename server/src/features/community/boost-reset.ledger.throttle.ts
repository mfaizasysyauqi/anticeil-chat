import type { HubBoostStatusSummary } from './boost-reset.schedule';
import { getLastGlobalSweepAt, setLastGlobalSweepAt } from './boost-reset.ledger.state';
import { recomputeHubBoostSummary } from './boost-reset.ledger.summary';
import { syncExpiredColonyBoosts } from './boost-reset.ledger.sync';

export async function maybeSyncExpiredBoostsThrottled(options?: {
  io?: any;
  minIntervalMs?: number;
  onTierChanged?: (hubId: string, previousTier: number, nextTier: number) => Promise<void> | void;
}): Promise<void> {
  const interval = options?.minIntervalMs ?? 30_000;
  const nowMs = Date.now();
  if (nowMs - getLastGlobalSweepAt() < interval) return;
  setLastGlobalSweepAt(nowMs);
  try {
    await syncExpiredColonyBoosts({
      io: options?.io,
      now: new Date(nowMs),
      onTierChanged: options?.onTierChanged,
    });
  } catch {
    // Allow retry soon if DB query failed transiently
    setLastGlobalSweepAt(0);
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
