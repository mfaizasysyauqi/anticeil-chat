import type {
  ColonyAccessSettings,
  AntApp,
  ColonyCommunitySettings,
  ColonyCustomEmoji,
  ColonyId,
  ColonyOnboarding,
  ColonySafetySettings,
  ColonySound,
  ColonySticker,
  ColonyTemplateSettings,
} from './colony-types';

export interface ColonyInsights {
  hubId: string;
  timeRangeDays: number;
  overview: {
    totalMembers: number;
    communicators: number;
    communicatorsTrend: string;
    memberRetention: string;
    memberRetentionTrend: string;
    welcomeCompletion: string;
    welcomeCompletionTrend: string;
    announcementViews: number;
    announcementViewsTrend: string;
    engagementScore: number;
  };
  dailyActivity: Array<{
    date: string;
    messages: number;
    activeMembers: number;
    voiceMinutes: number;
  }>;
  hourlyDistribution: Array<{
    hour: number;
    hourLabel: string;
    count: number;
  }>;
  channelBreakdown: Array<{
    channelId: string;
    channelName: string;
    channelType: string;
    messageCount: number;
    percent: number;
  }>;
  peakHoursSummary: string;
}

export type ColonyBoostScheduleTranche = {
  startedAt: string;
  expiresAt: string;
  billingDayOfMonth: number;
  boostCount: number;
  source: string;
  projectedRemainingAfterThisReset: number;
  projectedTierAfterThisReset: number;
  isolatedRemainingIfExpired: number;
  isolatedTierIfExpired: number;
};

export type ColonyBoostStatus = {
  hubId: string;
  boostsCount: number;
  boostTier: number;
  nextResetAt: string | null;
  activeBoosts: Array<{
    id: string;
    hubId: string;
    userId: string;
    boostCount: number;
    startedAt: string;
    expiresAt: string;
    status: string;
    source: string;
  }>;
  schedule: ColonyBoostScheduleTranche[];
};

export type Colony = {
  id: ColonyId;
  name: string;
  iconType?: 'logo' | 'spark' | 'bot' | 'templates' | 'code' | 'dm' | 'initials';
  initials: string;
  description?: string;
  unreadCount?: number;
  inviteCode?: string;
  membersCount?: number;
  onlineCount?: number;
  verified?: boolean;
  color?: string;
  iconUrl?: string;
  role?: 'owner' | 'admin' | 'moderator' | 'member';
  ownerId?: string;
  isPublic?: boolean;
  visibility?: 'public' | 'private';
  tags?: string[];
  category?: string;
  emojis?: ColonyCustomEmoji[];
  boostsCount?: number;
  boostTier?: number;
  nextBoostResetAt?: string | null;
  serverTag?: {
    name: string;
    badge: string;
    color: string;
    badgeId?: string;
  };
  engagementSettings?: {
    sendWelcomeMessage?: boolean;
    replyWelcomeSticker?: boolean;
    sendBoostMessage?: boolean;
    sendSetupTips?: boolean;
    systemChannelId?: string;
    activityFeedEnabled?: boolean;
    defaultNotifications?: 'all' | 'mentions';
    afkChannelId?: string | null;
    afkTimeout?: number;
    widgetEnabled?: boolean;
  };
  showBoostProgressBar?: boolean;
  bannerUrl?: string;
  serverBannerUrl?: string;
  inviteBackgroundUrl?: string;
  customInviteVanity?: string;
  stickers?: ColonySticker[];
  sounds?: ColonySound[];
  ageRestricted?: boolean;
  accessSettings?: ColonyAccessSettings;
  installedAntApps?: AntApp[];
  installedApps?: AntApp[];
  safetySettings?: ColonySafetySettings;
  communitySettings?: ColonyCommunitySettings;
  onboarding?: ColonyOnboarding;
  templateSettings?: ColonyTemplateSettings;
  tier?: 'free' | 'nectar' | 'royal';
  ssoEnabled?: boolean;
  ssoProvider?: 'google_workspace' | 'microsoft_azure' | 'okta' | 'generic_oidc';
  allowedEmailDomains?: string[];
  defaultChannelId?: string;
  domainVerificationToken?: string;
  domainVerified?: boolean;
  ssoEnforced?: boolean;
  integrations?: {
    twitch?: ColonyCreatorIntegration;
    youtube?: ColonyCreatorIntegration;
  };
};

export interface ColonyCreatorIntegration {
  connected: boolean;
  accountName?: string;
  channelName?: string;
  channelUrl?: string;
  displayTitle?: string;
  avatarUrl?: string | null;
  verifiedOnline?: boolean;
  roleId?: string;
  roleName?: string;
  gracePeriodDays?: number;
  autoAssignRole?: boolean;
  syncEmotes?: boolean;
  syncedEmotesCount?: number;
  notificationChannelId?: string;
  liveAnnouncementsEnabled?: boolean;
  syncedMembersCount?: number;
  lastSyncedAt?: string;
  connectedAt?: string;
  updatedAt?: string;
}
