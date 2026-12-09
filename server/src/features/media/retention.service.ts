import type { FastifyInstance } from 'fastify';
import { dbQuery } from '../../infrastructure/db';
import { syncExpiredColonyBoosts } from '../community/boost-reset.service';
import {
  deleteStoredMediaObject,
  extractS3KeyFromMediaRef,
} from './upload.routes';

/** 3 months (90 days) grace/retention duration in seconds. */
export const MEDIA_RETENTION_SECONDS = 90 * 24 * 60 * 60; // 7,776,000s

const PERSONAL_PAID_PLANS = new Set([
  'nectar_basic',
  'pollen',
  'nectar_boost',
  'nectar',
  'nectar_1y',
  'royal_enterprise',
  'royal',
]);

const CHAT_MEDIA_TYPES = new Set(['image', 'video', 'audio', 'voice-note', 'file']);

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

function computeAttachmentMeta(
  row: {
    remaining_ttl_seconds: number | string;
    is_paused: boolean;
    last_ticked_at: string | Date;
    created_at?: string | Date;
    expired_at?: string | Date | null;
    deleted_at?: string | Date | null;
  },
  livePaused?: boolean
) {
  const paused = livePaused !== undefined ? livePaused : Boolean(row.is_paused);
  const expired = Boolean(row.deleted_at || Number(row.remaining_ttl_seconds) <= 0);
  const remainingSec = Math.max(0, Number(row.remaining_ttl_seconds || 0));
  const lastMs = new Date(row.last_ticked_at || Date.now()).getTime();
  const expiresAt =
    paused || expired
      ? null
      : new Date(lastMs + remainingSec * 1000).toISOString();
  const expiredIso = row.expired_at
    ? new Date(row.expired_at).toISOString()
    : row.deleted_at
    ? new Date(row.deleted_at).toISOString()
    : null;

  return {
    retentionPaused: paused,
    expiresAt,
    expired,
    ...(expiredIso ? { expiredAt: expiredIso } : {}),
    uploadedAt: row.created_at ? new Date(row.created_at).toISOString() : undefined,
  };
}

export async function getMediaRetentionInfo(s3Key: string): Promise<{
  s3Key: string;
  deletedAt: string | null;
  expiredAt: string | null;
  retentionPaused: boolean;
  expiresAt: string | null;
} | null> {
  if (!s3Key) return null;
  try {
    await ensureMediaRetentionTable();
    const rows = await dbQuery<any>(
      'SELECT * FROM anticeil_media_objects WHERE s3_key = $1 LIMIT 1',
      [s3Key]
    );
    const row = rows[0];
    if (!row) return null;
    const { activePersonalUsers, boostedColonies } = await getActivePauseMaps();
    const pausedNow =
      row.scope === 'colony'
        ? Boolean(row.colony_id && boostedColonies.has(String(row.colony_id)))
        : Boolean(row.owner_id && activePersonalUsers.has(String(row.owner_id)));
    const meta = computeAttachmentMeta(row, pausedNow);
    return {
      s3Key,
      deletedAt: row.deleted_at ? new Date(row.deleted_at).toISOString() : null,
      expiredAt: row.expired_at ? new Date(row.expired_at).toISOString() : null,
      retentionPaused: meta.retentionPaused,
      expiresAt: meta.expiresAt,
    };
  } catch {
    return null;
  }
}

