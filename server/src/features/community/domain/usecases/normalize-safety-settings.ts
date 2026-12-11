export interface ColonySafetySettingsState {
  raidProtection: {
    captchaOnJoin: boolean;
    raidAlerts: boolean;
    autoPauseInvites: boolean;
  };
  dmSpamProtection: {
    filterExplicitMedia: boolean;
    blockKnownSpam: boolean;
    rateLimitNewMembers: boolean;
    warnUnverifiedLinks: boolean;
    filterInvites: boolean;
  };
  autoMod: {
    blockFlaggedWords: boolean;
    blockSevereProfanity: boolean;
    blockSpamRepeated: boolean;
    blockEveryoneMentions: boolean;
    customBlocklist: string[];
  };
  permissions: {
    restrictEveryoneMention: boolean;
    disableUploadsUnverified: boolean;
    require2faModeration: boolean;
  };
}

export const DEFAULT_COLONY_SAFETY: ColonySafetySettingsState = {
  raidProtection: {
    captchaOnJoin: true,
    raidAlerts: true,
    autoPauseInvites: false,
  },
  dmSpamProtection: {
    filterExplicitMedia: true,
    blockKnownSpam: true,
    rateLimitNewMembers: true,
    warnUnverifiedLinks: true,
    filterInvites: true,
  },
  autoMod: {
    blockFlaggedWords: true,
    blockSevereProfanity: false,
    blockSpamRepeated: false,
    blockEveryoneMentions: false,
    customBlocklist: ['free nitro', 'crypto-airdrop', 'steam-gift-card'],
  },
  permissions: {
    restrictEveryoneMention: true,
    disableUploadsUnverified: false,
    require2faModeration: false,
  },
};

export function normalizeSafetySettings(raw: any): ColonySafetySettingsState {
  const src = raw && typeof raw === 'object' ? raw : {};
  return {
    raidProtection: {
      captchaOnJoin: src.raidProtection?.captchaOnJoin ?? DEFAULT_COLONY_SAFETY.raidProtection.captchaOnJoin,
      raidAlerts: src.raidProtection?.raidAlerts ?? DEFAULT_COLONY_SAFETY.raidProtection.raidAlerts,
      autoPauseInvites: src.raidProtection?.autoPauseInvites ?? DEFAULT_COLONY_SAFETY.raidProtection.autoPauseInvites,
    },
    dmSpamProtection: {
      filterExplicitMedia: src.dmSpamProtection?.filterExplicitMedia ?? DEFAULT_COLONY_SAFETY.dmSpamProtection.filterExplicitMedia,
      blockKnownSpam: src.dmSpamProtection?.blockKnownSpam ?? DEFAULT_COLONY_SAFETY.dmSpamProtection.blockKnownSpam,
      rateLimitNewMembers: src.dmSpamProtection?.rateLimitNewMembers ?? DEFAULT_COLONY_SAFETY.dmSpamProtection.rateLimitNewMembers,
      warnUnverifiedLinks: src.dmSpamProtection?.warnUnverifiedLinks ?? DEFAULT_COLONY_SAFETY.dmSpamProtection.warnUnverifiedLinks,
      filterInvites: src.dmSpamProtection?.filterInvites ?? DEFAULT_COLONY_SAFETY.dmSpamProtection.filterInvites,
    },
    autoMod: {
      blockFlaggedWords: src.autoMod?.blockFlaggedWords ?? DEFAULT_COLONY_SAFETY.autoMod.blockFlaggedWords,
      blockSevereProfanity: src.autoMod?.blockSevereProfanity ?? DEFAULT_COLONY_SAFETY.autoMod.blockSevereProfanity,
      blockSpamRepeated: src.autoMod?.blockSpamRepeated ?? DEFAULT_COLONY_SAFETY.autoMod.blockSpamRepeated,
      blockEveryoneMentions: src.autoMod?.blockEveryoneMentions ?? DEFAULT_COLONY_SAFETY.autoMod.blockEveryoneMentions,
      customBlocklist: Array.isArray(src.autoMod?.customBlocklist)
        ? src.autoMod.customBlocklist.map((w: any) => String(w || '').trim()).filter(Boolean)
        : [...DEFAULT_COLONY_SAFETY.autoMod.customBlocklist],
    },
    permissions: {
      restrictEveryoneMention: src.permissions?.restrictEveryoneMention ?? DEFAULT_COLONY_SAFETY.permissions.restrictEveryoneMention,
      disableUploadsUnverified: src.permissions?.disableUploadsUnverified ?? DEFAULT_COLONY_SAFETY.permissions.disableUploadsUnverified,
      require2faModeration: src.permissions?.require2faModeration ?? DEFAULT_COLONY_SAFETY.permissions.require2faModeration,
    },
  };
}
