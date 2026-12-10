import crypto from 'crypto';
import { assertSafeExternalHttpUrl, dbQuery, kvGet, kvSet, sharedMemoryKv } from '../../infrastructure/db';

export type CreatorProvider = 'twitch' | 'youtube';

export interface CommunityRuntimeContext {
  app?: any;
  ensureTables?: () => Promise<void>;
  getDb?: () => Promise<any>;
  isDbReady?: () => boolean;
  recordAuditLog?: (
    ds: any,
    hubId: string,
    action: string,
    actorName?: string,
    targetName?: string,
    details?: any
  ) => Promise<any>;
  memoryHubs: any[];
  memoryChannels: any[];
  memoryMessages: Record<string, any[]>;
  memoryHubMembers: Record<string, Record<string, string>>;
  memoryRoles: Record<string, any[]>;
  memoryEmojis: Record<string, any[]>;
}

const defaultCtx: CommunityRuntimeContext = {
  memoryHubs: [],
  memoryChannels: [],
  memoryMessages: {},
  memoryHubMembers: {},
  memoryRoles: {},
  memoryEmojis: {},
};

let runtimeCtx: CommunityRuntimeContext = defaultCtx;

export function registerCommunityRuntimeContext(ctx: CommunityRuntimeContext) {
  runtimeCtx = ctx || defaultCtx;
}

function dbOnline(): boolean {
  return Boolean(runtimeCtx.isDbReady?.());
}

async function getReadyDb(): Promise<any | null> {
  if (runtimeCtx.ensureTables) {
    await runtimeCtx.ensureTables();
  }
  if (!runtimeCtx.getDb || !dbOnline()) return null;
  try {
    return await runtimeCtx.getDb();
  } catch {
    return null;
  }
}

async function audit(
  ds: any,
  hubId: string,
  action: string,
  actorName?: string,
  targetName?: string,
  details?: any
) {
  if (runtimeCtx.recordAuditLog) {
    await runtimeCtx.recordAuditLog(ds, hubId, action, actorName, targetName, details);
  }
}

function parseJsonSafe<T = any>(val: any, fallback: T): T {
  if (val === undefined || val === null) return fallback;
  if (typeof val !== 'string') return val as T;
  try {
    return JSON.parse(val) as T;
  } catch {
    return fallback;
  }
}

function emitSocket(event: string, payload: any) {
  try {
    runtimeCtx.app?.io?.emit(event, payload);
  } catch {}
}

function getChannelNameSync(channelId: string, fallback = 'general'): string {
  const ch = runtimeCtx.memoryChannels.find((c) => c?.id === channelId);
  return ch?.name || fallback;
}

function getColonyMetaSync(colonyId: string): { name: string; icon: string | null } {
  const hub = runtimeCtx.memoryHubs.find((h) => h?.id === colonyId);
  return {
    name: hub?.name || 'Colony',
    icon: hub?.iconUrl || null,
  };
}

// ── WEBHOOKS (DB + KV Dual Store with Token Rotation, Enable Toggle & Metrics) ──

function formatWebhookRecord(row: any, extras: { colonyName?: string; colonyIcon?: string | null; channelName?: string } = {}) {
  const id = row.id;
  const token = row.token;
  return {
    id,
    colonyId: row.colony_id ?? row.colonyId,
    ...(extras.colonyName ? { colonyName: extras.colonyName } : {}),
    ...(extras.colonyIcon !== undefined ? { colonyIcon: extras.colonyIcon } : {}),
    channelId: row.channel_id ?? row.channelId,
    channelName: extras.channelName || row.channel_name || row.channelName || getChannelNameSync(row.channel_id ?? row.channelId),
    name: row.name || 'Captain Hook',
    avatarUrl: row.avatar_url ?? row.avatarUrl ?? null,
    token,
    url: `/api/v1/webhooks/${id}/${token}`,
    enabled: row.enabled !== undefined ? Boolean(row.enabled) : true,
    deliveryCount: Number(row.delivery_count ?? row.deliveryCount ?? 0),
    lastUsedAt: row.last_used_at
      ? row.last_used_at instanceof Date
        ? row.last_used_at.toISOString()
        : String(row.last_used_at)
      : row.lastUsedAt || null,
    createdBy: row.created_by ?? row.createdBy ?? 'me',
    createdAt: row.created_at
      ? row.created_at instanceof Date
        ? row.created_at.toISOString()
        : String(row.created_at)
      : row.createdAt || new Date().toISOString(),
    updatedAt: row.updated_at
      ? row.updated_at instanceof Date
        ? row.updated_at.toISOString()
        : String(row.updated_at)
      : row.updatedAt || row.createdAt || new Date().toISOString(),
  };
}

async function syncWebhookKv(webhook: any) {
  const key = `colony_webhooks_${webhook.colonyId}`;
  const list = await kvGet<any[]>(key, []);
  const safe = Array.isArray(list) ? list : [];
  const next = [webhook, ...safe.filter((w) => w.id !== webhook.id)];
  await kvSet(key, next);
  await kvSet(`colony_webhook_by_id_${webhook.id}`, webhook);
  return webhook;
}

export async function listColonyWebhooks(colonyId: string) {
  const ds = await getReadyDb();
  if (ds) {
    try {
      const rows = await ds.query(
        `SELECT w.*, c.name AS channel_name
         FROM anticeil_colony_webhooks w
         LEFT JOIN anticeil_community_channels c ON c.id = w.channel_id
         WHERE w.colony_id = $1
         ORDER BY w.created_at DESC`,
        [colonyId]
      );
      if (Array.isArray(rows) && rows.length > 0) {
        return rows.map((r: any) => formatWebhookRecord(r));
      }
    } catch {}
  }
  const kvList = await kvGet<any[]>(`colony_webhooks_${colonyId}`, []);
  return (Array.isArray(kvList) ? kvList : []).map((w) =>
    formatWebhookRecord(w, { channelName: getChannelNameSync(w.channelId, w.channelName || 'general') })
  );
}

export async function listMyWebhooks(userId: string) {
  if (!userId || userId === 'default-user') return [];
  const ds = await getReadyDb();
  if (ds) {
    try {
      const rows = await ds.query(
        `SELECT w.*, c.name AS channel_name, h.name AS colony_name, h.icon_url AS colony_icon
         FROM anticeil_colony_webhooks w
         LEFT JOIN anticeil_community_channels c ON c.id = w.channel_id
         LEFT JOIN anticeil_community_hubs h ON h.id = w.colony_id
         WHERE w.created_by = $1
         ORDER BY w.created_at DESC`,
        [userId]
      );
      if (Array.isArray(rows) && rows.length > 0) {
        return rows.map((r: any) =>
          formatWebhookRecord(r, {
            colonyName: r.colony_name || 'Colony',
            colonyIcon: r.colony_icon || null,
          })
        );
      }
    } catch {}
  }

  const collected: any[] = [];
  for (const [k, val] of sharedMemoryKv.entries()) {
    if (!k.startsWith('colony_webhooks_') || !Array.isArray(val)) continue;
    for (const w of val) {
      if (w?.createdBy === userId) {
        const colonyMeta = getColonyMetaSync(w.colonyId);
        collected.push(
          formatWebhookRecord(w, {
            colonyName: colonyMeta.name,
            colonyIcon: colonyMeta.icon,
            channelName: getChannelNameSync(w.channelId, w.channelName || 'general'),
          })
        );
      }
    }
  }
  return collected.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
}

