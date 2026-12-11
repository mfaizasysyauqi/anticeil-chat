import crypto from 'crypto';
import { dbQuery, kvGet, kvSet, sharedMemoryKv } from '../../infrastructure/db';
import {
  audit,
  emitSocket,
  getChannelNameSync,
  getColonyMetaSync,
  getReadyDb,
} from './integrations.runtime';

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