export async function registerMediaRetention(params: {
  s3Key: string;
  scope: 'personal' | 'colony';
  ownerId?: string | null;
  colonyId?: string | null;
  channelId?: string | null;
  messageId?: string | null;
  mimeType?: string | null;
  sizeBytes?: number | null;
}) {
  if (!params.s3Key) return null;
  await ensureMediaRetentionTable();
  const scope = params.scope === 'colony' && params.colonyId && params.colonyId !== 'anticeil'
    ? 'colony'
    : 'personal';
  const { activePersonalUsers, boostedColonies } = await getActivePauseMaps();
  const paused =
    scope === 'colony'
      ? Boolean(params.colonyId && boostedColonies.has(String(params.colonyId)))
      : Boolean(params.ownerId && activePersonalUsers.has(String(params.ownerId)));

  const rows = await dbQuery<any>(
    `INSERT INTO anticeil_media_objects
       (s3_key, scope, owner_id, colony_id, channel_id, message_id, mime_type, size_bytes, remaining_ttl_seconds, is_paused, last_ticked_at, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW(), NOW())
     ON CONFLICT (s3_key) DO UPDATE SET
       scope = CASE WHEN anticeil_media_objects.colony_id IS NULL AND EXCLUDED.colony_id IS NOT NULL THEN EXCLUDED.scope ELSE anticeil_media_objects.scope END,
       owner_id = COALESCE(anticeil_media_objects.owner_id, EXCLUDED.owner_id),
       colony_id = COALESCE(anticeil_media_objects.colony_id, EXCLUDED.colony_id),
       channel_id = COALESCE(anticeil_media_objects.channel_id, EXCLUDED.channel_id),
       message_id = COALESCE(anticeil_media_objects.message_id, EXCLUDED.message_id),
       is_paused = EXCLUDED.is_paused
     RETURNING *`,
    [
      params.s3Key,
      scope,
      params.ownerId || null,
      scope === 'colony' ? params.colonyId || null : null,
      params.channelId || null,
      params.messageId || null,
      params.mimeType || null,
      Number(params.sizeBytes || 0),
      MEDIA_RETENTION_SECONDS,
      paused,
    ]
  );
  const row = rows[0];
  return row ? computeAttachmentMeta(row, paused) : { retentionPaused: paused, expiresAt: null, expired: false };
}

export async function registerMessageMediaAttachments(params: {
  channelId: string;
  hubId?: string | null;
  messageId: string;
  senderId?: string | null;
  attachments?: any[];
}): Promise<any[]> {
  const list = Array.isArray(params.attachments) ? params.attachments : [];
  if (list.length === 0) return list;

  const isDm =
    !params.hubId ||
    params.hubId === 'anticeil' ||
    String(params.channelId || '').startsWith('dm-') ||
    String(params.channelId || '').startsWith('gdm-');
  const scope: 'personal' | 'colony' = isDm ? 'personal' : 'colony';

  const enriched = [];
  for (const att of list) {
    if (!att || !CHAT_MEDIA_TYPES.has(String(att.type || ''))) {
      enriched.push(att);
      continue;
    }
    const s3Key = att.s3Key || extractS3KeyFromMediaRef(att.url);
    if (!s3Key) {
      enriched.push(att);
      continue;
    }
    try {
      const meta = await registerMediaRetention({
        s3Key,
        scope,
        ownerId: params.senderId || null,
        colonyId: scope === 'colony' ? params.hubId || null : null,
        channelId: params.channelId,
        messageId: params.messageId,
      });
      enriched.push({
        ...att,
        s3Key,
        ...(meta || {}),
      });
    } catch {
      enriched.push({ ...att, s3Key });
    }
  }
  return enriched;
}