export async function createColonyWebhook(params: {
  colonyId: string;
  channelId: string;
  name?: string;
  avatarUrl?: string | null;
  userId?: string;
  actorName?: string;
}) {
  const ds = await getReadyDb();
  const webhookId = `wh_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
  const token = `tok_${crypto.randomBytes(20).toString('hex')}`;
  const cleanName = (params.name && String(params.name).trim()) || 'Captain Hook';
  const nowIso = new Date().toISOString();

  if (ds) {
    try {
      await ds.query(
        `INSERT INTO anticeil_colony_webhooks
         (id, colony_id, channel_id, name, avatar_url, token, enabled, delivery_count, created_by, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, true, 0, $7, NOW(), NOW())`,
        [webhookId, params.colonyId, params.channelId, cleanName, params.avatarUrl || null, token, params.userId || 'me']
      );
    } catch {}
  }

  const webhook = formatWebhookRecord(
    {
      id: webhookId,
      colonyId: params.colonyId,
      channelId: params.channelId,
      name: cleanName,
      avatarUrl: params.avatarUrl || null,
      token,
      enabled: true,
      deliveryCount: 0,
      lastUsedAt: null,
      createdBy: params.userId || 'me',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    { channelName: getChannelNameSync(params.channelId, 'general') }
  );

  await syncWebhookKv(webhook);
  await audit(ds, params.colonyId, 'WEBHOOK_CREATE', params.actorName || 'Admin', cleanName, {
    webhookId,
    channelId: params.channelId,
  });
  emitSocket('COLONY_WEBHOOK_UPDATED', { colonyId: params.colonyId, action: 'created', webhook });
  return webhook;
}

async function findWebhookRecord(colonyId: string, webhookId: string) {
  const ds = await getReadyDb();
  if (ds) {
    try {
      const rows = await ds.query(
        `SELECT w.*, c.name AS channel_name
         FROM anticeil_colony_webhooks w
         LEFT JOIN anticeil_community_channels c ON c.id = w.channel_id
         WHERE w.id = $1 AND w.colony_id = $2 LIMIT 1`,
        [webhookId, colonyId]
      );
      if (rows?.[0]) return formatWebhookRecord(rows[0]);
    } catch {}
  }
  const kvList = await kvGet<any[]>(`colony_webhooks_${colonyId}`, []);
  const hit = (Array.isArray(kvList) ? kvList : []).find((w) => w.id === webhookId);
  return hit ? formatWebhookRecord(hit) : null;
}

export async function updateColonyWebhook(params: {
  colonyId: string;
  webhookId: string;
  updates: { name?: string; channelId?: string; avatarUrl?: string | null; enabled?: boolean };
  actorName?: string;
}) {
  const existing = await findWebhookRecord(params.colonyId, params.webhookId);
  if (!existing) return null;

  const ds = await getReadyDb();
  const nextName =
    params.updates.name !== undefined && String(params.updates.name).trim()
      ? String(params.updates.name).trim()
      : existing.name;
  const nextChannelId = params.updates.channelId || existing.channelId;
  const nextAvatar = params.updates.avatarUrl !== undefined ? params.updates.avatarUrl : existing.avatarUrl;
  const nextEnabled =
    typeof params.updates.enabled === 'boolean' ? params.updates.enabled : existing.enabled;
  const nowIso = new Date().toISOString();

  if (ds) {
    try {
      await ds.query(
        `UPDATE anticeil_colony_webhooks
         SET name = $1, channel_id = $2, avatar_url = $3, enabled = $4, updated_at = NOW()
         WHERE id = $5 AND colony_id = $6`,
        [nextName, nextChannelId, nextAvatar || null, nextEnabled, params.webhookId, params.colonyId]
      );
    } catch {}
  }

  const updated = formatWebhookRecord(
    {
      ...existing,
      name: nextName,
      channelId: nextChannelId,
      avatarUrl: nextAvatar,
      enabled: nextEnabled,
      updatedAt: nowIso,
    },
    { channelName: getChannelNameSync(nextChannelId, existing.channelName) }
  );

  await syncWebhookKv(updated);
  await audit(ds, params.colonyId, 'WEBHOOK_UPDATE', params.actorName || 'Admin', nextName, {
    webhookId: params.webhookId,
    channelId: nextChannelId,
    enabled: nextEnabled,
  });
  emitSocket('COLONY_WEBHOOK_UPDATED', { colonyId: params.colonyId, action: 'updated', webhook: updated });
  return updated;
}

export async function regenerateWebhookToken(params: {
  colonyId: string;
  webhookId: string;
  actorName?: string;
}) {
  const existing = await findWebhookRecord(params.colonyId, params.webhookId);
  if (!existing) return null;

  const ds = await getReadyDb();
  const nextToken = `tok_${crypto.randomBytes(20).toString('hex')}`;
  const nowIso = new Date().toISOString();

  if (ds) {
    try {
      await ds.query(
        'UPDATE anticeil_colony_webhooks SET token = $1, updated_at = NOW() WHERE id = $2 AND colony_id = $3',
        [nextToken, params.webhookId, params.colonyId]
      );
    } catch {}
  }

  const updated = formatWebhookRecord({
    ...existing,
    token: nextToken,
    updatedAt: nowIso,
  });

  await syncWebhookKv(updated);
  await audit(ds, params.colonyId, 'WEBHOOK_TOKEN_REGENERATED', params.actorName || 'Admin', existing.name, {
    webhookId: params.webhookId,
  });
  emitSocket('COLONY_WEBHOOK_UPDATED', { colonyId: params.colonyId, action: 'token_regenerated', webhook: updated });
  return updated;
}

export async function deleteColonyWebhook(params: {
  colonyId: string;
  webhookId: string;
  actorName?: string;
}) {
  const ds = await getReadyDb();
  if (ds) {
    try {
      await ds.query('DELETE FROM anticeil_colony_webhooks WHERE id = $1 AND colony_id = $2', [
        params.webhookId,
        params.colonyId,
      ]);
    } catch {}
  }

  const key = `colony_webhooks_${params.colonyId}`;
  const list = await kvGet<any[]>(key, []);
  const safe = Array.isArray(list) ? list : [];
  const next = safe.filter((w) => w.id !== params.webhookId);
  await kvSet(key, next);
  sharedMemoryKv.delete(`colony_webhook_by_id_${params.webhookId}`);
  try {
    await dbQuery('DELETE FROM anticeil_key_value WHERE key = $1', [`colony_webhook_by_id_${params.webhookId}`]);
  } catch {}

  await audit(ds, params.colonyId, 'WEBHOOK_DELETE', params.actorName || 'Admin', params.webhookId);
  emitSocket('COLONY_WEBHOOK_UPDATED', { colonyId: params.colonyId, action: 'deleted', webhookId: params.webhookId });
  return { success: true, id: params.webhookId };
}

function buildEmbedAttachmentsAndText(body: any): { content: string; attachments: any[] } {
  const rawContent =
    typeof body.content === 'string'
      ? body.content.trim()
      : body.message
      ? String(body.message).trim()
      : '';
  const attachments = Array.isArray(body.attachments) ? [...body.attachments] : [];
  const embeds = Array.isArray(body.embeds) ? body.embeds : [];

  const embedTextLines: string[] = [];
  for (const emb of embeds) {
    if (!emb || typeof emb !== 'object') continue;
    attachments.push({
      type: 'embed',
      title: emb.title || undefined,
      description: emb.description || undefined,
      url: emb.url || undefined,
      color: emb.color || '#5865f2',
      fields: Array.isArray(emb.fields) ? emb.fields : undefined,
      footer: emb.footer || undefined,
    });
    if (emb.title) embedTextLines.push(`**${String(emb.title)}**`);
    if (emb.description) embedTextLines.push(String(emb.description));
    if (Array.isArray(emb.fields)) {
      for (const f of emb.fields) {
        if (f?.name || f?.value) {
          embedTextLines.push(`• **${String(f.name || '')}**: ${String(f.value || '')}`);
        }
      }
    }
  }

  const combined =
    rawContent && embedTextLines.length > 0
      ? `${rawContent}\n\n${embedTextLines.join('\n')}`
      : rawContent || embedTextLines.join('\n');

  return { content: combined, attachments };
}

export async function preparePublicWebhookIngest(params: {
  webhookId: string;
  token: string;
  body: any;
}) {
  const ds = await getReadyDb();
  let webhook: any = null;

  if (ds) {
    try {
      const rows = await ds.query('SELECT * FROM anticeil_colony_webhooks WHERE id = $1 LIMIT 1', [
        params.webhookId,
      ]);
      if (rows?.[0]) webhook = formatWebhookRecord(rows[0]);
    } catch {}
  }

  if (!webhook) {
    const kvHook = await kvGet<any>(`colony_webhook_by_id_${params.webhookId}`, null);
    if (kvHook) webhook = formatWebhookRecord(kvHook);
  }

  if (!webhook || webhook.token !== params.token) {
    return { ok: false as const, status: 404, error: 'Webhook tidak ditemukan atau token tidak valid.' };
  }
  if (webhook.enabled === false) {
    return {
      ok: false as const,
      status: 403,
      error: 'WEBHOOK_DISABLED',
      message: 'Webhook ini sedang dijeda. Aktifkan kembali di pengaturan Integrasi untuk menerima payload.',
    };
  }

  const { content, attachments } = buildEmbedAttachmentsAndText(params.body || {});
  if (!content && attachments.length === 0) {
    return { ok: false as const, status: 400, error: 'content, embeds, or attachments required' };
  }

  const nowIso = new Date().toISOString();
  const nextCount = Number(webhook.deliveryCount || 0) + 1;

  if (ds) {
    try {
      await ds.query(
        'UPDATE anticeil_colony_webhooks SET delivery_count = COALESCE(delivery_count, 0) + 1, last_used_at = NOW(), updated_at = NOW() WHERE id = $1',
        [webhook.id]
      );
    } catch {}
  }

  const updated = formatWebhookRecord({
    ...webhook,
    deliveryCount: nextCount,
    lastUsedAt: nowIso,
    updatedAt: nowIso,
  });
  await syncWebhookKv(updated);
  emitSocket('COLONY_WEBHOOK_UPDATED', { colonyId: updated.colonyId, action: 'delivered', webhook: updated });

  const botName = String(
    params.body?.username || params.body?.botName || updated.name || 'Webhook Bot'
  ).trim();
  const botAvatar = params.body?.avatar_url || params.body?.botAvatar || updated.avatarUrl || null;

  return {
    ok: true as const,
    webhook: updated,
    forwardBody: {
      ...(params.body || {}),
      channelId: updated.channelId,
      hubId: updated.colonyId,
      botName,
      botAvatar,
      content,
      attachments,
    },
  };
}

// ── FOLLOWED CHANNELS & AUTOMATIC ANNOUNCEMENT CROSS-POSTING ──

export async function listAnnouncementChannels() {
  const byId = new Map<string, any>();
  const ds = await getReadyDb();

  if (ds) {
    try {
      const rows = await ds.query(
        `SELECT c.id, c.name, c.description, c.hub_id, c.type, c.is_announcement,
                h.name AS colony_name, h.icon_url AS colony_icon
         FROM anticeil_community_channels c
         JOIN anticeil_community_hubs h ON h.id = c.hub_id
         WHERE (c.is_announcement = true OR c.type = 'announcement' OR COALESCE(h.is_public, true) = true)
           AND (c.is_direct_message = false OR c.is_direct_message IS NULL)
           AND (c.is_private = false OR c.is_private IS NULL)
         ORDER BY c.created_at DESC
         LIMIT 100`
      );
      for (const r of rows || []) {
        byId.set(r.id, {
          id: r.id,
          name: r.name,
          description: r.description || '',
          colonyId: r.hub_id,
          colonyName: r.colony_name || 'Colony',
          colonyIcon: r.colony_icon || null,
          type: r.type || 'text',
          isAnnouncement: Boolean(r.is_announcement) || r.type === 'announcement',
        });
      }
    } catch {}
  }

  for (const ch of runtimeCtx.memoryChannels) {
    if (!ch || ch.isDirectMessage || ch.isGroupDm || ch.isPrivate) continue;
    if (byId.has(ch.id)) continue;
    const hubId = ch.hubId || ch.colonyId || 'anticeil';
    const hub = runtimeCtx.memoryHubs.find((h) => h.id === hubId);
    const isAnn = Boolean(ch.isAnnouncement || ch.type === 'announcement');
    const isHubPublic = hub ? hub.isPublic !== false && hub.visibility !== 'private' : true;
    if (!isAnn && !isHubPublic) continue;

    byId.set(ch.id, {
      id: ch.id,
      name: ch.name,
      description: ch.description || '',
      colonyId: hubId,
      colonyName: hub?.name || 'Colony',
      colonyIcon: hub?.iconUrl || null,
      type: ch.type || 'text',
      isAnnouncement: isAnn,
    });
  }

  return Array.from(byId.values());
}

export async function listFollowedChannels(colonyId: string, channelIdFilter?: string) {
  const list = await kvGet<any[]>(`colony_followed_channels_${colonyId}`, []);
  const safe = Array.isArray(list) ? list : [];
  if (!channelIdFilter) return safe;
  return safe.filter(
    (f) => f.targetChannelId === channelIdFilter || f.sourceChannelId === channelIdFilter
  );
}

async function isPublicFollowableSourceChannel(sourceChannelId: string): Promise<boolean> {
  const cleanId = String(sourceChannelId || '').trim();
  if (
    !cleanId ||
    cleanId.startsWith('dm-') ||
    cleanId.startsWith('dm_') ||
    cleanId.startsWith('gdm-') ||
    cleanId.startsWith('gdm_')
  ) {
    return false;
  }
  const ds = await getReadyDb();
  if (ds) {
    try {
      const rows = await ds.query(
        `SELECT c.is_private, c.is_direct_message, c.is_announcement, c.type, h.is_public
         FROM anticeil_community_channels c
         LEFT JOIN anticeil_community_hubs h ON h.id = c.hub_id
         WHERE c.id = $1 LIMIT 1`,
        [cleanId]
      );
      if (rows?.[0]) {
        const r = rows[0];
        if (r.is_private || r.is_direct_message) return false;
        const isAnn = Boolean(r.is_announcement) || r.type === 'announcement';
        return isAnn && r.is_public !== false;
      }
    } catch {}
  }
  const memSrc = runtimeCtx.memoryChannels.find((c) => c.id === cleanId);
  if (!memSrc || memSrc.isDirectMessage || memSrc.isGroupDm || memSrc.isPrivate) return false;
  const hubId = memSrc.hubId || memSrc.colonyId || 'anticeil';
  const hub = runtimeCtx.memoryHubs.find((h) => h.id === hubId);
  if (hub && (hub.isPublic === false || hub.visibility === 'private')) return false;
  return Boolean(memSrc.isAnnouncement || memSrc.type === 'announcement');
}

export async function followAnnouncementChannel(params: {
  sourceChannelId: string;
  targetColonyId: string;
  targetChannelId: string;
  body?: any;
  userId?: string;
  actorName?: string;
}) {
  if (!(await isPublicFollowableSourceChannel(params.sourceChannelId))) {
    throw Object.assign(new Error('Hanya saluran pengumuman publik yang dapat diikuti.'), { statusCode: 403 });
  }
  const ds = await getReadyDb();
  const b = params.body || {};
  let sourceChannelName = b.sourceChannelName || 'announcement';
  let sourceColonyId = b.sourceColonyId || '';
  let sourceColonyName = b.sourceColonyName || 'Colony';
  let targetChannelName = b.targetChannelName || '';

  if (ds) {
    try {
      const srcRows = await ds.query(
        `SELECT c.id, c.name, c.hub_id, h.name AS hub_name
         FROM anticeil_community_channels c
         LEFT JOIN anticeil_community_hubs h ON h.id = c.hub_id
         WHERE c.id = $1 LIMIT 1`,
        [params.sourceChannelId]
      );
      if (srcRows?.[0]) {
        sourceChannelName = srcRows[0].name || sourceChannelName;
        sourceColonyId = srcRows[0].hub_id || sourceColonyId;
        sourceColonyName = srcRows[0].hub_name || sourceColonyName;
      }
      if (!targetChannelName) {
        const tgtRows = await ds.query(
          'SELECT name FROM anticeil_community_channels WHERE id = $1 LIMIT 1',
          [params.targetChannelId]
        );
        if (tgtRows?.[0]) targetChannelName = tgtRows[0].name || '';
      }
    } catch {}
  }

  const memSrc = runtimeCtx.memoryChannels.find((c) => c.id === params.sourceChannelId);
  if (memSrc) {
    sourceChannelName = memSrc.name || sourceChannelName;
    sourceColonyId = memSrc.hubId || memSrc.colonyId || sourceColonyId;
    sourceColonyName = getColonyMetaSync(sourceColonyId).name || sourceColonyName;
  }
  if (!targetChannelName) {
    targetChannelName = getChannelNameSync(params.targetChannelId, params.targetChannelId);
  }

  const key = `colony_followed_channels_${params.targetColonyId}`;
  const existing = await kvGet<any[]>(key, []);
  const safe = Array.isArray(existing) ? existing : [];
  const dup = safe.find(
    (f) => f.sourceChannelId === params.sourceChannelId && f.targetChannelId === params.targetChannelId
  );
  if (dup) return dup;

  const followRecord = {
    id: `follow_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
    colonyId: params.targetColonyId,
    targetChannelId: params.targetChannelId,
    targetChannelName: targetChannelName || params.targetChannelId,
    sourceChannelId: params.sourceChannelId,
    sourceChannelName,
    sourceColonyId,
    sourceColonyName,
    enabled: true,
    deliveryCount: 0,
    lastDeliveredAt: null,
    createdBy: params.userId || 'me',
    createdAt: new Date().toISOString(),
  };

  await kvSet(key, [followRecord, ...safe]);
  await audit(
    ds,
    params.targetColonyId,
    'CHANNEL_FOLLOW_ADDED',
    params.actorName || 'Admin',
    `#${sourceChannelName}`,
    { followId: followRecord.id, sourceChannelId: params.sourceChannelId, targetChannelId: params.targetChannelId }
  );
  emitSocket('COLONY_FOLLOWED_CHANNEL_UPDATED', { colonyId: params.targetColonyId, follow: followRecord });
  return followRecord;
}

