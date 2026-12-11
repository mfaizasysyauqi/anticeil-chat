import { dbQuery } from '../../../../core/infrastructure/db';
import { syncExpiredColonyBoosts } from '../../../community/data/repositories/boost-reset.service';
import { PERSONAL_PAID_PLANS } from './retention.constants';

let retentionTableReady = false;

export async function ensureMediaRetentionTable(): Promise<void> {
  if (retentionTableReady) return;
  await dbQuery(`
    CREATE TABLE IF NOT EXISTS anticeil_media_objects (
      s3_key VARCHAR(512) PRIMARY KEY,
      scope VARCHAR(32) NOT NULL DEFAULT 'personal',
      owner_id VARCHAR(128),
      colony_id VARCHAR(128),
      channel_id VARCHAR(128),
      message_id VARCHAR(128),
      mime_type VARCHAR(128),
      size_bytes BIGINT DEFAULT 0,
      remaining_ttl_seconds BIGINT NOT NULL DEFAULT 7776000,
      is_paused BOOLEAN NOT NULL DEFAULT FALSE,
      last_ticked_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
      created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
      expired_at TIMESTAMP WITH TIME ZONE,
      deleted_at TIMESTAMP WITH TIME ZONE
    );
    CREATE INDEX IF NOT EXISTS idx_media_objects_active
      ON anticeil_media_objects (deleted_at, last_ticked_at)
      WHERE deleted_at IS NULL;
    CREATE INDEX IF NOT EXISTS idx_media_objects_owner
      ON anticeil_media_objects (scope, owner_id, colony_id);
  `);
  retentionTableReady = true;
}

export async function getActivePauseMaps(
  now = new Date(),
  options?: { io?: any; skipBoostSync?: boolean }
): Promise<{
  activePersonalUsers: Map<string, Date | null>;
  boostedColonies: Set<string>;
}> {
  const activePersonalUsers = new Map<string, Date | null>();
  const boostedColonies = new Set<string>();

  if (!options?.skipBoostSync) {
    await syncExpiredColonyBoosts({ now, io: options?.io }).catch(() => {});
  }

  try {
    const subRows = await dbQuery<{
      user_id: string;
      plan_id: string;
      status: string;
      renews_at: string | Date | null;
    }>(
      'SELECT user_id, plan_id, status, renews_at FROM anticeil_user_subscriptions'
    );
    for (const row of subRows || []) {
      const plan = String(row.plan_id || '').toLowerCase().trim();
      const status = String(row.status || '').toLowerCase().trim();
      if (!PERSONAL_PAID_PLANS.has(plan)) continue;
      if (status !== 'active' && status !== 'canceled') continue;
      const renewDate = row.renews_at ? new Date(row.renews_at) : null;
      if (status === 'canceled' && (!renewDate || Number.isNaN(renewDate.getTime()) || renewDate.getTime() <= now.getTime())) {
        continue;
      }
      if (renewDate && !Number.isNaN(renewDate.getTime()) && renewDate.getTime() <= now.getTime()) {
        continue;
      }
      activePersonalUsers.set(String(row.user_id), renewDate);
    }
  } catch {}

  try {
    const hubRows = await dbQuery<{ id: string; boost_tier: number }>(
      "SELECT id, boost_tier FROM anticeil_community_hubs WHERE id != 'anticeil' AND COALESCE(boost_tier, 0) >= 1"
    );
    for (const h of hubRows || []) {
      boostedColonies.add(String(h.id));
    }
  } catch {}

  return { activePersonalUsers, boostedColonies };
}