export async function enrichMessagesWithRetention(messages: any[]): Promise<any[]> {
  if (!Array.isArray(messages) || messages.length === 0) return messages;
  const keys = new Set<string>();
  for (const m of messages) {
    const atts = Array.isArray(m?.attachments) ? m.attachments : [];
    for (const att of atts) {
      if (!att || !CHAT_MEDIA_TYPES.has(String(att.type || ''))) continue;
      const k = att.s3Key || extractS3KeyFromMediaRef(att.url);
      if (k) keys.add(k);
    }
  }
  if (keys.size === 0) return messages;

  try {
    await ensureMediaRetentionTable();
    const [rows, pauseMaps] = await Promise.all([
      dbQuery<any>(
        'SELECT * FROM anticeil_media_objects WHERE s3_key = ANY($1::text[])',
        [Array.from(keys)]
      ),
      getActivePauseMaps(),
    ]);
    const rowMap = new Map<string, any>();
    for (const r of rows || []) {
      rowMap.set(r.s3_key, r);
    }
    return messages.map((m) => {
      if (!Array.isArray(m?.attachments) || m.attachments.length === 0) return m;
      return {
        ...m,
        attachments: m.attachments.map((att: any) => {
          if (!att || !CHAT_MEDIA_TYPES.has(String(att.type || ''))) return att;
          const k = att.s3Key || extractS3KeyFromMediaRef(att.url);
          if (!k) return att;
          const row = rowMap.get(k);
          if (!row) return { ...att, s3Key: k };
          const pausedNow =
            row.scope === 'colony'
              ? Boolean(row.colony_id && pauseMaps.boostedColonies.has(String(row.colony_id)))
              : Boolean(row.owner_id && pauseMaps.activePersonalUsers.has(String(row.owner_id)));
          return {
            ...att,
            s3Key: k,
            ...computeAttachmentMeta(row, pausedNow),
          };
        }),
      };
    });
  } catch {
    return messages;
  }
}

async function markMessageAttachmentsExpired(
  s3Key: string,
  expiredIso: string
): Promise<void> {
  const encodedKey = encodeURIComponent(s3Key);
  const patchRows = async (tableName: string) => {
    const rows = await dbQuery<{ id: string; attachments: any }>(
      `SELECT id, attachments FROM ${tableName}
       WHERE attachments LIKE $1 OR attachments LIKE $2`,
      [`%${s3Key}%`, `%${encodedKey}%`]
    );
    for (const r of rows || []) {
      const list =
        typeof r.attachments === 'string'
          ? JSON.parse(r.attachments || '[]')
          : r.attachments || [];
      if (!Array.isArray(list)) continue;
      let changed = false;
      const next = list.map((att: any) => {
        const key = att?.s3Key || extractS3KeyFromMediaRef(att?.url);
        if (key === s3Key) {
          changed = true;
          return {
            ...att,
            s3Key,
            retentionPaused: false,
            expiresAt: null,
            expired: true,
            expiredAt: expiredIso,
          };
        }
        return att;
      });
      if (changed) {
        await dbQuery(`UPDATE ${tableName} SET attachments = $1 WHERE id = $2`, [
          JSON.stringify(next),
          r.id,
        ]);
      }
    }
  };
  await Promise.all([
    patchRows('anticeil_community_messages').catch(() => {}),
    patchRows('anticeil_community_thread_messages').catch(() => {}),
  ]);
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

export async function syncMediaPauseStates(filter?: {
  userId?: string;
  colonyId?: string;
}): Promise<void> {
  try {
    await ensureMediaRetentionTable();
    const { activePersonalUsers, boostedColonies } = await getActivePauseMaps();
    const updatePausedSql = (scopeCol: 'owner_id' | 'colony_id', scopeVal: string) => `
      UPDATE anticeil_media_objects
      SET remaining_ttl_seconds = CASE
            WHEN is_paused = FALSE THEN GREATEST(0, remaining_ttl_seconds - GREATEST(0, EXTRACT(EPOCH FROM (NOW() - last_ticked_at))::bigint))
            ELSE remaining_ttl_seconds
          END,
          is_paused = $1,
          last_ticked_at = NOW()
      WHERE scope = '${scopeVal}' AND ${scopeCol} = $2 AND deleted_at IS NULL`;
    if (filter?.userId) {
      await dbQuery(updatePausedSql('owner_id', 'personal'), [activePersonalUsers.has(filter.userId), filter.userId]);
    }
    if (filter?.colonyId) {
      await dbQuery(updatePausedSql('colony_id', 'colony'), [boostedColonies.has(filter.colonyId), filter.colonyId]);
    }
  } catch {}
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
