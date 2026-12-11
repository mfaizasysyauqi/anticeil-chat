import { dbQuery } from '../../../../core/infrastructure/db';
import { addCalendarMonthsUTC } from '../../domain/usecases/add-calendar-months-utc';
import { type BoostGrantSource, type BoostLedgerRecord, type HubBoostStatusSummary } from './boost-reset.schedule';
import { ensureBoostLedgerSchema } from './boost-reset.ledger.schema';
import { recomputeHubBoostSummary } from './boost-reset.ledger.summary';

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
