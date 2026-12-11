import type { AppDefinition } from '../entities/app';

export interface AppMutationResult {
  success: boolean;
  app?: AppDefinition;
}

export interface AppsRepository {
  getApps: () => Promise<AppDefinition[]>;
  getAppById: (appId: string) => Promise<AppDefinition | null>;
  registerApp: (app: Partial<AppDefinition>) => Promise<AppMutationResult>;
  updateApp: (appId: string, updates: Partial<AppDefinition>) => Promise<AppMutationResult>;
  deleteApp: (appId: string) => Promise<{ success: boolean }>;
}
