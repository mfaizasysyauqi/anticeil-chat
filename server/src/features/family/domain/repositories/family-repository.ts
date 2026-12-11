import type {
  ActiveTeenRestrictions,
  FamilyCenterState,
  FamilyConnectionInitInput,
  FamilyConnectionRemoveInput,
  FamilyConnectionResult,
  FamilyLinkRecord,
  FamilyMemberActivityQuery,
  FamilyMemberActivityResult,
  FamilyNotificationInput,
  FamilyProfileRecord,
  FamilyProfileSettingsPatch,
  FamilyRequestRespondInput,
  FamilySafetyReportInput,
  FamilySharedReport,
  FamilySpendingCapCheck,
  FamilyTeenControlsInput,
  FamilyWeeklyDigestResult,
  ResolvedUserSummary,
} from '../entities/family.types';

export interface FamilyRepository {
  ensureTables(): Promise<boolean>;
  ensureProfile(userId: string): Promise<FamilyProfileRecord>;
  regenerateInviteCode(userId: string): Promise<string>;
  updateProfileSettings(userId: string, patch: FamilyProfileSettingsPatch): Promise<FamilyProfileRecord>;
  pushNotification(io: unknown, opts: FamilyNotificationInput): Promise<void>;
  listLinksForUser(userId: string): Promise<FamilyLinkRecord[]>;
  saveLinkRecord(link: FamilyLinkRecord): Promise<void>;
  removeLink(linkId: string, userId: string): Promise<FamilyLinkRecord | null>;
  resolveUserSummary(userId: string): Promise<ResolvedUserSummary>;
  resolveUserByIdentifier(opts: { username?: string; inviteCode?: string }): Promise<ResolvedUserSummary | null>;
  getCenterState(userId: string): Promise<FamilyCenterState>;
  getActiveRestrictions(teenId: string): Promise<ActiveTeenRestrictions>;
  getMonthlySpendIdr(teenId: string): Promise<number>;
  getTodayScreenTimeMinutes(teenId: string, timezone?: string): Promise<number>;
  incrementScreenTimeMinutes(teenId: string, deltaMinutes?: number): Promise<ActiveTeenRestrictions>;
  checkSpendingCap(
    userId: string,
    amountIdr: number,
    options?: { isSubscription?: boolean },
  ): Promise<FamilySpendingCapCheck>;
  syncSafeguards(teenId: string): Promise<void>;
  notifyGuardiansOfPurchase(io: unknown, teenId: string, itemName: string, amountLabel: string): Promise<void>;
  initiateConnection(opts: FamilyConnectionInitInput): Promise<FamilyConnectionResult>;
  respondToRequest(opts: FamilyRequestRespondInput): Promise<FamilyConnectionResult>;
  removeConnection(opts: FamilyConnectionRemoveInput): Promise<FamilyConnectionResult>;
  updateTeenControls(opts: FamilyTeenControlsInput): Promise<FamilyConnectionResult>;
  createSafetyReport(opts: FamilySafetyReportInput): Promise<FamilySharedReport>;
  getMemberActivity(opts: FamilyMemberActivityQuery): Promise<FamilyMemberActivityResult>;
  generateWeeklyDigest(guardianId: string, io?: unknown): Promise<FamilyWeeklyDigestResult>;
}
