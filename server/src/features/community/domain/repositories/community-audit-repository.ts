export type CommunityAuditActorIdentity = {
  actorId: string | null;
  actorName: string;
  actorAvatar: string | null;
};

export type CommunityAuditChanges = {
  changes: Array<{ field: string; label: string; oldValue: unknown; newValue: unknown }>;
  summaryFields: string[];
};

export interface CommunityAuditRepository {
  resolveActorIdentity(params: {
    req?: unknown;
    ds?: unknown;
    dbReady?: boolean;
    getDbUserProfile?: (ds: unknown, userId: string) => Promise<unknown>;
    getReqUserId?: (req: unknown) => string;
    fallbackName?: string;
  }): Promise<CommunityAuditActorIdentity>;
  buildHubUpdateChanges(oldHub: unknown, patch: unknown): CommunityAuditChanges;
  recordColonyAuditLog(params: {
    ds: unknown;
    dbReady: boolean;
    app?: unknown;
    memoryAuditLog: Record<string, unknown[]>;
    hubId: string;
    action: string;
    actorId?: string | null;
    actorName?: string | null;
    actorAvatar?: string | null;
    targetId?: string | null;
    targetName?: string | null;
    details?: unknown;
  }): Promise<unknown>;
  queryColonyAuditLogs(params: {
    ds: unknown;
    dbReady: boolean;
    memoryAuditLog: Record<string, unknown[]>;
    memoryHubs?: unknown[];
    hubId: string;
    userId?: string;
    action?: string;
    q?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ items: unknown[]; total: number }>;
}
