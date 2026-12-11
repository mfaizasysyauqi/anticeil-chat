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

export interface FamilyLinkRecord {
  id: string;
  guardianId: string;
  teenId: string;
  initiatedBy: string;
  status: 'pending' | 'active' | 'declined' | 'removed';
  screenTime: FamilyScreenTimeConfig;
  spendingCap: FamilySpendingCapConfig;
  safeguards: FamilySafeguardsConfig;
  pairedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface FamilySharedReport {
  id: string;
  reporterTeenId: string;
  category: string;
  targetSummary: string;
  reason: string;
  shareWithGuardian: boolean;
  status: string;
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

export const DEFAULT_SCREEN_TIME: FamilyScreenTimeConfig = {
  enabled: false,
  dailyLimitMinutes: 120,
  bedtimeEnabled: false,
  bedtimeStart: '22:00',
  bedtimeEnd: '06:00',
  allowedDays: [0, 1, 2, 3, 4, 5, 6],
  timezone: 'Asia/Jakarta',
};

export const DEFAULT_SPENDING_CAP: FamilySpendingCapConfig = {
  enabled: false,
  monthlyCapIdr: 250000,
  alertGuardianOnPurchase: true,
};

export const DEFAULT_SAFEGUARDS: FamilySafeguardsConfig = {
  lockSensitiveFilters: false,
  blockMatureMedia: false,
  blockGraphicMedia: false,
  restrictDmsToFriendsOnly: false,
  restrictFriendRequests: false,
  blockAgeRestrictedCommands: false,
  blockNsfwColonies: false,
};

export function normalizeScreenTime(raw: any): FamilyScreenTimeConfig {
  const obj = raw && typeof raw === 'object' ? raw : {};
  const allowedDays: number[] = Array.isArray(obj.allowedDays)
    ? Array.from<number>(
        new Set<number>(
          obj.allowedDays
            .map((d: any) => Number(d))
            .filter((d: number) => Number.isInteger(d) && d >= 0 && d <= 6),
        ),
      )
    : DEFAULT_SCREEN_TIME.allowedDays;
  const hhmm = (v: any, fb: string) =>
    typeof v === 'string' && /^\d{2}:\d{2}$/.test(v.trim()) ? v.trim() : fb;
  return {
    enabled: Boolean(obj.enabled),
    dailyLimitMinutes: Math.max(15, Math.min(1440, Number(obj.dailyLimitMinutes || DEFAULT_SCREEN_TIME.dailyLimitMinutes))),
    bedtimeEnabled: Boolean(obj.bedtimeEnabled),
    bedtimeStart: hhmm(obj.bedtimeStart, DEFAULT_SCREEN_TIME.bedtimeStart),
    bedtimeEnd: hhmm(obj.bedtimeEnd, DEFAULT_SCREEN_TIME.bedtimeEnd),
    allowedDays,
    timezone: typeof obj.timezone === 'string' && obj.timezone.trim() ? obj.timezone.trim() : DEFAULT_SCREEN_TIME.timezone,
  };
}

export function normalizeSpendingCap(raw: any): FamilySpendingCapConfig {
  const obj = raw && typeof raw === 'object' ? raw : {};
  return {
    enabled: Boolean(obj.enabled),
    monthlyCapIdr: Math.max(0, Math.min(100_000_000, Math.round(Number(obj.monthlyCapIdr ?? DEFAULT_SPENDING_CAP.monthlyCapIdr)))),
    alertGuardianOnPurchase: obj.alertGuardianOnPurchase !== false,
  };
}

export function normalizeSafeguards(raw: any): FamilySafeguardsConfig {
  const obj = raw && typeof raw === 'object' ? raw : {};
  return {
    lockSensitiveFilters: Boolean(obj.lockSensitiveFilters),
    blockMatureMedia: Boolean(obj.blockMatureMedia),
    blockGraphicMedia: Boolean(obj.blockGraphicMedia),
    restrictDmsToFriendsOnly: Boolean(obj.restrictDmsToFriendsOnly),
    restrictFriendRequests: Boolean(obj.restrictFriendRequests),
    blockAgeRestrictedCommands: Boolean(obj.blockAgeRestrictedCommands),
    blockNsfwColonies: Boolean(obj.blockNsfwColonies),
  };
}

export interface ResolvedUserSummary {
  id: string;
  name: string;
  username: string;
  avatarUrl: string | null;
  email: string | null;
}

export interface FamilyProfileRecord {
  userId: string;
  inviteCode: string;
  familyTabEnabled: boolean;
  familyEmailsEnabled: boolean;
  lastDigestSentAt: string | null;
}
