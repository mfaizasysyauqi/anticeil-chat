import crypto from 'crypto';
import { kvGet, kvSet } from '../../../../core/infrastructure/db';

export async function recordColonyAuditLog(params: {
  ds: any;
  dbReady: boolean;
  app?: any;
  memoryAuditLog: Record<string, any[]>;
  hubId: string;
  action: string;
  actorId?: string | null;
  actorName?: string | null;
  actorAvatar?: string | null;
  targetId?: string | null;
  targetName?: string | null;
  details?: any;
}) {
  const {
    ds,
    dbReady,
    app,
    memoryAuditLog,
    hubId,
    action,
    memoryAuditLog: memStore,
  } = params;

  const rawDetails =
    params.details && typeof params.details === 'object' ? { ...params.details } : {};
  const metaActorId = rawDetails._actorId || params.actorId || null;
  const metaActorAvatar = rawDetails._actorAvatar || params.actorAvatar || null;
  const metaTargetId = rawDetails._targetId || params.targetId || null;
  delete rawDetails._actorId;
  delete rawDetails._actorAvatar;
  delete rawDetails._targetId;

  const id = `aud_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`;
  const createdAt = new Date().toISOString();
  const entry = {
    id,
    hubId,
    action,
    actorId: metaActorId,
    actorName: params.actorName || 'Anggota Colony',
    actorAvatar: metaActorAvatar,
    targetId: metaTargetId,
    targetName: params.targetName || '',
    details: rawDetails,
    createdAt,
  };

  if (ds && dbReady) {
    try {
      await ds.query(
        `INSERT INTO anticeil_community_audit_log
          (id, hub_id, action, actor_id, actor_name, actor_avatar, target_id, target_name, details, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
        [
          id,
          hubId,
          action,
          metaActorId,
          entry.actorName,
          metaActorAvatar,
          metaTargetId,
          entry.targetName,
          JSON.stringify(rawDetails),
          createdAt,
        ]
      );
    } catch {
      try {
        await ds.query(
          'INSERT INTO anticeil_community_audit_log (id, hub_id, action, actor_name, target_name, details, created_at) VALUES ($1, $2, $3, $4, $5, $6, $7)',
          [id, hubId, action, entry.actorName, entry.targetName, JSON.stringify(rawDetails), createdAt]
        );
      } catch {}
    }
  }

  if (!memStore[hubId]) memStore[hubId] = [];
  memStore[hubId].unshift(entry);
  if (memStore[hubId].length > 200) memStore[hubId].pop();

  const kvKey = `colony_audit_log_${hubId}`;
  const existingKv = await kvGet<any[]>(kvKey, []);
  const nextKv = [entry, ...(Array.isArray(existingKv) ? existingKv : []).filter((e) => e?.id !== id)].slice(
    0,
    300
  );
  await kvSet(kvKey, nextKv);

  if (app?.io) {
    app.io.emit('COMMUNITY_AUDIT_LOG_ENTRY', entry);
  }
  return entry;
}
