import { audit, getReadyDb } from './integrations.runtime';
import type { CreatorProvider } from './integrations.runtime';
import { normalizeCreatorChannel } from './integrations.creator.normalize';
import { getHubIntegrationsRecord, persistHubIntegrationsRecord } from './integrations.creator.store';
import { verifyCreatorChannelPublic } from './integrations.creator.verify';

export async function saveCreatorIntegration(params: {
  hubId: string;
  provider: CreatorProvider;
  body: any;
  actorName?: string;
}) {
  const ds = await getReadyDb();
  const b = params.body || {};
  const rawInput = b.channelUrl || b.accountName || b.channelName || b.input || '';
  const norm = normalizeCreatorChannel(params.provider, rawInput);
  if (!norm.ok) {
    return { ok: false as const, status: 400, error: norm.error };
  }

  const allIntegrations = await getHubIntegrationsRecord(params.hubId);
  const prev = allIntegrations[params.provider] || {};

  const publicMeta = await verifyCreatorChannelPublic(params.provider, norm, {
    skipLookup: Boolean(b.skipPublicLookup),
  });

  const nowIso = new Date().toISOString();
  const gracePeriodDays = [1, 3, 7, 14, 30].includes(Number(b.gracePeriodDays))
    ? Number(b.gracePeriodDays)
    : Number(prev.gracePeriodDays || 7);

  const entry: Record<string, any> = {
    ...prev,
    connected: true,
    channelUrl: norm.channelUrl,
    displayTitle: publicMeta.displayTitle || b.displayTitle || prev.displayTitle || norm.accountName,
    avatarUrl: publicMeta.avatarUrl || b.avatarUrl || prev.avatarUrl || null,
    verifiedOnline: publicMeta.verifiedOnline,
    roleId: b.roleId !== undefined ? b.roleId || undefined : prev.roleId,
    roleName: b.roleName !== undefined ? b.roleName || undefined : prev.roleName,
    gracePeriodDays,
    autoAssignRole: b.autoAssignRole !== undefined ? Boolean(b.autoAssignRole) : prev.autoAssignRole !== false,
    syncEmotes:
      params.provider === 'twitch'
        ? b.syncEmotes !== undefined
          ? Boolean(b.syncEmotes)
          : Boolean(prev.syncEmotes)
        : undefined,
    notificationChannelId:
      b.notificationChannelId !== undefined ? b.notificationChannelId || undefined : prev.notificationChannelId,
    liveAnnouncementsEnabled:
      b.liveAnnouncementsEnabled !== undefined
        ? Boolean(b.liveAnnouncementsEnabled)
        : prev.liveAnnouncementsEnabled !== false,
    connectedAt: prev.connectedAt || nowIso,
    updatedAt: nowIso,
  };

  if (params.provider === 'twitch') {
    entry.accountName = norm.accountName;
  } else {
    entry.channelName = norm.accountName;
  }

  const nextAll = { ...allIntegrations, [params.provider]: entry };
  await persistHubIntegrationsRecord(params.hubId, nextAll);
  await audit(
    ds,
    params.hubId,
    'CREATOR_INTEGRATION_CONNECTED',
    params.actorName || 'Admin',
    norm.accountName,
    { provider: params.provider, channelUrl: norm.channelUrl, verifiedOnline: publicMeta.verifiedOnline }
  );

  return { ok: true as const, provider: params.provider, integration: entry, integrations: nextAll };
}
