import crypto from 'crypto';
import { dbQuery, kvGet, kvSet, sharedMemoryKv } from '../../../../core/infrastructure/db';
import { audit, emitSocket, getChannelNameSync, getReadyDb } from './integrations.runtime';
import { findWebhookRecord } from './integrations.webhooks.query';
import { formatWebhookRecord, syncWebhookKv } from './integrations.webhooks.shared';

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