export async function updateFollowedChannel(params: {
  colonyId: string;
  followId: string;
  updates: { targetChannelId?: string; targetChannelName?: string; enabled?: boolean };
}) {
  const key = `colony_followed_channels_${params.colonyId}`;
  const list = await kvGet<any[]>(key, []);
  const safe = Array.isArray(list) ? list : [];
  let updatedItem: any = null;

  const resolvedTargetName =
    params.updates.targetChannelName !== undefined
      ? String(params.updates.targetChannelName)
      : params.updates.targetChannelId
      ? getChannelNameSync(params.updates.targetChannelId, params.updates.targetChannelId)
      : undefined;

  const next = safe.map((f) => {
    if (f.id !== params.followId) return f;
    updatedItem = {
      ...f,
      ...(params.updates.targetChannelId ? { targetChannelId: String(params.updates.targetChannelId) } : {}),
      ...(resolvedTargetName !== undefined ? { targetChannelName: resolvedTargetName } : {}),
      ...(typeof params.updates.enabled === 'boolean' ? { enabled: params.updates.enabled } : {}),
      updatedAt: new Date().toISOString(),
    };
    return updatedItem;
  });

  await kvSet(key, next);
  if (updatedItem) {
    emitSocket('COLONY_FOLLOWED_CHANNEL_UPDATED', { colonyId: params.colonyId, follow: updatedItem });
  }
  return updatedItem || { success: true, id: params.followId };
}

