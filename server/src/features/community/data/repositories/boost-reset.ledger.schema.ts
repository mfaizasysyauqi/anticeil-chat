import { dbQuery } from '../../../../core/infrastructure/db';
import { getBoostSchemaPromise, setBoostSchemaPromise } from './boost-reset.ledger.state';

export async function ensureBoostLedgerSchema(): Promise<void> {
  const existing = getBoostSchemaPromise();
  if (existing) return existing;
  const schemaPromise = (async () => {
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
    setBoostSchemaPromise(null);
    throw err;
  });
  setBoostSchemaPromise(schemaPromise);
  return schemaPromise;
}
