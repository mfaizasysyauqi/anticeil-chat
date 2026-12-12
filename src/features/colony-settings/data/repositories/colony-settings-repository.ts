import { coloniesApi as colonyApi } from '@/shared/api/colonies/colonies-api';
import type { ColonySettingsRepository } from '../../domain/repositories/colony-settings-repository';

export const colonySettingsRepository: ColonySettingsRepository = {
  getRoles: (colonyId) => colonyApi.getRoles(colonyId),
  createRole: (colonyId, payload) => colonyApi.createRole(colonyId, payload),
  updateRole: (colonyId, roleId, payload) => colonyApi.updateRole(colonyId, roleId, payload),
  deleteRole: (colonyId, roleId) => colonyApi.deleteRole(colonyId, roleId),
  getInvites: (colonyId) => colonyApi.getInvites(colonyId),
  createInvite: (colonyId, payload) => colonyApi.createInvite(colonyId, payload),
  revokeInvite: (colonyId, inviteId) => colonyApi.revokeInvite(colonyId, inviteId),
  regeneratePrimaryInvite: (colonyId) => colonyApi.regeneratePrimaryInvite(colonyId),
  getPauseInvites: (colonyId) => colonyApi.getPauseInvites(colonyId),
  setPauseInvites: (colonyId, payload) => colonyApi.setPauseInvites(colonyId, payload),
  getBans: (colonyId) => colonyApi.getBans(colonyId),
  banUser: (colonyId, payload) => colonyApi.banUser(colonyId, payload),
  unbanUser: (colonyId, userId) => colonyApi.unbanUser(colonyId, userId),
  getTimeouts: (colonyId) => colonyApi.getTimeouts(colonyId),
  timeoutMember: (colonyId, userId, payload) => colonyApi.timeoutMember(colonyId, userId, payload),
  removeMemberTimeout: (colonyId, userId) => colonyApi.removeMemberTimeout(colonyId, userId),
  updateMemberRole: (colonyId, userId, role) => colonyApi.updateMemberRole(colonyId, userId, role),
  kickMember: (colonyId, userId) => colonyApi.kickMember(colonyId, userId),
  getAuditLog: (colonyId, filters) => colonyApi.getAuditLog(colonyId, filters),
  getHubStats: (colonyId) => colonyApi.getHubStats(colonyId),
  getColonyInsights: (colonyId, days) => colonyApi.getColonyInsights(colonyId, days),
  getColonyAccess: (colonyId) => colonyApi.getColonyAccess(colonyId),
  updateColonyAccess: (colonyId, accessSettings) =>
    colonyApi.updateColonyAccess(colonyId, accessSettings),
  getColonyApplications: (colonyId) => colonyApi.getColonyApplications(colonyId),
  approveColonyApplication: (colonyId, appId) =>
    colonyApi.approveColonyApplication(colonyId, appId),
  rejectColonyApplication: (colonyId, appId) =>
    colonyApi.rejectColonyApplication(colonyId, appId),
  getColonyTag: (colonyId) => colonyApi.getColonyTag(colonyId),
  updateColonyTag: (colonyId, tag) => colonyApi.updateColonyTag(colonyId, tag),
  getColonySafety: (colonyId) => colonyApi.getColonySafety(colonyId),
  updateColonySafety: (colonyId, payload) => colonyApi.updateColonySafety(colonyId, payload),
  getColonyReports: (colonyId) => colonyApi.getColonyReports(colonyId),
  resolveColonyReport: (colonyId, reportId, payload) =>
    colonyApi.resolveColonyReport(colonyId, reportId, payload),
  getColonySafetyIncidents: (colonyId) => colonyApi.getColonySafetyIncidents(colonyId),
  testAutoMod: (colonyId, payload) => colonyApi.testAutoMod(colonyId, payload),
  sendTestSystemMessage: (colonyId, payload) => colonyApi.sendTestSystemMessage(colonyId, payload),
  boostHub: (colonyId) => colonyApi.boostHub(colonyId),
  verifyColonyDomain: (colonyId, domain) => colonyApi.verifyColonyDomain(colonyId, domain),
};
