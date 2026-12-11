import crypto from 'crypto';
import { kvGet, kvSet } from '../../infrastructure/db';
import { isAnonId, parseJsonSafe } from './notifications-audit.shared';

export interface AuditActorIdentity {
  actorId: string | null;
  actorName: string;
  actorAvatar: string | null;
}

export async function resolveActorIdentity(params: {
  req?: any;
  ds?: any;
  dbReady?: boolean;
  getDbUserProfile?: (ds: any, userId: string) => Promise<any>;
  getReqUserId?: (req: any) => string;
  fallbackName?: string;
}): Promise<AuditActorIdentity> {
  const { req, ds, getDbUserProfile, getReqUserId, fallbackName } = params;
  const principal = req?.principal || {};
  const userId =
    (getReqUserId ? getReqUserId(req) : null) ||
    principal?.id ||
    principal?.sub ||
    req?.user?.id ||
    null;

  const resolvedId = userId && !isAnonId(String(userId)) ? String(userId) : null;

  let profile: any = null;
  if (resolvedId && getDbUserProfile) {
    try {
      profile = await getDbUserProfile(ds, resolvedId);
    } catch {}
  }

  let kvProfile: any = null;
  let kvIdentityMeta: any = null;
  if (resolvedId) {
    kvProfile = await kvGet<any>(`user_profile_kv_${resolvedId}`, null);
    kvIdentityMeta = await kvGet<any>(`identity_meta_kv_${resolvedId}`, null);
  }

  const principalName =
    principal?.name ||
    [principal?.firstName, principal?.lastName].filter(Boolean).join(' ').trim() ||
    principal?.username ||
    (principal?.email ? String(principal.email).split('@')[0] : '');

  const cleanFallback =
    fallbackName && fallbackName !== 'Admin' && fallbackName !== 'Pengguna' ? fallbackName : '';

  const actorName =
    (kvIdentityMeta?.displayName && String(kvIdentityMeta.displayName).trim()) ||
    (profile?.name && String(profile.name).trim()) ||
    (kvProfile?.displayName && String(kvProfile.displayName).trim()) ||
    (kvProfile?.name && String(kvProfile.name).trim()) ||
    (principalName && String(principalName).trim()) ||
    cleanFallback ||
    fallbackName ||
    'Anggota Colony';

  const actorAvatar =
    profile?.avatar || kvProfile?.avatarUrl || principal?.imageUrl || null;

  return {
    actorId: resolvedId,
    actorName,
    actorAvatar,
  };
}

const HUB_FIELD_LABELS: Record<string, string> = {
  name: 'Nama Colony',
  description: 'Deskripsi',
  iconUrl: 'Ikon Colony',
  color: 'Warna Aksen',
  tags: 'Tag Komunitas',
  customInviteVanity: 'Tautan Undangan Khusus',
  isPublic: 'Visibilitas Publik',
  visibility: 'Visibilitas',
  verificationLevel: 'Tingkat Verifikasi',
  defaultNotificationLevel: 'Notifikasi Bawaan',
  afkTimeout: 'Batas Waktu AFK',
  afkChannelId: 'Channel AFK',
  systemChannelId: 'Channel Sistem',
  rulesChannelId: 'Channel Peraturan',
};

export function buildHubUpdateChanges(oldHub: any, patch: any): {
  changes: Array<{ field: string; label: string; oldValue: any; newValue: any }>;
  summaryFields: string[];
} {
  const changes: Array<{ field: string; label: string; oldValue: any; newValue: any }> = [];
  const base = oldHub || {};
  const next = patch || {};

  for (const key of Object.keys(HUB_FIELD_LABELS)) {
    if (next[key] === undefined) continue;
    const prevVal = base[key] ?? null;
    const nextVal = next[key] ?? null;
    if (JSON.stringify(prevVal) === JSON.stringify(nextVal)) continue;
    changes.push({
      field: key,
      label: HUB_FIELD_LABELS[key],
      oldValue: prevVal,
      newValue: nextVal,
    });
  }

  for (const extraKey of [
    'onboarding',
    'safetySettings',
    'serverTag',
    'accessSettings',
    'installedApps',
    'engagementSettings',
    'communitySettings',
  ]) {
    if (next[extraKey] !== undefined) {
      changes.push({
        field: extraKey,
        label: extraKey,
        oldValue: null,
        newValue: next[extraKey],
      });
    }
  }

  return {
    changes,
    summaryFields: changes.map((c) => c.label),
  };
}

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
