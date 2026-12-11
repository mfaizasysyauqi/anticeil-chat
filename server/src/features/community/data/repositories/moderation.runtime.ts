import type { ModerationRuntimeCtx } from '../../domain/entities/moderation-runtime.types';

export type { ModerationRuntimeCtx };

let sharedModerationCtx: Omit<ModerationRuntimeCtx, 'ds' | 'dbReady'> & {
  getDb?: () => Promise<any>;
  isDbReady?: () => boolean;
} | null = null;

/** Registers live runtime stores from community.engine.js for shared moderation routes. */
export function registerModerationRuntimeContext(
  ctx: Omit<ModerationRuntimeCtx, 'ds' | 'dbReady'> & {
    getDb?: () => Promise<any>;
    isDbReady?: () => boolean;
  }
) {
  sharedModerationCtx = ctx;
}

/** Resolves a ModerationRuntimeCtx usable inside standalone Fastify route plugins. */
export async function getModerationRuntimeContext(appFallback?: any): Promise<ModerationRuntimeCtx> {
  const ds = sharedModerationCtx?.getDb ? await sharedModerationCtx.getDb() : null;
  const dbReady = sharedModerationCtx?.isDbReady ? Boolean(sharedModerationCtx.isDbReady()) : false;
  return {
    ds,
    dbReady,
    app: sharedModerationCtx?.app || appFallback,
    memoryHubs: sharedModerationCtx?.memoryHubs,
    memoryChannels: sharedModerationCtx?.memoryChannels,
    memoryMessages: sharedModerationCtx?.memoryMessages,
    memoryHubMembers: sharedModerationCtx?.memoryHubMembers,
    memoryRoles: sharedModerationCtx?.memoryRoles,
    memoryBans: sharedModerationCtx?.memoryBans,
    memoryAuditLog: sharedModerationCtx?.memoryAuditLog,
    persistCoreStoreKv: sharedModerationCtx?.persistCoreStoreKv,
  };
}
