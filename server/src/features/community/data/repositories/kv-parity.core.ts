import { kvGet, kvSet } from '../../../../core/infrastructure/db';

const hydratedFlags = new Set<string>();

/**
 * Hydrates in-memory community stores once from persistent KV storage so
 * restarts do not lose offline-mode state.
 */
export async function hydrateCommunityMemoryFromKv(stores: {
  memoryHubs: any[];
  memoryChannels: any[];
  memoryMessages: Record<string, any[]>;
  memoryRoles: Record<string, any[]>;
  memoryInvites: Record<string, any[]>;
  memoryBans: Record<string, any[]>;
  memoryHubMembers: Record<string, Record<string, string>>;
  memorySounds: Record<string, any[]>;
  memoryStickers: Record<string, any[]>;
  memoryChannelReads: Record<string, Record<string, string>>;
}): Promise<void> {
  if (hydratedFlags.has('core')) return;
  hydratedFlags.add('core');

  const [hubs, channels, messages, roles, invites, bans, members, sounds, stickers, reads] =
    await Promise.all([
      kvGet<any[]>('colony_hubs_kv', []),
      kvGet<any[]>('colony_channels_kv', []),
      kvGet<Record<string, any[]>>('colony_messages_kv', {}),
      kvGet<Record<string, any[]>>('colony_roles_kv', {}),
      kvGet<Record<string, any[]>>('colony_invites_kv', {}),
      kvGet<Record<string, any[]>>('colony_bans_kv', {}),
      kvGet<Record<string, Record<string, string>>>('colony_members_kv', {}),
      kvGet<Record<string, any[]>>('colony_sounds_kv', {}),
      kvGet<Record<string, any[]>>('colony_stickers_kv', {}),
      kvGet<Record<string, Record<string, string>>>('colony_channel_reads_kv', {}),
    ]);

  if (Array.isArray(hubs) && hubs.length > 0 && stores.memoryHubs.length === 0) {
    stores.memoryHubs.push(...hubs);
  }
  if (Array.isArray(channels) && channels.length > 0 && stores.memoryChannels.length === 0) {
    stores.memoryChannels.push(...channels);
  }
  if (messages && typeof messages === 'object') Object.assign(stores.memoryMessages, messages);
  if (roles && typeof roles === 'object') Object.assign(stores.memoryRoles, roles);
  if (invites && typeof invites === 'object') Object.assign(stores.memoryInvites, invites);
  if (bans && typeof bans === 'object') Object.assign(stores.memoryBans, bans);
  if (members && typeof members === 'object') Object.assign(stores.memoryHubMembers, members);
  if (sounds && typeof sounds === 'object') Object.assign(stores.memorySounds, sounds);
  if (stickers && typeof stickers === 'object') Object.assign(stores.memoryStickers, stickers);
  if (reads && typeof reads === 'object') Object.assign(stores.memoryChannelReads, reads);
}

export async function persistCoreStoreKv(name: string, data: any): Promise<void> {
  await kvSet(`colony_${name}_kv`, data);
}
