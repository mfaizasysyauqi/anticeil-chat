export interface ModerationRuntimeCtx {
  ds: any;
  dbReady: boolean;
  app?: any;
  memoryHubs?: any[];
  memoryChannels?: any[];
  memoryMessages?: Record<string, any[]>;
  memoryHubMembers?: Record<string, Record<string, string>>;
  memoryRoles?: Record<string, any[]>;
  memoryBans?: Record<string, any[]>;
  memoryAuditLog?: Record<string, any[]>;
  persistCoreStoreKv?: (kind: string, val: any) => Promise<void>;
}
