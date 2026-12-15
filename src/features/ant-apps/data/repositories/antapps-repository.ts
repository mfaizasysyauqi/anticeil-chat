import { antAppsApi } from '@/shared/api/ant-apps/ant-apps-api';
import type { AntAppsRepository } from '../../domain/repositories/antapps-repository';

export const antappsRepository: AntAppsRepository = {
  getApps: () => antAppsApi.getApps(),
  getAppById: (appId) => antAppsApi.getAppById(appId),
  registerApp: (app) => antAppsApi.registerApp(app),
  updateApp: (appId, updates) => antAppsApi.updateApp(appId, updates),
  deleteApp: (appId) => antAppsApi.deleteApp(appId),
};

