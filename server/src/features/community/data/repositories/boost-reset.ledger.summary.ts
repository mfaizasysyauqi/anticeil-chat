import { dbQuery } from '../../../../core/infrastructure/db';
import { evaluateBoostReset, type BoostLedgerRecord, type BoostScheduleTranche } from './boost-reset.schedule';
import { mapBoosterRow } from './boost-reset.ledger.mapping';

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
