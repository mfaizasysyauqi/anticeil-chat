import { kvGet, sharedMemoryKv } from '../../../../core/infrastructure/db';
import { getChannelNameSync, getColonyMetaSync, getReadyDb } from './integrations.runtime';
import { formatWebhookRecord } from './integrations.webhooks.shared';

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

export async function findWebhookRecord(colonyId: string, webhookId: string) {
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
