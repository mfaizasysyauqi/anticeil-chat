export interface RaidProtectionState {
  captchaOnJoin: boolean;
  raidAlerts: boolean;
  autoPauseInvites: boolean;
}

export interface DmSpamProtectionState {
  filterExplicitMedia: boolean;
  blockKnownSpam: boolean;
  rateLimitNewMembers: boolean;
  warnUnverifiedLinks: boolean;
  filterInvites: boolean;
}

export interface AutoModState {
  blockFlaggedWords: boolean;
  blockSevereProfanity: boolean;
  blockSpamRepeated: boolean;
  blockEveryoneMentions: boolean;
  customBlocklist: string[];
}

export interface PermissionsState {
  restrictEveryoneMention: boolean;
  disableUploadsUnverified: boolean;
  require2faModeration: boolean;
}

export type AutoModTestResult = { allowed: boolean; reason?: string; rule?: string } | null;
