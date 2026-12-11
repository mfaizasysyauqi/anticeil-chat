import { env } from '../../../../core/config/env';
import { dbQuery, kvGet, kvSet } from '../../../../core/infrastructure/db';
import { ensureBillingTables, getSubscriptionPlanMeta, loadUserDewBalance } from '../../../billing/data/repositories/order.service';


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
