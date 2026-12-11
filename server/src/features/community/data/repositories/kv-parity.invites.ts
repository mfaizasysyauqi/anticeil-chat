import { kvGet, kvSet } from '../../../../core/infrastructure/db';

export async function listServerInvitesKv(userId: string): Promise<any[]> {
  const all = await kvGet<any[]>('colony_server_invites_kv', []);
  return (Array.isArray(all) ? all : []).filter(
    (inv) => inv?.recipientId === userId || inv?.receiverId === userId
  );
}

export async function addServerInviteKv(invite: any): Promise<void> {
  const all = await kvGet<any[]>('colony_server_invites_kv', []);
  await kvSet('colony_server_invites_kv', [invite, ...(Array.isArray(all) ? all : [])].slice(0, 200));
}

export async function updateServerInviteStatusKv(id: string, status: string): Promise<any | null> {
  const all = await kvGet<any[]>('colony_server_invites_kv', []);
  let matched: any = null;
  const next = (Array.isArray(all) ? all : []).map((inv) => {
    if (inv?.id === id) {
      matched = { ...inv, status };
      return matched;
    }
    return inv;
  });
  await kvSet('colony_server_invites_kv', next);
  return matched;
}

export async function listCollectionKv(key: string): Promise<any[]> {
  const list = await kvGet<any[]>(key, []);
  return Array.isArray(list) ? list : [];
}

export async function upsertCollectionKv(key: string, item: any): Promise<any> {
  const list = await listCollectionKv(key);
  const idx = list.findIndex((x) => x?.id === item.id);
  const next = idx >= 0 ? list.map((x) => (x?.id === item.id ? { ...x, ...item } : x)) : [item, ...list];
  await kvSet(key, next);
  return idx >= 0 ? next[idx] : item;
}

export async function deleteCollectionKv(key: string, id: string): Promise<void> {
  const list = await listCollectionKv(key);
  await kvSet(
    key,
    list.filter((x) => x?.id !== id)
  );
}
