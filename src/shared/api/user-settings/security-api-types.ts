export interface SessionDevice {
  id: string;
  deviceName: string;
  deviceType: 'desktop' | 'mobile' | 'web';
  platform: 'windows' | 'macos' | 'linux' | 'ios' | 'android' | 'browser';
  browser: string;
  os: string;
  ipAddress: string;
  location: string;
  lastActive: string;
  isCurrent: boolean;
  createdAt: string;
}

export interface TwoFactorStatus {
  isEnabled: boolean;
  enabledAt: string | null;
  hasBackupCodes: boolean;
  backupCodesRemaining: number;
}

export interface TwoFactorSetupData {
  secret: string;
  otpauthUrl: string;
  qrCodeUrl: string;
}

export interface AccountStandingIncident {
  id: string;
  colonyId: string;
  colonyName: string;
  reason: string;
  createdAt: string;
}

export interface AccountStandingResponse {
  level: 'all_good' | 'limited' | 'very_limited' | 'at_risk' | 'suspended';
  accountStatus: string;
  twoFactorEnabled: boolean;
  activeBanCount: number;
  incidents: AccountStandingIncident[];
  checkedAt: string;
}

export interface FamilyScreenTimeConfig {
  enabled: boolean;
  dailyLimitMinutes: number;
  bedtimeEnabled: boolean;
  bedtimeStart: string;
  bedtimeEnd: string;
  allowedDays: number[];
  timezone: string;
}

export interface FamilySpendingCapConfig {
  enabled: boolean;
  monthlyCapIdr: number;
  alertGuardianOnPurchase: boolean;
}

export interface FamilySafeguardsConfig {
  lockSensitiveFilters: boolean;
  blockMatureMedia: boolean;
  blockGraphicMedia: boolean;
  restrictDmsToFriendsOnly: boolean;
  restrictFriendRequests: boolean;
  blockAgeRestrictedCommands: boolean;
  blockNsfwColonies: boolean;
}

export interface FamilyConnection {
  id: string;
  targetUserId?: string | null;
  name: string;
  username?: string;
  avatarUrl?: string | null;
  role: 'teen' | 'guardian';
  pairedAt: string;
  pairedAtIso?: string;
  createdAt?: string;
  screenTime?: FamilyScreenTimeConfig;
  spendingCap?: FamilySpendingCapConfig;
  safeguards?: FamilySafeguardsConfig;
  monthlySpentIdr?: number;
  usedMinutesToday?: number;
}

export interface FamilyPendingRequest {
  id: string;
  partnerId: string;
  name: string;
  username?: string;
  avatarUrl?: string | null;
  requestedRole: 'teen' | 'guardian';
  initiatedByMe: boolean;
  createdAt: string;
}

export interface ActiveTeenRestrictions {
  isSupervised: boolean;
  guardianCount: number;
  isScreenTimeBlocked: boolean;
  screenTimeReason: string | null;
  screenTimeUnlockLabel: string | null;
  usedMinutesToday: number;
  dailyLimitMinutes: number | null;
  bedtimeRange: { start: string; end: string } | null;
  blockedByGuardianName: string | null;
  spendingCap: {
    enabled: boolean;
    monthlyCapIdr: number | null;
    monthlySpentIdr: number;
    remainingCapIdr: number | null;
  };
  enforcedSafeguards: FamilySafeguardsConfig;
}

export interface FamilyStateResponse {
  connections: FamilyConnection[];
  teens: FamilyConnection[];
  guardians: FamilyConnection[];
  pendingIncoming: FamilyPendingRequest[];
  pendingOutgoing: FamilyPendingRequest[];
  familyTabEnabled: boolean;
  familyEmailsEnabled: boolean;
  myInviteCode: string;
  lastDigestSentAt?: string | null;
  activeRestrictions?: ActiveTeenRestrictions;
}

export interface FamilyActivitySummary {
  ok: boolean;
  member: {
    id: string;
    name: string;
    username: string;
    avatarUrl?: string | null;
  };
  days: number;
  sinceIso: string;
  isGuardianView: boolean;
  transparentNotice: string;
  controls: {
    linkId: string;
    screenTime: FamilyScreenTimeConfig;
    spendingCap: FamilySpendingCapConfig;
    safeguards: FamilySafeguardsConfig;
  } | null;
  activeRestrictions: ActiveTeenRestrictions;
  totals: {
    newFriendsCount: number;
    activeColoniesCount: number;
    messagedOrCalledCount: number;
    voiceVideoMinutes: number;
    dmVoiceMinutes: number;
    colonyVoiceMinutes: number;
    totalCallsCount: number;
    totalPurchasesCount: number;
    totalSpentIdr: number;
    monthlySpentIdr: number;
    giftsReceivedCount: number;
    sharedReportsCount: number;
  };
  newFriends: Array<{ id: string; name: string; username: string; avatarUrl?: string | null; addedAt: string }>;
  colonies: Array<{
    id: string;
    name: string;
    iconUrl?: string | null;
    color?: string | null;
    initials: string;
    membersCount: number;
    recentMessageCount: number;
    joinedAt?: string | null;
    isRecentJoin?: boolean;
  }>;
  messagedOrCalled: Array<{
    peerId: string;
    name: string;
    username: string;
    avatarUrl?: string | null;
    messageCount: number;
    callCount: number;
    callMinutes: number;
    lastInteractionAt: string;
  }>;
  purchases: Array<{
    id: string;
    title: string;
    planId: string;
    amount: number;
    currency: string;
    isSubscription: boolean;
    purchasedAt: string;
  }>;
  giftsReceived: Array<{
    id: string;
    title: string;
    type: string;
    senderName: string;
    receivedAt: string;
  }>;
  sharedReports: Array<{
    id: string;
    reporterTeenId: string;
    category: string;
    targetSummary: string;
    reason: string;
    shareWithGuardian: boolean;
    status: string;
    createdAt: string;
  }>;
}

export interface FamilyWeeklyDigestResponse {
  success: boolean;
  sentAt: string;
  recipientEmail?: string | null;
  emailDispatched: boolean;
  familyEmailsEnabled: boolean;
  subject: string;
  summaries: Array<{
    teen: { id: string; name: string; username: string; avatarUrl?: string | null };
    totals: FamilyActivitySummary['totals'];
  }>;
}
