export type ColonyId = 'anticeil' | 'direct-messages' | string;

export type ColonyCustomEmoji = {
  id: string;
  name: string;
  char?: string;
  url?: string;
};

export type ColonySticker = {
  id: string;
  name: string;
  url: string;
  description?: string;
  relatedEmoji?: string;
};

export type ColonySound = {
  id: string;
  name: string;
  emoji?: string;
  url?: string;
  volume?: number;
  soundType?: string;
};

export type ColonyApp = {
  id: string;
  name: string;
  description: string;
  category: string;
  icon?: string;
  banner?: string;
  badge?: string;
  verified?: boolean;
  slashCommands?: string[];
  permissions?: string[];
  allowedChannels?: string[];
  enabled?: boolean;
  author?: string;
  settings?: Record<string, unknown>;
  installedAt?: string;
};

export type ColonySafetySettings = {
  raidProtection?: {
    captchaOnJoin?: boolean;
    raidAlerts?: boolean;
    autoPauseInvites?: boolean;
  };
  dmSpamProtection?: {
    filterExplicitMedia?: boolean;
    blockKnownSpam?: boolean;
    rateLimitNewMembers?: boolean;
    warnUnverifiedLinks?: boolean;
    filterInvites?: boolean;
  };
  autoMod?: {
    blockFlaggedWords?: boolean;
    blockSevereProfanity?: boolean;
    blockSpamRepeated?: boolean;
    blockEveryoneMentions?: boolean;
    customBlocklist?: string[];
  };
  permissions?: {
    restrictEveryoneMention?: boolean;
    disableUploadsUnverified?: boolean;
    require2faModeration?: boolean;
  };
};

export type ColonyAccessSettings = {
  joinMethod?: 'invite_only' | 'apply' | 'discoverable';
  ageRestricted?: boolean;
  rulesEnabled?: boolean;
  rules?: string[];
  screeningQuestions?: Array<{ id: string; question: string; required?: boolean }>;
  requireVerification?: boolean;
};

export type ColonyApplication = {
  id: string;
  hubId: string;
  userId: string;
  userName: string;
  userAvatar?: string | null;
  answers: Record<string, string>;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
};

export type ColonyCommunitySettings = {
  enabled?: boolean;
  rulesChannelId?: string;
  communityUpdatesChannelId?: string;
  safetyNotificationsChannelId?: string;
  primaryLanguage?: string;
  description?: string;
};

export type ColonyOnboardingOption = {
  id: string;
  label: string;
  description?: string;
  roleId?: string;
  channelId?: string;
};

export type ColonyOnboardingQuestion = {
  id: string;
  title: string;
  description?: string;
  options: ColonyOnboardingOption[];
};

export type ColonyOnboarding = {
  enabled?: boolean;
  welcomeMessage?: string;
  defaultChannelIds?: string[];
  tasks?: Array<{ id: string; title: string; channelId: string; completed?: boolean }>;
  questions?: ColonyOnboardingQuestion[];
  rules?: string[];
  requireRulesAgreement?: boolean;
};

export type ColonyTemplateSettings = {
  name?: string;
  description?: string;
  code?: string;
  lastSyncedAt?: string;
};
