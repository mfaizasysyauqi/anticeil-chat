import { dbQuery } from '../../../../core/infrastructure/db';
import { ensureBoostLedgerSchema } from './boost-reset.ledger.schema';
import { recomputeHubBoostSummary } from './boost-reset.ledger.summary';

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
