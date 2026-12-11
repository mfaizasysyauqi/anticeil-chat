import { kvGet, kvSet } from '../../../../core/infrastructure/db';

export async function getTemplateKv(codeOrHubId: string, byHub = false): Promise<any | null> {
  const all = await kvGet<any[]>('colony_templates_kv', []);
  const items = Array.isArray(all) ? all : [];
  return (
    items.find((t) => (byHub ? t?.hubId === codeOrHubId : t?.code === codeOrHubId)) || null
  );
}

export async function upsertTemplateKv(tpl: any): Promise<any> {
  const all = await kvGet<any[]>('colony_templates_kv', []);
  const filtered = (Array.isArray(all) ? all : []).filter(
    (t) => t?.code !== tpl.code && t?.hubId !== tpl.hubId
  );
  await kvSet('colony_templates_kv', [tpl, ...filtered]);
  return tpl;
}

export async function deleteTemplateKv(hubId: string): Promise<void> {
  const all = await kvGet<any[]>('colony_templates_kv', []);
  await kvSet(
    'colony_templates_kv',
    (Array.isArray(all) ? all : []).filter((t) => t?.hubId !== hubId)
  );
}
