import type * as React from 'react';

export interface SafetyModalsProps {
  activeModal: 'raid' | 'dm' | 'automod' | 'permissions' | null;
  onCloseModal: () => void;
  isSaving: boolean;
  onSaveSettings: (sectionName: string) => Promise<void>;
  raidProtection: {
    captchaOnJoin: boolean;
    raidAlerts: boolean;
    autoPauseInvites: boolean;
  };
  setRaidProtection: React.Dispatch<
    React.SetStateAction<{
      captchaOnJoin: boolean;
      raidAlerts: boolean;
      autoPauseInvites: boolean;
    }>
  >;
  dmSpamProtection: {
    filterExplicitMedia: boolean;
    blockKnownSpam: boolean;
    rateLimitNewMembers: boolean;
    warnUnverifiedLinks: boolean;
    filterInvites: boolean;
  };
  setDmSpamProtection: React.Dispatch<
    React.SetStateAction<{
      filterExplicitMedia: boolean;
      blockKnownSpam: boolean;
      rateLimitNewMembers: boolean;
      warnUnverifiedLinks: boolean;
      filterInvites: boolean;
    }>
  >;
  autoMod: {
    blockFlaggedWords: boolean;
    blockSevereProfanity: boolean;
    blockSpamRepeated: boolean;
    blockEveryoneMentions: boolean;
    customBlocklist: string[];
  };
  setAutoMod: React.Dispatch<
    React.SetStateAction<{
      blockFlaggedWords: boolean;
      blockSevereProfanity: boolean;
      blockSpamRepeated: boolean;
      blockEveryoneMentions: boolean;
      customBlocklist: string[];
    }>
  >;
  newKeywordInput: string;
  setNewKeywordInput: React.Dispatch<React.SetStateAction<string>>;
  onAddKeyword: () => void;
  onRemoveKeyword: (keyword: string) => void;
  permissions: {
    restrictEveryoneMention: boolean;
    disableUploadsUnverified: boolean;
    require2faModeration: boolean;
  };
  setPermissions: React.Dispatch<
    React.SetStateAction<{
      restrictEveryoneMention: boolean;
      disableUploadsUnverified: boolean;
      require2faModeration: boolean;
    }>
  >;
  t: (key: string, params?: Record<string, any>) => string;
}