export async function unfollowChannel(params: { colonyId: string; followId: string }) {
  const key = `colony_followed_channels_${params.colonyId}`;
  const list = await kvGet<any[]>(key, []);
  const next = (Array.isArray(list) ? list : []).filter((f) => f.id !== params.followId);
  await kvSet(key, next);
  emitSocket('COLONY_FOLLOWED_CHANNEL_UPDATED', { colonyId: params.colonyId, removedId: params.followId });
  return { success: true, id: params.followId };
}

async function getAllFollowCollections(): Promise<Array<{ key: string; list: any[] }>> {
  const byKey = new Map<string, any[]>();
  for (const [k, v] of sharedMemoryKv.entries()) {
    if (k.startsWith('colony_followed_channels_') && Array.isArray(v)) {
      byKey.set(k, v);
    }
  }
  if (dbOnline()) {
    try {
      const rows = await dbQuery<{ key: string; value: any }>(
        "SELECT key, value FROM anticeil_key_value WHERE key LIKE 'colony_followed_channels_%'"
      );
      for (const r of rows || []) {
        const parsed = parseJsonSafe<any[]>(r.value, []);
        if (Array.isArray(parsed) && !byKey.has(r.key)) {
          byKey.set(r.key, parsed);
        }
      }
    } catch {}
  }
  return Array.from(byKey.entries()).map(([key, list]) => ({ key, list }));
}

