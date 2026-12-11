import { kvGet, kvSet } from '../../../../core/infrastructure/db';
import { getChannelNameSync } from './integrations.runtime';

export function formatWebhookRecord(row: any, extras: { colonyName?: string; colonyIcon?: string | null; channelName?: string } = {}) {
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

export async function syncWebhookKv(webhook: any) {
  const key = `colony_webhooks_${webhook.colonyId}`;
  const list = await kvGet<any[]>(key, []);
  const safe = Array.isArray(list) ? list : [];
  const next = [webhook, ...safe.filter((w) => w.id !== webhook.id)];
  await kvSet(key, next);
  await kvSet(`colony_webhook_by_id_${webhook.id}`, webhook);
  return webhook;
}
