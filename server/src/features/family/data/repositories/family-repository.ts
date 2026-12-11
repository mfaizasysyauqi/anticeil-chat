import type { FamilyRepository } from '../../domain/repositories/family-repository';
import {
  ensureFamilyProfile,
  ensureFamilyTables,
  pushFamilyNotification,
  regenerateFamilyInviteCode,
  updateFamilyProfileSettings,
} from './family.profile';
import { deleteOrCancelFamilyLink, listFamilyLinksForUser, saveFamilyLinkRecord } from './family.links';
import { resolveUserByIdentifier, resolveUserSummaryById } from './family.utils';
import { formatFamilyStateForUser } from './family.state';
import {
  computeActiveRestrictionsForTeen,
  getTeenMonthlySpendIdr,
  getTodayScreenTimeMinutes,
  incrementTodayScreenTimeMinutes,
} from './family.screen-time';
import {
  checkFamilySpendingCap,
  notifyGuardiansOfTeenPurchase,
  syncGuardianSafeguardsToTeenSettings,
} from './family.safeguards';
import {
  initiateFamilyConnection,
  removeFamilyConnection,
  respondToFamilyRequest,
  updateTeenControlsByGuardian,
} from './family.connections';
import { createSharedSafetyReport } from './family.reports.shared';
import { getFamilyMemberActivity } from './family.reports.activity';
import { generateAndDispatchWeeklyDigest } from './family.digest';

export const familyRepository: FamilyRepository = {
  ensureTables: ensureFamilyTables,
  ensureProfile: ensureFamilyProfile,
  regenerateInviteCode: regenerateFamilyInviteCode,
  updateProfileSettings: updateFamilyProfileSettings,
  pushNotification: pushFamilyNotification,
  listLinksForUser: listFamilyLinksForUser,
  saveLinkRecord: saveFamilyLinkRecord,
  removeLink: deleteOrCancelFamilyLink,
  resolveUserSummary: resolveUserSummaryById,
  resolveUserByIdentifier,
  getCenterState: formatFamilyStateForUser,
  getActiveRestrictions: computeActiveRestrictionsForTeen,
  getMonthlySpendIdr: getTeenMonthlySpendIdr,
  getTodayScreenTimeMinutes,
  incrementScreenTimeMinutes: incrementTodayScreenTimeMinutes,
  checkSpendingCap: checkFamilySpendingCap,
  syncSafeguards: syncGuardianSafeguardsToTeenSettings,
  notifyGuardiansOfPurchase: notifyGuardiansOfTeenPurchase,
  initiateConnection: initiateFamilyConnection,
  respondToRequest: respondToFamilyRequest,
  removeConnection: removeFamilyConnection,
  updateTeenControls: updateTeenControlsByGuardian,
  createSafetyReport: createSharedSafetyReport,
  getMemberActivity: getFamilyMemberActivity,
  generateWeeklyDigest: generateAndDispatchWeeklyDigest,
};