async function persistCrosspostMessage(params: {
  follow: any;
  sourceChannelId: string;
  sourceMessage: {
    id: string;
    senderId?: string;
    senderName?: string;
    senderEmail?: string;
    senderAvatar?: string | null;
    content?: string;
    attachments?: any[];
  };
}) {
  const { follow, sourceChannelId, sourceMessage } = params;
  const ds = await getReadyDb();
  const nowIso = new Date().toISOString();
  const crosspostSource = {
    sourceChannelId,
    sourceChannelName: follow.sourceChannelName || getChannelNameSync(sourceChannelId, 'pengumuman'),
    sourceColonyId: follow.sourceColonyId || '',
    sourceColonyName: follow.sourceColonyName || 'Colony',
    originalMessageId: sourceMessage.id,
    originalSenderName: sourceMessage.senderName || 'Pengguna Anticeil',
  };

  const crossMsg = {
    id: `msg-xpost-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    channelId: follow.targetChannelId,
    senderId: sourceMessage.senderId || 'bot-crosspost',
    senderName:
      sourceMessage.senderName ||
      `${crosspostSource.sourceColonyName} #${crosspostSource.sourceChannelName}`,
    senderEmail: sourceMessage.senderEmail || 'crosspost@anticeil.internal',
    senderAvatar: sourceMessage.senderAvatar || null,
    senderRole: 'bot',
    content: sourceMessage.content || '',
    createdAt: nowIso,
    attachments: Array.isArray(sourceMessage.attachments) ? sourceMessage.attachments : [],
    reactions: {},
    replyTo: null,
    crosspostSource,
  };

  if (ds) {
    try {
      await ds.query(
        `INSERT INTO anticeil_community_messages
         (id, channel_id, sender_id, sender_name, sender_email, sender_avatar, sender_role, content, attachments, reactions, created_at, reply_to, crosspost_source)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
        [
          crossMsg.id,
          crossMsg.channelId,
          crossMsg.senderId,
          crossMsg.senderName,
          crossMsg.senderEmail,
          crossMsg.senderAvatar,
          crossMsg.senderRole,
          crossMsg.content,
          JSON.stringify(crossMsg.attachments),
          JSON.stringify(crossMsg.reactions),
          crossMsg.createdAt,
          null,
          JSON.stringify(crosspostSource),
        ]
      );
    } catch {}
  }

  if (!runtimeCtx.memoryMessages[follow.targetChannelId]) {
    runtimeCtx.memoryMessages[follow.targetChannelId] = [];
  }
  runtimeCtx.memoryMessages[follow.targetChannelId].push(crossMsg);
  emitSocket('COMMUNITY_CHAT_MESSAGE', crossMsg);
  return crossMsg;
}

export async function deliverFollowedChannelCrossposts(params: {
  sourceChannelId: string;
  sourceMessage: any;
}): Promise<number> {
  if (!params.sourceChannelId || !params.sourceMessage) return 0;
  // Never re-crosspost an already cross-posted message (loop prevention)
  if (params.sourceMessage.crosspostSource) return 0;
  if (!(await isPublicFollowableSourceChannel(params.sourceChannelId))) return 0;

  const collections = await getAllFollowCollections();
  let deliveredCount = 0;

  for (const { key, list } of collections) {
    let changed = false;
    const nextList: any[] = [];

    for (const follow of list) {
      if (
        follow &&
        follow.sourceChannelId === params.sourceChannelId &&
        follow.targetChannelId &&
        follow.targetChannelId !== params.sourceChannelId &&
        follow.enabled !== false
      ) {
        const sent = await persistCrosspostMessage({
          follow,
          sourceChannelId: params.sourceChannelId,
          sourceMessage: params.sourceMessage,
        });
        changed = true;
        deliveredCount += 1;
        nextList.push({
          ...follow,
          deliveryCount: Number(follow.deliveryCount || 0) + 1,
          lastDeliveredAt: sent.createdAt,
        });
      } else {
        nextList.push(follow);
      }
    }

    if (changed) {
      await kvSet(key, nextList);
      const targetColonyId = key.replace('colony_followed_channels_', '');
      emitSocket('COLONY_FOLLOWED_CHANNEL_UPDATED', { colonyId: targetColonyId });
    }
  }

  return deliveredCount;
}

export async function testFollowedChannel(params: {
  colonyId: string;
  followId: string;
  actorName?: string;
}) {
  const key = `colony_followed_channels_${params.colonyId}`;
  const list = await kvGet<any[]>(key, []);
  const safe = Array.isArray(list) ? list : [];
  const follow = safe.find((f) => f.id === params.followId);
  if (!follow) return null;

  if (follow.enabled === false) {
    return {
      ok: false as const,
      status: 400,
      error: 'FOLLOW_PAUSED',
      message: 'Langganan saluran sedang dijeda. Aktifkan terlebih dahulu untuk menguji pengiriman.',
    };
  }

  const sent = await persistCrosspostMessage({
    follow,
    sourceChannelId: follow.sourceChannelId,
    sourceMessage: {
      id: `test_${Date.now()}`,
      senderId: 'bot-crosspost-test',
      senderName: `${follow.sourceColonyName || 'Colony'} #${follow.sourceChannelName || 'pengumuman'}`,
      content: `Pengujian cross-post otomatis dari **${follow.sourceColonyName || 'Colony'} #${follow.sourceChannelName || 'pengumuman'}** ke **#${follow.targetChannelName || follow.targetChannelId}** berhasil tersambung.`,
    },
  });

  const next = safe.map((f) =>
    f.id === follow.id
      ? {
          ...f,
          deliveryCount: Number(f.deliveryCount || 0) + 1,
          lastDeliveredAt: sent.createdAt,
        }
      : f
  );
  await kvSet(key, next);
  emitSocket('COLONY_FOLLOWED_CHANNEL_UPDATED', {
    colonyId: params.colonyId,
    follow: next.find((f) => f.id === follow.id),
  });

  return {
    ok: true as const,
    message: sent,
    follow: next.find((f) => f.id === follow.id),
  };
}

// ── TWITCH & YOUTUBE CREATOR INTEGRATIONS (Validation, Sync Roles, Emotes, Live Test) ──

export function normalizeCreatorChannel(
  provider: CreatorProvider,
  rawInput: string
): { ok: true; accountName: string; channelUrl: string } | { ok: false; error: string } {
  const trimmed = String(rawInput || '').trim();
  if (!trimmed) {
    return { ok: false, error: 'Nama channel atau tautan wajib diisi.' };
  }

  if (provider === 'twitch') {
    let slug = trimmed;
    const twitchUrlMatch = trimmed.match(/twitch\.tv\/([a-zA-Z0-9_]{2,32})/i);
    if (twitchUrlMatch) slug = twitchUrlMatch[1];
    slug = slug.replace(/^@/, '').trim().toLowerCase();
    if (!/^[a-z0-9_]{2,32}$/.test(slug)) {
      return {
        ok: false,
        error: 'Username Twitch harus 2-32 karakter huruf, angka, atau garis bawah (_).',
      };
    }
    return {
      ok: true,
      accountName: slug,
      channelUrl: `https://www.twitch.tv/${slug}`,
    };
  }

  let ytChannelId = '';
  let ytHandle = trimmed;
  const channelIdMatch = trimmed.match(/youtube\.com\/channel\/(UC[a-zA-Z0-9_-]{8,})/i);
  const handleUrlMatch = trimmed.match(/youtube\.com\/(?:@|c\/|user\/)([a-zA-Z0-9._-]{2,50})/i);

  if (channelIdMatch) {
    ytChannelId = channelIdMatch[1];
  } else if (handleUrlMatch) {
    ytHandle = handleUrlMatch[1];
  } else if (/^UC[a-zA-Z0-9_-]{8,}$/.test(trimmed)) {
    ytChannelId = trimmed;
  }

  if (ytChannelId) {
    return {
      ok: true,
      accountName: ytChannelId,
      channelUrl: `https://www.youtube.com/channel/${ytChannelId}`,
    };
  }

  const cleanHandle = ytHandle.replace(/^@/, '').trim();
  if (!/^[a-zA-Z0-9._-]{2,50}$/.test(cleanHandle)) {
    return {
      ok: false,
      error: 'Handle YouTube (@nama) atau URL channel tidak valid.',
    };
  }

  return {
    ok: true,
    accountName: `@${cleanHandle}`,
    channelUrl: `https://www.youtube.com/@${cleanHandle}`,
  };
}

