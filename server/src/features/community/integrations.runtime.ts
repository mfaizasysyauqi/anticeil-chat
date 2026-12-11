export type CreatorProvider = 'twitch' | 'youtube';

export interface CommunityRuntimeContext {
  app?: any;
  ensureTables?: () => Promise<void>;
  getDb?: () => Promise<any>;
  isDbReady?: () => boolean;
  recordAuditLog?: (
    ds: any,
    hubId: string,
    action: string,
    actorName?: string,
    targetName?: string,
    details?: any
  ) => Promise<any>;
  memoryHubs: any[];
  memoryChannels: any[];
  memoryMessages: Record<string, any[]>;
  memoryHubMembers: Record<string, Record<string, string>>;
  memoryRoles: Record<string, any[]>;
  memoryEmojis: Record<string, any[]>;
}

const defaultCtx: CommunityRuntimeContext = {
  memoryHubs: [],
  memoryChannels: [],
  memoryMessages: {},
  memoryHubMembers: {},
  memoryRoles: {},
  memoryEmojis: {},
};

let runtimeCtx: CommunityRuntimeContext = defaultCtx;

export function registerCommunityRuntimeContext(ctx: CommunityRuntimeContext) {
  runtimeCtx = ctx || defaultCtx;
}

export function getCommunityRuntimeContext(): CommunityRuntimeContext {
  return runtimeCtx;
}

export function dbOnline(): boolean {
  return Boolean(runtimeCtx.isDbReady?.());
}

export async function getReadyDb(): Promise<any | null> {
  if (runtimeCtx.ensureTables) {
    await runtimeCtx.ensureTables();
  }
  if (!runtimeCtx.getDb || !dbOnline()) return null;
  try {
    return await runtimeCtx.getDb();
  } catch {
    return null;
  }
}

export async function audit(
  ds: any,
  hubId: string,
  action: string,
  actorName?: string,
  targetName?: string,
  details?: any
) {
  if (runtimeCtx.recordAuditLog) {
    await runtimeCtx.recordAuditLog(ds, hubId, action, actorName, targetName, details);
  }
}

export function parseJsonSafe<T = any>(val: any, fallback: T): T {
  if (val === undefined || val === null) return fallback;
  if (typeof val !== 'string') return val as T;
  try {
    return JSON.parse(val) as T;
  } catch {
    return fallback;
  }
}

export function emitSocket(event: string, payload: any) {
  try {
    runtimeCtx.app?.io?.emit(event, payload);
  } catch {}
}

export function getChannelNameSync(channelId: string, fallback = 'general'): string {
  const ch = runtimeCtx.memoryChannels.find((c) => c?.id === channelId);
  return ch?.name || fallback;
}

export function getColonyMetaSync(colonyId: string): { name: string; icon: string | null } {
  const hub = runtimeCtx.memoryHubs.find((h) => h?.id === colonyId);
  return {
    name: hub?.name || 'Colony',
    icon: hub?.iconUrl || null,
  };
}
