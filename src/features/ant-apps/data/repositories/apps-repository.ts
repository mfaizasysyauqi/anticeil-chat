import { appsApi } from '@/shared/api/apps/apps-api';
import type { AppsRepository } from '../../domain/repositories/apps-repository';

export const appsRepository: AppsRepository = {
  getApps: () => appsApi.getApps(),
  getAppById: (appId) => appsApi.getAppById(appId),
  registerApp: (app) => appsApi.registerApp(app),
  updateApp: (appId, updates) => appsApi.updateApp(appId, updates),
  deleteApp: (appId) => appsApi.deleteApp(appId),
};