export async function verifyCreatorChannelPublic(
  provider: CreatorProvider,
  normalized: { accountName: string; channelUrl: string },
  options: { fetchEmotes?: boolean; skipLookup?: boolean } = {}
): Promise<{
  verifiedOnline: boolean;
  displayTitle?: string;
  avatarUrl?: string | null;
  emotes: Array<{ name: string; url: string }>;
}> {
  if (options.skipLookup) {
    return { verifiedOnline: false, emotes: [] };
  }

  const emotes: Array<{ name: string; url: string }> = [];
  if (provider === 'twitch') {
    const slug = normalized.accountName.toLowerCase();
    let displayTitle: string | undefined;
    let avatarUrl: string | null = null;
    let verifiedOnline = false;

    try {
      const res = await fetch(`https://api.ivr.fi/v2/twitch/user?login=${encodeURIComponent(slug)}`, {
        signal: AbortSignal.timeout(2500),
      });
      if (res.ok) {
        const data: any = await res.json();
        const userObj = Array.isArray(data) ? data[0] : data;
        if (userObj && (userObj.displayName || userObj.login)) {
          verifiedOnline = true;
          displayTitle = userObj.displayName || userObj.login;
          avatarUrl = userObj.logo || null;
        }
      }
    } catch {}

    if (options.fetchEmotes) {
      try {
        const emoteRes = await fetch(
          `https://api.ivr.fi/v2/twitch/emotes/${encodeURIComponent(slug)}`,
          { signal: AbortSignal.timeout(2500) }
        );
        if (emoteRes.ok) {
          const eData: any = await emoteRes.json();
          const pools = [
            ...(Array.isArray(eData?.subscriberEmotes) ? eData.subscriberEmotes : []),
            ...(Array.isArray(eData?.followerEmotes) ? eData.followerEmotes : []),
            ...(Array.isArray(eData?.bitEmotes) ? eData.bitEmotes : []),
          ];
          for (const item of pools) {
            const code = String(item?.code || '').replace(/[^a-zA-Z0-9_]/g, '').slice(0, 32);
            const url = item?.id ? `https://static-cdn.jtvnw.net/emoticons/v2/${item.id}/default/dark/2.0` : '';
            if (code && url && !emotes.some((e) => e.name.toLowerCase() === code.toLowerCase())) {
              emotes.push({ name: code, url });
            }
            if (emotes.length >= 25) break;
          }
        }
      } catch {}
    }

    return { verifiedOnline, displayTitle, avatarUrl, emotes };
  }

  // YouTube best-effort verification
  try {
    const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(normalized.channelUrl)}&format=json`;
    const res = await fetch(oembedUrl, { signal: AbortSignal.timeout(2500) });
    if (res.ok) {
      const data: any = await res.json();
      return {
        verifiedOnline: true,
        displayTitle: data?.author_name || data?.title || normalized.accountName,
        avatarUrl: data?.thumbnail_url || null,
        emotes: [],
      };
    }
  } catch {}

  try {
    const safeChannelUrl = await assertSafeExternalHttpUrl(normalized.channelUrl).catch(() => null);
    if (!safeChannelUrl) return { verifiedOnline: false, emotes: [] };
    const htmlRes = await fetch(safeChannelUrl, {
      headers: { 'User-Agent': 'Anticeil-Colony/1.0' },
      signal: AbortSignal.timeout(2500),
    });
    if (htmlRes.ok) {
      const html = (await htmlRes.text()).slice(0, 120000);
      const titleMatch = html.match(/<meta\s+property=["']og:title["']\s+content=["']([^"']+)["']/i);
      const imageMatch = html.match(/<meta\s+property=["']og:image["']\s+content=["']([^"']+)["']/i);
      if (titleMatch?.[1]) {
        return {
          verifiedOnline: true,
          displayTitle: titleMatch[1],
          avatarUrl: imageMatch?.[1] || null,
          emotes: [],
        };
      }
    }
  } catch {}

  return { verifiedOnline: false, emotes: [] };
}

export async function getHubIntegrationsRecord(hubId: string): Promise<Record<string, any>> {
  const ds = await getReadyDb();
  if (ds) {
    try {
      const rows = await ds.query('SELECT integrations FROM anticeil_community_hubs WHERE id = $1 LIMIT 1', [
        hubId,
      ]);
      if (rows?.[0]?.integrations) {
        const parsed = parseJsonSafe<Record<string, any>>(rows[0].integrations, {});
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch {}
  }

  const memHub = runtimeCtx.memoryHubs.find((h) => h.id === hubId);
  if (memHub?.integrations && typeof memHub.integrations === 'object') {
    return memHub.integrations;
  }

  const kvInt = await kvGet<Record<string, any> | null>(`colony_integrations_${hubId}`, null);
  return kvInt && typeof kvInt === 'object' ? kvInt : {};
}

async function persistHubIntegrationsRecord(hubId: string, integrations: Record<string, any>) {
  const ds = await getReadyDb();
  if (ds) {
    try {
      await ds.query(
        'UPDATE anticeil_community_hubs SET integrations = $1, updated_at = NOW() WHERE id = $2',
        [JSON.stringify(integrations), hubId]
      );
    } catch {}
  }
  const idx = runtimeCtx.memoryHubs.findIndex((h) => h.id === hubId);
  if (idx >= 0) {
    runtimeCtx.memoryHubs[idx].integrations = integrations;
  }
  await kvSet(`colony_integrations_${hubId}`, integrations);
  emitSocket('COMMUNITY_HUB_UPDATED', { id: hubId, integrations });
  return integrations;
}

export async function saveCreatorIntegration(params: {
  hubId: string;
  provider: CreatorProvider;
  body: any;
  actorName?: string;
}) {
  const ds = await getReadyDb();
  const b = params.body || {};
  const rawInput = b.channelUrl || b.accountName || b.channelName || b.input || '';
  const norm = normalizeCreatorChannel(params.provider, rawInput);
  if (!norm.ok) {
    return { ok: false as const, status: 400, error: norm.error };
  }

  const allIntegrations = await getHubIntegrationsRecord(params.hubId);
  const prev = allIntegrations[params.provider] || {};

  const publicMeta = await verifyCreatorChannelPublic(params.provider, norm, {
    skipLookup: Boolean(b.skipPublicLookup),
  });

  const nowIso = new Date().toISOString();
  const gracePeriodDays = [1, 3, 7, 14, 30].includes(Number(b.gracePeriodDays))
    ? Number(b.gracePeriodDays)
    : Number(prev.gracePeriodDays || 7);

  const entry: Record<string, any> = {
    ...prev,
    connected: true,
    channelUrl: norm.channelUrl,
    displayTitle: publicMeta.displayTitle || b.displayTitle || prev.displayTitle || norm.accountName,
    avatarUrl: publicMeta.avatarUrl || b.avatarUrl || prev.avatarUrl || null,
    verifiedOnline: publicMeta.verifiedOnline,
    roleId: b.roleId !== undefined ? b.roleId || undefined : prev.roleId,
    roleName: b.roleName !== undefined ? b.roleName || undefined : prev.roleName,
    gracePeriodDays,
    autoAssignRole: b.autoAssignRole !== undefined ? Boolean(b.autoAssignRole) : prev.autoAssignRole !== false,
    syncEmotes:
      params.provider === 'twitch'
        ? b.syncEmotes !== undefined
          ? Boolean(b.syncEmotes)
          : Boolean(prev.syncEmotes)
        : undefined,
    notificationChannelId:
      b.notificationChannelId !== undefined ? b.notificationChannelId || undefined : prev.notificationChannelId,
    liveAnnouncementsEnabled:
      b.liveAnnouncementsEnabled !== undefined
        ? Boolean(b.liveAnnouncementsEnabled)
        : prev.liveAnnouncementsEnabled !== false,
    connectedAt: prev.connectedAt || nowIso,
    updatedAt: nowIso,
  };

  if (params.provider === 'twitch') {
    entry.accountName = norm.accountName;
  } else {
    entry.channelName = norm.accountName;
  }

  const nextAll = { ...allIntegrations, [params.provider]: entry };
  await persistHubIntegrationsRecord(params.hubId, nextAll);
  await audit(
    ds,
    params.hubId,
    'CREATOR_INTEGRATION_CONNECTED',
    params.actorName || 'Admin',
    norm.accountName,
    { provider: params.provider, channelUrl: norm.channelUrl, verifiedOnline: publicMeta.verifiedOnline }
  );

  return { ok: true as const, provider: params.provider, integration: entry, integrations: nextAll };
}

async function ensureCreatorRole(params: {
  hubId: string;
  provider: CreatorProvider;
  requestedRoleId?: string;
  requestedRoleName?: string;
  actorName?: string;
}) {
  const ds = await getReadyDb();
  const existingMemRoles = runtimeCtx.memoryRoles[params.hubId] || [];
  let dbRoles: any[] = [];
  if (ds) {
    try {
      dbRoles = await ds.query('SELECT * FROM anticeil_community_roles WHERE hub_id = $1', [params.hubId]);
    } catch {}
  }

  const targetId = params.requestedRoleId;
  if (targetId) {
    const foundDb = dbRoles.find((r) => r.id === targetId);
    if (foundDb) {
      return { id: foundDb.id, name: foundDb.name, color: foundDb.color, created: false };
    }
    const foundMem = existingMemRoles.find((r) => r.id === targetId);
    if (foundMem) {
      return { id: foundMem.id, name: foundMem.name, color: foundMem.color, created: false };
    }
  }

  const defaultName =
    params.requestedRoleName?.trim() ||
    (params.provider === 'twitch' ? 'Twitch Subscriber' : 'YouTube Member');
  const existingByName =
    dbRoles.find((r) => String(r.name || '').toLowerCase() === defaultName.toLowerCase()) ||
    existingMemRoles.find((r) => String(r.name || '').toLowerCase() === defaultName.toLowerCase());
  if (existingByName) {
    return {
      id: existingByName.id,
      name: existingByName.name,
      color: existingByName.color,
      created: false,
    };
  }

  const roleId = `role_${params.provider}_${Date.now().toString(36)}`;
  const color = params.provider === 'twitch' ? '#9146ff' : '#ef4444';
  const permissions = ['SEND_MESSAGES', 'ATTACH_FILES', 'ADD_REACTIONS'];
  const newRole = { id: roleId, hubId: params.hubId, name: defaultName, color, permissions, position: 10 };

  if (ds) {
    try {
      await ds.query(
        'INSERT INTO anticeil_community_roles (id, hub_id, name, color, permissions, position) VALUES ($1, $2, $3, $4, $5, $6)',
        [roleId, params.hubId, defaultName, color, JSON.stringify(permissions), 10]
      );
    } catch {}
  }
  if (!runtimeCtx.memoryRoles[params.hubId]) runtimeCtx.memoryRoles[params.hubId] = [];
  runtimeCtx.memoryRoles[params.hubId].push(newRole);
  await audit(ds, params.hubId, 'ROLE_CREATED', params.actorName || 'Admin', defaultName, {
    color,
    source: `${params.provider}_sync`,
  });
  emitSocket('COMMUNITY_ROLE_CREATED', { hubId: params.hubId, role: newRole });

  return { id: roleId, name: defaultName, color, created: true };
}

async function listColonyMemberRolesMap(hubId: string): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  const ds = await getReadyDb();
  if (ds) {
    try {
      const rows = await ds.query(
        'SELECT user_id, role FROM anticeil_community_members WHERE hub_id = $1',
        [hubId]
      );
      for (const r of rows || []) {
        if (r?.user_id) map.set(r.user_id, r.role || 'member');
      }
    } catch {}
  }
  const memMap = runtimeCtx.memoryHubMembers[hubId] || {};
  for (const [uid, role] of Object.entries(memMap)) {
    if (!map.has(uid)) map.set(uid, role);
  }
  return map;
}

async function assignMemberRoleDual(hubId: string, userId: string, roleId: string) {
  const ds = await getReadyDb();
  if (ds) {
    try {
      await ds.query(
        'INSERT INTO anticeil_community_members (id, hub_id, user_id, role) VALUES ($1, $2, $3, $4) ON CONFLICT (hub_id, user_id) DO UPDATE SET role = $4',
        [`mem_${hubId}_${userId}`, hubId, userId, roleId]
      );
    } catch {}
  }
  if (!runtimeCtx.memoryHubMembers[hubId]) runtimeCtx.memoryHubMembers[hubId] = {};
  runtimeCtx.memoryHubMembers[hubId][userId] = roleId;
  emitSocket('COMMUNITY_MEMBER_ROLE_UPDATED', { hubId, userId, role: roleId });
}

function isValidEmoteUrl(url: string): boolean {
  const clean = String(url || '').trim();
  return clean.startsWith('https://') || clean.startsWith('http://') || clean.startsWith('data:image/');
}

async function syncTwitchCustomEmotes(params: {
  hubId: string;
  accountName: string;
  channelUrl: string;
  explicitEmotes?: Array<{ name: string; url: string }>;
  skipPublicLookup?: boolean;
}) {
  const candidates: Array<{ name: string; url: string }> = [];

  if (Array.isArray(params.explicitEmotes)) {
    for (const item of params.explicitEmotes) {
      const cleanName = String(item?.name || '').replace(/[^a-zA-Z0-9_]/g, '').slice(0, 32);
      const cleanUrl = String(item?.url || '').trim();
      if (cleanName && isValidEmoteUrl(cleanUrl)) {
        candidates.push({ name: cleanName, url: cleanUrl });
      }
    }
  }

  if (!params.skipPublicLookup) {
    const publicMeta = await verifyCreatorChannelPublic(
      'twitch',
      { accountName: params.accountName, channelUrl: params.channelUrl },
      { fetchEmotes: true, skipLookup: false }
    );
    for (const em of publicMeta.emotes) {
      if (!candidates.some((c) => c.name.toLowerCase() === em.name.toLowerCase())) {
        candidates.push(em);
      }
    }
  }

  const ds = await getReadyDb();
  const existingEmojis: any[] = [];
  if (ds) {
    try {
      const rows = await ds.query(
        'SELECT * FROM anticeil_community_server_emojis WHERE hub_id = $1',
        [params.hubId]
      );
      existingEmojis.push(...(rows || []));
    } catch {}
  }
  const kvEmojis = await kvGet<any[]>(`colony_emojis_${params.hubId}`, []);
  const memEmojis = runtimeCtx.memoryEmojis[params.hubId] || [];
  const mergedExisting = [...existingEmojis, ...kvEmojis, ...memEmojis];

  const added: any[] = [];
  for (const cand of candidates) {
    const alreadyExists = mergedExisting.some(
      (e) => String(e?.name || '').toLowerCase() === cand.name.toLowerCase()
    );
    if (alreadyExists) continue;

    const emojiRecord = {
      id: `emj_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
      hubId: params.hubId,
      name: cand.name,
      code: `:${cand.name}:`,
      url: cand.url,
      createdAt: new Date().toISOString(),
    };

    if (ds) {
      try {
        await ds.query(
          'INSERT INTO anticeil_community_server_emojis (id, hub_id, name, code, url, created_at) VALUES ($1, $2, $3, $4, $5, NOW())',
          [emojiRecord.id, params.hubId, emojiRecord.name, emojiRecord.code, emojiRecord.url]
        );
      } catch {}
    }

    added.push(emojiRecord);
    mergedExisting.push(emojiRecord);
  }

  if (added.length > 0) {
    const deduped = Array.from(
      new Map(mergedExisting.map((e) => [String(e.name).toLowerCase(), e])).values()
    );
    runtimeCtx.memoryEmojis[params.hubId] = deduped;
    await kvSet(`colony_emojis_${params.hubId}`, deduped);
    const hubIdx = runtimeCtx.memoryHubs.findIndex((h) => h.id === params.hubId);
    if (hubIdx >= 0) {
      runtimeCtx.memoryHubs[hubIdx].emojis = deduped;
    }
    if (ds) {
      try {
        await ds.query('UPDATE anticeil_community_hubs SET emojis = $1, updated_at = NOW() WHERE id = $2', [
          JSON.stringify(deduped),
          params.hubId,
        ]);
      } catch {}
    }
  }

  return added;
}

