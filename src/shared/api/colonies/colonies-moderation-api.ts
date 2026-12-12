import { coloniesBansApi } from './colonies-bans-api';
import { coloniesAuditApi } from './colonies-audit-api';
import { coloniesSafetyApi } from './colonies-safety-api';
import { coloniesTagAccessApi } from './colonies-tag-access-api';
import { coloniesApplicationsApi } from './colonies-applications-api';

export const coloniesModerationApi = {
  ...coloniesBansApi,
  ...coloniesAuditApi,
  ...coloniesSafetyApi,
  ...coloniesTagAccessApi,
  ...coloniesApplicationsApi,
};
