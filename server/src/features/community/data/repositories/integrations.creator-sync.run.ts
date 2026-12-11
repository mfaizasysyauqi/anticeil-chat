import { kvGet } from '../../../../core/infrastructure/db';
import {
  getHubIntegrationsRecord,
  persistHubIntegrationsRecord,
  saveCreatorIntegration,
} from './integrations.creator';
import { audit, getCommunityRuntimeContext, getReadyDb } from './integrations.runtime';
import type { CreatorProvider } from './integrations.runtime';
import { assignMemberRoleDual, ensureCreatorRole, listColonyMemberRolesMap } from './integrations.creator-sync.roles';
import { syncTwitchCustomEmotes } from './integrations.creator-sync.emotes';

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