export async function syncCreatorIntegration(params: {
  hubId: string;
  provider: CreatorProvider;
  body?: any;
  actorName?: string;
}) {
  const b = params.body || {};
  const ds = await getReadyDb();
  let allIntegrations = await getHubIntegrationsRecord(params.hubId);
  let config = allIntegrations[params.provider];

  if ((!config || !config.connected) && (b.channelUrl || b.accountName || b.channelName)) {
    const saved = await saveCreatorIntegration({
      hubId: params.hubId,
      provider: params.provider,
      body: b,
      actorName: params.actorName,
    });
    if (!saved.ok) return saved;
    allIntegrations = saved.integrations;
    config = saved.integration;
  }

  if (!config || !config.connected) {
    return {
      ok: false as const,
      status: 400,
      error: `Integrasi ${params.provider === 'twitch' ? 'Twitch' : 'YouTube'} belum dihubungkan ke Colony ini.`,
    };
  }

  const roleInfo = await ensureCreatorRole({
    hubId: params.hubId,
    provider: params.provider,
    requestedRoleId: b.roleId || config.roleId,
    requestedRoleName: b.roleName || config.roleName,
    actorName: params.actorName,
  });

  const memberRoles = await listColonyMemberRolesMap(params.hubId);
  const matchedMemberIds: string[] = [];
  const graceDays = Number(b.gracePeriodDays ?? config.gracePeriodDays ?? 7);
  const graceMs = Math.max(1, graceDays) * 24 * 60 * 60 * 1000;
  const graceMap: Record<string, string> =
    config.graceTracker && typeof config.graceTracker === 'object' ? { ...config.graceTracker } : {};

  for (const [userId, currentRole] of memberRoles.entries()) {
    if (!userId || userId.startsWith('bot_')) continue;
    const userConnectors = await kvGet<any[]>(`community_connectors_${userId}`, []);
    const hasProviderConn =
      Array.isArray(userConnectors) &&
      userConnectors.some((c) => {
        const p = String(c?.platformId || c?.provider || c?.platform || '').toLowerCase();
        return p === params.provider && c?.revoked !== true && c?.verified !== false;
      });

    if (hasProviderConn) {
      matchedMemberIds.push(userId);
      delete graceMap[userId];
      if (currentRole !== 'owner' && currentRole !== 'admin' && currentRole !== roleInfo.id) {
        await assignMemberRoleDual(params.hubId, userId, roleInfo.id);
      }
    } else if (currentRole === roleInfo.id) {
      const lostAt = graceMap[userId];
      if (!lostAt) {
        graceMap[userId] = new Date().toISOString();
      } else if (Date.now() - Date.parse(lostAt) >= graceMs) {
        await assignMemberRoleDual(params.hubId, userId, 'member');
        delete graceMap[userId];
      }
    }
  }

  const shouldSyncEmotes =
    params.provider === 'twitch' &&
    Boolean(b.syncEmotes !== undefined ? b.syncEmotes : config.syncEmotes);
  let addedEmotes: any[] = [];
  if (shouldSyncEmotes) {
    addedEmotes = await syncTwitchCustomEmotes({
      hubId: params.hubId,
      accountName: config.accountName || '',
      channelUrl: config.channelUrl || '',
      explicitEmotes: b.customEmotes,
      skipPublicLookup: Boolean(b.skipPublicLookup),
    });
  }

  const totalEmojis = (
    runtimeCtx.memoryEmojis[params.hubId] ||
    (await kvGet<any[]>(`colony_emojis_${params.hubId}`, []))
  ).length;

  const nowIso = new Date().toISOString();
  const nextConfig = {
    ...config,
    roleId: roleInfo.id,
    roleName: roleInfo.name,
    gracePeriodDays: graceDays,
    syncEmotes: params.provider === 'twitch' ? shouldSyncEmotes : undefined,
    notificationChannelId:
      b.notificationChannelId !== undefined ? b.notificationChannelId : config.notificationChannelId,
    syncedMembersCount: matchedMemberIds.length,
    syncedEmotesCount: totalEmojis,
    lastSyncedAt: nowIso,
    updatedAt: nowIso,
    graceTracker: graceMap,
  };

  const nextAll = { ...allIntegrations, [params.provider]: nextConfig };
  await persistHubIntegrationsRecord(params.hubId, nextAll);
  await audit(
    ds,
    params.hubId,
    'CREATOR_INTEGRATION_SYNCED',
    params.actorName || 'Admin',
    roleInfo.name,
    {
      provider: params.provider,
      roleId: roleInfo.id,
      syncedMembersCount: matchedMemberIds.length,
      addedEmotesCount: addedEmotes.length,
    }
  );

  return {
    ok: true as const,
    provider: params.provider,
    role: roleInfo,
    integration: nextConfig,
    integrations: nextAll,
    syncedMembersCount: matchedMemberIds.length,
    matchedMemberIds,
    syncedEmotesCount: addedEmotes.length,
    addedEmotes,
  };
}

