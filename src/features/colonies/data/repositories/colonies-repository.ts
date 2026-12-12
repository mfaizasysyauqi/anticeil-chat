import { coloniesApi } from '@/shared/api/colonies/colonies-api';
import type { ColoniesRepository } from '@/shared/contracts/colonies/colonies-repository';

export const coloniesRepository: ColoniesRepository = {
  getColonies: (userId) => coloniesApi.getColonies(userId),
  createColony: (payload) => coloniesApi.createColony(payload),
  updateColony: (id, payload) => coloniesApi.updateColony(id, payload),
  deleteColony: (id) => coloniesApi.deleteColony(id),
  leaveColony: (id) => coloniesApi.leaveColony(id),
  boostColony: (id) => coloniesApi.boostColony(id),
  updateMemberRole: (colonyId, userId, role) =>
    coloniesApi.updateMemberRole(colonyId, userId, role),
  kickMember: (colonyId, userId) => coloniesApi.kickMember(colonyId, userId),
  getMembers: (projectId, colonyId) => coloniesApi.getMembers(projectId, colonyId),
  getInvites: (colonyId) => coloniesApi.getInvites(colonyId),
  createInvite: (colonyId, payload) => coloniesApi.createInvite(colonyId, payload),
  revokeInvite: (colonyId, inviteId) => coloniesApi.revokeInvite(colonyId, inviteId),
  deleteInvite: (colonyId, inviteId) => coloniesApi.deleteInvite(colonyId, inviteId),
  regeneratePrimaryInvite: (colonyId) => coloniesApi.regeneratePrimaryInvite(colonyId),
  getPauseInvites: (colonyId) => coloniesApi.getPauseInvites(colonyId),
  setPauseInvites: (colonyId, payload) => coloniesApi.setPauseInvites(colonyId, payload),
  getRoles: (colonyId) => coloniesApi.getRoles(colonyId),
  createRole: (colonyId, payload) => coloniesApi.createRole(colonyId, payload),
  updateRole: (colonyId, roleId, payload) => coloniesApi.updateRole(colonyId, roleId, payload),
  deleteRole: (colonyId, roleId) => coloniesApi.deleteRole(colonyId, roleId),
  getBans: (colonyId) => coloniesApi.getBans(colonyId),
  banUser: (colonyId, payload) => coloniesApi.banUser(colonyId, payload),
  unbanUser: (colonyId, userId) => coloniesApi.unbanUser(colonyId, userId),
  getTimeouts: (colonyId) => coloniesApi.getTimeouts(colonyId),
  timeoutMember: (colonyId, userId, payload) =>
    coloniesApi.timeoutMember(colonyId, userId, payload),
  removeMemberTimeout: (colonyId, userId) => coloniesApi.removeMemberTimeout(colonyId, userId),
  getColonyApplications: (colonyId) => coloniesApi.getColonyApplications(colonyId),
  createColonyApplication: (colonyId, payload) =>
    coloniesApi.createColonyApplication(colonyId, payload),
  approveColonyApplication: (colonyId, appId) =>
    coloniesApi.approveColonyApplication(colonyId, appId),
  rejectColonyApplication: (colonyId, appId) =>
    coloniesApi.rejectColonyApplication(colonyId, appId),
  getColonyTag: (colonyId) => coloniesApi.getColonyTag(colonyId),
  updateColonyTag: (colonyId, tag) => coloniesApi.updateColonyTag(colonyId, tag),
  getColonyAccess: (colonyId) => coloniesApi.getColonyAccess(colonyId),
  updateColonyAccess: (colonyId, accessSettings) =>
    coloniesApi.updateColonyAccess(colonyId, accessSettings),
  getAuditLog: (colonyId, filters) => coloniesApi.getAuditLog(colonyId, filters),
  getHubStats: (colonyId) => coloniesApi.getHubStats(colonyId),
  getColonyInsights: (colonyId, days) => coloniesApi.getColonyInsights(colonyId, days),
  getColonySafety: (colonyId) => coloniesApi.getColonySafety(colonyId),
  updateColonySafety: (colonyId, payload) => coloniesApi.updateColonySafety(colonyId, payload),
  getColonyReports: (colonyId) => coloniesApi.getColonyReports(colonyId),
  joinColony: (colonyOrId) => coloniesApi.joinColony(colonyOrId),
  getDiscoverColonies: (params) => coloniesApi.getDiscoverColonies(params),
};

