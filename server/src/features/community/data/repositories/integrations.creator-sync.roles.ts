import { audit, emitSocket, getCommunityRuntimeContext, getReadyDb } from './integrations.runtime';
import type { CreatorProvider } from './integrations.runtime';

export async function ensureCreatorRole(params: {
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

export async function listColonyMemberRolesMap(hubId: string): Promise<Map<string, string>> {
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

export async function assignMemberRoleDual(hubId: string, userId: string, roleId: string) {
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
