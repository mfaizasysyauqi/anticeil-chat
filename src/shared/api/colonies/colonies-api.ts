import { coloniesHubApi } from './colonies-hub-api';
import { coloniesMembersApi } from './colonies-members-api';
import { coloniesInvitesApi } from './colonies-invites-api';
import { coloniesRolesApi } from './colonies-roles-api';
import { coloniesEngagementApi } from './colonies-engagement-api';
import { coloniesAppsApi } from './colonies-ant-apps-api';
import { coloniesModerationApi } from './colonies-moderation-api';

export {
  ApiRequestError,
  extractInviteCode,
  getSafeStoredPendingInvite,
  buildInviteUrl,
} from './colonies-api-helpers';

export const coloniesApi = {
  ...coloniesHubApi,
  ...coloniesMembersApi,
  ...coloniesInvitesApi,
  ...coloniesRolesApi,
  ...coloniesModerationApi,
  ...coloniesEngagementApi,
  ...coloniesAppsApi,

  boostHub(id: string) { return this.boostColony(id); },
  createHub(payload: any) { return this.createColony(payload); },
  deleteHub(id: string) { return this.deleteColony(id); },
  leaveHub(id: string) { return this.leaveColony(id); },
};

export const colonyApi = coloniesApi;
