import crypto from 'crypto';
import { kvGet, kvSet } from '../../infrastructure/db';
import {
  getHubIntegrationsRecord,
  persistHubIntegrationsRecord,
  saveCreatorIntegration,
  verifyCreatorChannelPublic,
} from './integrations.creator';
import {
  audit,
  emitSocket,
  getCommunityRuntimeContext,
  getReadyDb,
} from './integrations.runtime';
import type { CreatorProvider } from './integrations.runtime';

async function ensureCreatorRole(params: {
  hubId: string;
  provider: CreatorProvider;
  requestedRoleId?: string;
  requestedRoleName?: string;
  actorName?: string;
}) {
  const runtimeCtx = getCommunityRuntimeContext();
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
  const runtimeCtx = getCommunityRuntimeContext();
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
  const runtimeCtx = getCommunityRuntimeContext();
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
  const runtimeCtx = getCommunityRuntimeContext();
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
  const runtimeCtx = getCommunityRuntimeContext();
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
