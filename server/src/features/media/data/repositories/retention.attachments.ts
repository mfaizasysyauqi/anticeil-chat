import type { FastifyInstance } from 'fastify';
import { dbQuery } from '../../../../core/infrastructure/db';
import { syncExpiredColonyBoosts } from '../../../community/data/repositories/boost-reset.service';
import {
  deleteStoredMediaObject,
  extractS3KeyFromMediaRef,
} from './media-storage';
import { CHAT_MEDIA_TYPES, MEDIA_RETENTION_SECONDS } from './retention.constants';
import { ensureMediaRetentionTable, getActivePauseMaps } from './retention.state';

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

export async function markMessageAttachmentsExpired(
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
