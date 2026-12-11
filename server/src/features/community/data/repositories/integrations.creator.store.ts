import { kvGet, kvSet } from '../../../../core/infrastructure/db';
import { emitSocket, getCommunityRuntimeContext, getReadyDb, parseJsonSafe } from './integrations.runtime';

export async function getHubIntegrationsRecord(hubId: string): Promise<Record<string, any>> {
  const runtimeCtx = getCommunityRuntimeContext();
  const ds = await getReadyDb();
  if (ds) {
    try {
      const rows = await ds.query('SELECT integrations FROM anticeil_community_hubs WHERE id = $1 LIMIT 1', [
        hubId,
      ]);
      if (rows?.[0]?.integrations) {
        const parsed = parseJsonSafe<Record<string, any>>(rows[0].integrations, {});
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch {}
  }

  const memHub = runtimeCtx.memoryHubs.find((h) => h.id === hubId);
  if (memHub?.integrations && typeof memHub.integrations === 'object') {
    return memHub.integrations;
  }

  const kvInt = await kvGet<Record<string, any> | null>(`colony_integrations_${hubId}`, null);
  return kvInt && typeof kvInt === 'object' ? kvInt : {};
}

export async function persistHubIntegrationsRecord(hubId: string, integrations: Record<string, any>) {
  const runtimeCtx = getCommunityRuntimeContext();
  const ds = await getReadyDb();
  if (ds) {
    try {
      await ds.query(
        'UPDATE anticeil_community_hubs SET integrations = $1, updated_at = NOW() WHERE id = $2',
        [JSON.stringify(integrations), hubId]
      );
    } catch {}
  }
  const idx = runtimeCtx.memoryHubs.findIndex((h) => h.id === hubId);
  if (idx >= 0) {
    runtimeCtx.memoryHubs[idx].integrations = integrations;
  }
  await kvSet(`colony_integrations_${hubId}`, integrations);
  emitSocket('COMMUNITY_HUB_UPDATED', { id: hubId, integrations });
  return integrations;
}
