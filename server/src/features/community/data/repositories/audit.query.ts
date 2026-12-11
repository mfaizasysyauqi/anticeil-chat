import { kvGet } from '../../../../core/infrastructure/db';
import { parseJsonSafe } from './notifications-audit.shared';

export async function queryColonyAuditLogs(params: {
  ds: any;
  dbReady: boolean;
  memoryAuditLog: Record<string, any[]>;
  memoryHubs?: any[];
  hubId: string;
  userId?: string;
  action?: string;
  q?: string;
  limit?: number;
  offset?: number;
}): Promise<{ items: any[]; total: number }> {
  const {
    ds,
    dbReady,
    memoryAuditLog,
    memoryHubs = [],
    hubId,
    userId,
    action,
    q,
    limit = 50,
    offset = 0,
  } = params;

  let isRoyalHub = false;
  let hubName = memoryHubs.find((h) => h?.id === hubId)?.name || null;

  if (ds && dbReady) {
    try {
      const hubRows = await ds.query(
        'SELECT name, tier FROM anticeil_community_hubs WHERE id = $1 LIMIT 1',
        [hubId]
      );
      if (hubRows?.[0]) {
        isRoyalHub = hubRows[0].tier === 'royal';
        if (!hubName && hubRows[0].name) hubName = hubRows[0].name;
      }
    } catch {}
  }

  const retentionDays = isRoyalHub ? 365 : 90;
  const cutoffIso = new Date(Date.now() - retentionDays * 86400 * 1000).toISOString();

  const merged = new Map<string, any>();

  if (ds && dbReady) {
    try {
      const rows = await ds.query(
        `SELECT * FROM anticeil_community_audit_log
         WHERE hub_id = $1 AND created_at >= $2
         ORDER BY created_at DESC LIMIT 300`,
        [hubId, cutoffIso]
      );
      for (const r of rows || []) {
        const mapped = {
          id: r.id,
          hubId: r.hub_id,
          action: r.action,
          actorId: r.actor_id || null,
          actorName: r.actor_name,
          actorAvatar: r.actor_avatar || null,
          targetId: r.target_id || null,
          targetName: r.target_name === hubId && hubName ? hubName : r.target_name,
          details: parseJsonSafe(r.details, {}),
          createdAt:
            r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
        };
        merged.set(mapped.id, mapped);
      }
    } catch {}
  }

  const kvEntries = await kvGet<any[]>(`colony_audit_log_${hubId}`, []);
  const memEntries = memoryAuditLog[hubId] || [];
  for (const raw of [...memEntries, ...(Array.isArray(kvEntries) ? kvEntries : [])]) {
    if (!raw?.id || merged.has(raw.id)) continue;
    const createdAt = raw.createdAt || new Date().toISOString();
    if (createdAt < cutoffIso) continue;
    merged.set(raw.id, {
      ...raw,
      targetName: raw.targetName === hubId && hubName ? hubName : raw.targetName,
      details: parseJsonSafe(raw.details, {}),
    });
  }

  let items = Array.from(merged.values()).sort(
    (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)
  );

  if (userId && userId !== 'all') {
    const uNeedle = String(userId).toLowerCase();
    items = items.filter(
      (item) =>
        String(item.actorId || '').toLowerCase() === uNeedle ||
        String(item.actorName || '').toLowerCase() === uNeedle
    );
  }

  if (action && action !== 'all') {
    const aNeedle = String(action).toLowerCase();
    items = items.filter((item) => {
      const act = String(item.action || '').toLowerCase();
      if (aNeedle === 'server') {
        return (
          act.includes('hub') ||
          act.includes('boost') ||
          act.includes('safety') ||
          act.includes('onboarding') ||
          act.includes('tag') ||
          act.includes('access') ||
          act.includes('engagement') ||
          act.includes('community') ||
          act.includes('template')
        );
      }
      if (aNeedle === 'roles') return act.includes('role') || act.includes('permission');
      if (aNeedle === 'moderation')
        return (
          act.includes('ban') ||
          act.includes('kick') ||
          act.includes('automod') ||
          act.includes('timeout') ||
          act.includes('warn') ||
          act.includes('safety') ||
          act.includes('raid') ||
          act.includes('pause') ||
          act.includes('prune') ||
          act.includes('report') ||
          act.includes('message_deleted')
        );
      if (aNeedle === 'channels') return act.includes('channel') || act.includes('pin');
      if (aNeedle === 'expressions')
        return act.includes('emoji') || act.includes('sticker') || act.includes('sound');
      if (aNeedle === 'invites') return act.includes('invite');
      if (aNeedle === 'webhooks') return act.includes('webhook');
      if (aNeedle === 'apps') return act.includes('app') || act.includes('integration');
      return act === aNeedle || act.includes(aNeedle);
    });
  }

  if (q && String(q).trim()) {
    const qNeedle = String(q).trim().toLowerCase();
    items = items.filter((item) => {
      const hay = [
        item.action,
        item.actorName,
        item.targetName,
        typeof item.details === 'string' ? item.details : JSON.stringify(item.details || {}),
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(qNeedle);
    });
  }

  const total = items.length;
  const safeOffset = Math.max(0, Number(offset) || 0);
  const safeLimit = Math.min(200, Math.max(1, Number(limit) || 50));
  return {
    items: items.slice(safeOffset, safeOffset + safeLimit),
    total,
  };
}