export async function announceCreatorLiveTest(params: {
  hubId: string;
  provider: CreatorProvider;
  body?: any;
  actorName?: string;
}) {
  const b = params.body || {};
  const ds = await getReadyDb();
  const allIntegrations = await getHubIntegrationsRecord(params.hubId);
  const config = allIntegrations[params.provider];
  if (!config || !config.connected) {
    return {
      ok: false as const,
      status: 400,
      error: `Integrasi ${params.provider === 'twitch' ? 'Twitch' : 'YouTube'} belum terhubung.`,
    };
  }

  const targetChannelId = b.channelId || config.notificationChannelId;
  if (!targetChannelId) {
    return {
      ok: false as const,
      status: 400,
      error: 'Pilih saluran notifikasi terlebih dahulu sebelum mengirim uji pengumuman live.',
    };
  }

  const creatorLabel =
    config.displayTitle || config.accountName || config.channelName || params.provider;
  const streamUrl =
    b.streamUrl ||
    config.channelUrl ||
    (params.provider === 'twitch' ? `https://twitch.tv/${config.accountName}` : 'https://youtube.com');
  const title =
    String(b.title || '').trim() ||
    (params.provider === 'twitch'
      ? `${creatorLabel} sedang LIVE di Twitch!`
      : `${creatorLabel} merilis siaran / video baru di YouTube!`);

  const msgId = `msg-live-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
  const nowIso = new Date().toISOString();
  const attachments = [
    {
      type: 'embed',
      title,
      url: streamUrl,
      description: `Notifikasi otomatis dari integrasi ${params.provider === 'twitch' ? 'Twitch Creator' : 'YouTube Creator'} • ${streamUrl}`,
      color: params.provider === 'twitch' ? '#9146ff' : '#ef4444',
    },
  ];
  const liveMessage = {
    id: msgId,
    channelId: targetChannelId,
    senderId: `bot-${params.provider}`,
    senderName: params.provider === 'twitch' ? 'Twitch Live' : 'YouTube Creator',
    senderEmail: `${params.provider}@anticeil.internal`,
    senderAvatar: config.avatarUrl || null,
    senderRole: 'bot',
    content: `**${title}**\nTonton sekarang: ${streamUrl}`,
    createdAt: nowIso,
    attachments,
    reactions: {},
    replyTo: null,
  };

  if (ds) {
    try {
      await ds.query(
        `INSERT INTO anticeil_community_messages
         (id, channel_id, sender_id, sender_name, sender_email, sender_avatar, sender_role, content, attachments, reactions, created_at, reply_to)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
        [
          liveMessage.id,
          liveMessage.channelId,
          liveMessage.senderId,
          liveMessage.senderName,
          liveMessage.senderEmail,
          liveMessage.senderAvatar,
          liveMessage.senderRole,
          liveMessage.content,
          JSON.stringify(liveMessage.attachments),
          JSON.stringify(liveMessage.reactions),
          liveMessage.createdAt,
          null,
        ]
      );
    } catch {}
  }

  if (!runtimeCtx.memoryMessages[targetChannelId]) {
    runtimeCtx.memoryMessages[targetChannelId] = [];
  }
  runtimeCtx.memoryMessages[targetChannelId].push(liveMessage);
  emitSocket('COMMUNITY_CHAT_MESSAGE', liveMessage);

  // If the live notification channel is followed elsewhere, cross-post cleanly
  await deliverFollowedChannelCrossposts({
    sourceChannelId: targetChannelId,
    sourceMessage: liveMessage,
  });

  await audit(
    ds,
    params.hubId,
    'CREATOR_LIVE_TEST_SENT',
    params.actorName || 'Admin',
    creatorLabel,
    { provider: params.provider, channelId: targetChannelId }
  );

  return { ok: true as const, message: liveMessage };
}

export async function disconnectCreatorIntegration(params: {
  hubId: string;
  provider: CreatorProvider;
  actorName?: string;
}) {
  const ds = await getReadyDb();
  const allIntegrations = await getHubIntegrationsRecord(params.hubId);
  const nextAll = { ...allIntegrations };
  delete nextAll[params.provider];
  await persistHubIntegrationsRecord(params.hubId, nextAll);
  await audit(
    ds,
    params.hubId,
    'CREATOR_INTEGRATION_DISCONNECTED',
    params.actorName || 'Admin',
    params.provider,
    { provider: params.provider }
  );
  return { ok: true as const, provider: params.provider, integrations: nextAll };
}
