import crypto from 'crypto';
import { kvGet, kvSet } from '../../../../core/infrastructure/db';
import {
  audit,
  emitSocket,
  getChannelNameSync,
  getColonyMetaSync,
  getCommunityRuntimeContext,
  getReadyDb,
} from './integrations.runtime';

// ── FOLLOWED CHANNELS & AUTOMATIC ANNOUNCEMENT CROSS-POSTING ──

export async function listAnnouncementChannels() {
  const runtimeCtx = getCommunityRuntimeContext();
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

export async function isPublicFollowableSourceChannel(sourceChannelId: string): Promise<boolean> {
  const runtimeCtx = getCommunityRuntimeContext();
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
  const runtimeCtx = getCommunityRuntimeContext();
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
