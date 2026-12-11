import type { FastifyInstance } from 'fastify';
import { dbQuery } from '../../infrastructure/db';
import { syncExpiredColonyBoosts } from '../community/boost-reset.service';
import {
  deleteStoredMediaObject,
  extractS3KeyFromMediaRef,
} from './upload.routes';
import { markMessageAttachmentsExpired } from './retention.attachments';
import { MEDIA_RETENTION_SECONDS, PERSONAL_PAID_PLANS } from './retention.constants';

let retentionTableReady = false;

let schedulerStarted = false;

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

export async function runMediaRetentionSweep(options?: {
  now?: Date;
  deleteObject?: (s3Key: string) => Promise<void>;
  io?: any;
}): Promise<{ checked: number; paused: number; ticked: number; purged: number }> {
  await ensureMediaRetentionTable();
  const now = options?.now || new Date();
  const nowMs = now.getTime();
  const nowIso = now.toISOString();
  const deleter = options?.deleteObject || deleteStoredMediaObject;

  await syncExpiredColonyBoosts({ now, io: options?.io }).catch(() => {});

  const [activeRows, { activePersonalUsers, boostedColonies }] = await Promise.all([
    dbQuery<any>('SELECT * FROM anticeil_media_objects WHERE deleted_at IS NULL'),
    getActivePauseMaps(now, { skipBoostSync: true }),
  ]);

  let paused = 0;
  let ticked = 0;
  let purged = 0;

  for (const row of activeRows || []) {
    const lastMs = new Date(row.last_ticked_at || row.created_at || nowIso).getTime();
    const elapsedSec = Math.max(0, Math.floor((nowMs - lastMs) / 1000));
    const currentRemaining = Math.max(0, Number(row.remaining_ttl_seconds ?? MEDIA_RETENTION_SECONDS));
    const isPausedNow =
      row.scope === 'colony'
        ? Boolean(row.colony_id && boostedColonies.has(String(row.colony_id)))
        : Boolean(row.owner_id && activePersonalUsers.has(String(row.owner_id)));

    let nextRemaining = currentRemaining;
    if (isPausedNow) {
      // Paid personal plan (Pollen/Nectar/Royal) or Colony Boost >= 1 pauses countdown completely
      paused += 1;
    } else if (row.is_paused && !isPausedNow) {
      // Just transitioned from paused -> unpaused; start countdown cleanly from now (do not retroactively deduct while paused)
      // Also inspect if renews_at fell between lastMs and nowMs cleanly for personal plans
      const subRows = row.owner_id
        ? await dbQuery<{ renews_at: string | null }>(
            'SELECT renews_at FROM anticeil_user_subscriptions WHERE user_id = $1 LIMIT 1',
            [row.owner_id]
          ).catch(() => [])
        : [];
      const renewMs = subRows?.[0]?.renews_at ? new Date(subRows[0].renews_at).getTime() : NaN;
      if (row.scope === 'personal' && !Number.isNaN(renewMs) && renewMs > lastMs && renewMs < nowMs) {
        const unpausedSec = Math.max(0, Math.floor((nowMs - renewMs) / 1000));
        nextRemaining = Math.max(0, currentRemaining - unpausedSec);
      }
      ticked += 1;
    } else {
      nextRemaining = Math.max(0, currentRemaining - elapsedSec);
      ticked += 1;
    }

    if (nextRemaining <= 0) {
      try {
        await deleter(row.s3_key);
      } catch {
        // Defer DB deletion if storage delete transiently failed so next sweep retries
        await dbQuery(
          'UPDATE anticeil_media_objects SET remaining_ttl_seconds = 0, is_paused = FALSE, last_ticked_at = $1 WHERE s3_key = $2',
          [nowIso, row.s3_key]
        ).catch(() => {});
        continue;
      }

      await dbQuery(
        `UPDATE anticeil_media_objects
         SET remaining_ttl_seconds = 0,
             is_paused = FALSE,
             last_ticked_at = $1,
             expired_at = COALESCE(expired_at, $1),
             deleted_at = $1
         WHERE s3_key = $2`,
        [nowIso, row.s3_key]
      );
      await markMessageAttachmentsExpired(row.s3_key, nowIso);
      if (options?.io) {
        options.io.emit('COMMUNITY_MEDIA_EXPIRED', {
          s3Key: row.s3_key,
          channelId: row.channel_id,
          messageId: row.message_id,
          expiredAt: nowIso,
        });
      }
      purged += 1;
    } else {
      await dbQuery(
        `UPDATE anticeil_media_objects
         SET remaining_ttl_seconds = $1,
             is_paused = $2,
             last_ticked_at = $3
         WHERE s3_key = $4`,
        [nextRemaining, isPausedNow, nowIso, row.s3_key]
      );
    }
  }

  return {
    checked: (activeRows || []).length,
    paused,
    ticked,
    purged,
  };
}

export function startMediaRetentionScheduler(app: FastifyInstance): void {
  if (schedulerStarted) return;
  schedulerStarted = true;

  const runSafe = async () => {
    try {
      const result = await runMediaRetentionSweep({ io: (app as any).io });
      if (result.purged > 0) {
        app.log.info({ result }, '[MediaRetention] Purged expired R2 media objects');
      }
    } catch (err) {
      app.log.warn({ err }, '[MediaRetention] Sweep skipped/failed');
    }
  };

  // Run initial sweep shortly after startup, then hourly
  const bootTimer = setTimeout(() => void runSafe(), 15_000);
  bootTimer.unref?.();
  const intervalTimer = setInterval(() => void runSafe(), 60 * 60 * 1000);
  intervalTimer.unref?.();

  app.addHook('onClose', async () => {
    clearTimeout(bootTimer);
    clearInterval(intervalTimer);
    schedulerStarted = false;
  });
}
