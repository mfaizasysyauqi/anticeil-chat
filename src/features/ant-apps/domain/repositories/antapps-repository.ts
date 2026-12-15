import type { AntAppDefinition } from '../entities/ant-app';

export interface AntAppMutationResult {
  success: boolean;
  app?: AntAppDefinition;
}

export interface AntAppsRepository {
  getApps: () => Promise<AntAppDefinition[]>;
  getAppById: (appId: string) => Promise<AntAppDefinition | null>;
  registerApp: (app: Partial<AntAppDefinition>) => Promise<AntAppMutationResult>;
  updateApp: (appId: string, updates: Partial<AntAppDefinition>) => Promise<AntAppMutationResult>;
  deleteApp: (appId: string) => Promise<{ success: boolean }>;
}
