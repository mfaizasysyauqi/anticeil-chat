import { api } from '@/core/network/api';

export interface PrivacySettings {
  safeDirectMessaging: 'safe' | 'friends' | 'none';
  allowDmsFromServerMembers: boolean;
  allowFriendRequestsFrom: {
    everyone: boolean;
    friendsOfFriends: boolean;
    serverMembers: boolean;
  };
  useDataForImprovement: boolean;
  useDataForPersonalization: boolean;
  voiceE2eeEnabled?: boolean;
  profileVisibility?: 'everyone' | 'friends' | 'colonies';
  showConnectedAccounts?: boolean;
  showProfileActivity?: boolean;
  hideEmailAndPhone?: boolean;
}

export interface PermissionsSettings {
  contentFilterTab: 'mature' | 'graphic';
  contentFilterSettings: {
    mature: { friends: string; others: string; server: string };
    graphic: { friends: string; others: string; server: string };
  };
  allowAgeRestrictedCommands: boolean;
  allowAgeRestrictedIos: boolean;
  spamFilterOption: 'all' | 'non-friends' | 'none';
  enableMessageRequests: boolean;
  showPersonalizedFriendRequests: boolean;
  allowGameDmsAndInvites: boolean;
  gameDmsVisibility: 'all' | 'game-players' | 'none';
  allowDmsFromServerMembers: boolean;
  colonyDmOverrides?: Record<string, boolean>;
  allowFriendRequestsFrom: {
    everyone: boolean;
    friendsOfFriends: boolean;
    serverMembers: boolean;
  };
}

export interface AccessibilitySettings {
  showUserAvatars: boolean;
  chatFontSize: number;
  alwaysUnderlineLinks: boolean;
  displayNameStyles: boolean;
  uiDensity: 'compact' | 'default' | 'spacious';
  chatMessageDisplay: 'default' | 'compact';
  spaceMessageGroups: number;
  zoomLevel: number;
  saturationLevel: number;
  applySaturationCustomColors: boolean;
  enableHighContrast: boolean;
  syncContrastSettings: boolean;
  roleColorsDisplay: 'names' | 'dot' | 'none';
  officialMessagesStyle: 'default' | 'contrast' | 'plain';
  showOnOffIndicators: boolean;
  enableReducedMotion: boolean;
  syncReducedMotionComputer: boolean;
  notificationDuration: number;
  playGifsFocused: boolean;
  playAnimatedEmoji: boolean;
  stickerAnimationMode: 'always' | 'interaction' | 'never';
  ttsRate?: number;
  showImageDescriptions?: boolean;
  useLegacyChatInput?: boolean;
}

export interface SystemSettings {
  autoStartApp: boolean;
  startMinimized: boolean;
  minimizeToTray: boolean;
  enableHardwareAcceleration: boolean;
  systemHelperInstalled?: boolean;
  customKeybinds: Array<{
    id: string;
    action: string;
    keybind: string;
    enabled: boolean;
  }>;
}

export interface ActivityPrivacySettings {
  shareMyActivity: boolean;
  shareWhenOnline: boolean;
  shareWhenStreaming: boolean;
  shareServerScope: 'all' | 'small' | 'none';
  allowFriendsJoinGame: boolean;
  allowVoiceParticipantsJoinGame: boolean;
  colonyPrivacyMap: Record<string, boolean>;
  activityJoinOverrides?: Record<string, boolean>;
}

export interface NotificationSettings {
  enableDesktopNotifications: boolean;
  enableTaskbarFlashing: boolean;
  notifyStreaming: boolean;
  notifyAnniversary: boolean;
  notifyFriendsOnline: boolean;
  notifyProfileUpdates: boolean;
  notifyReactions: 'all' | 'my-messages' | 'never';
  soundNewMessage: boolean;
  soundCurrentChannel: boolean;
  soundIncomingRing: boolean;
  disableAllSounds: boolean;
  enableUnreadBadges: boolean;
  emailCommunication: boolean;
  emailSocial: boolean;
  emailAnnouncements: boolean;
  emailTips: boolean;
  emailRecommendations: boolean;
  mobileTimeout: string;
  ttsNotifications: 'all-channels' | 'current-channel' | 'never' | 'all' | 'current';
  allowTtsCommand: boolean;
}

export interface CustomThemePreference {
  appearance: 'dark' | 'light';
  colors: string[];
  intensity: number;
}

export interface AppearanceSettings {
  theme: 'dark' | 'light' | 'system';
  accentColor: string;
  chatFontScale: 'small' | 'normal' | 'large';
  messageDisplay: 'cozy' | 'compact';
  sameAsDeviceTheme?: boolean;
  selectedDefaultTheme?: string;
  selectedColorTheme?: string;
  customTheme?: CustomThemePreference;
  syncThemeDevices?: boolean;
  applyThemeToProfiles?: boolean;
  selectedAppIcon?: string;
  showMediaFromLinks?: boolean;
  showMediaUploaded?: boolean;
  showEmbedsPreviews?: boolean;
  showEmojiReactions?: boolean;
  spoilerDisplay?: 'click' | 'mod' | 'always';
  openThreadsSplitView?: boolean;
  showUserAvatars?: boolean;
  showFavoritesServer?: boolean;
  previewMarkdownAsType?: boolean;
  convertEmoticonsToEmoji?: boolean;
  showStickersAutocomplete?: boolean;
  showGamesAutocomplete?: boolean;
  showSendMessageButton?: boolean;
  dmSearchScope?: 'single' | 'all';
  streamerModeEnabled?: boolean;
  autoStreamerModeObs?: boolean;
  streamerHidePersonalInfo?: boolean;
  streamerHideInviteLinks?: boolean;
  streamerDisableSounds?: boolean;
  streamerDisableNotifications?: boolean;
  streamerHideWindowCapture?: boolean;
  hideMutedChannels?: boolean;
}

export interface VoiceVideoSettings {
  inputDeviceId?: string;
  outputDeviceId?: string;
  inputVolume: number;
  outputVolume: number;
  inputProfile?: 'voice-isolation' | 'studio' | 'custom';
  autoSensitivity?: boolean;
  sensitivityThreshold?: number;
  noiseSuppression: 'krisp' | 'standard' | 'none' | boolean;
  echoCancellation: boolean;
  automaticGainControl?: boolean;
  advancedVoiceActivity?: boolean;
  bypassSystemAudio?: boolean;
  pushToTalk?: boolean;
  pushToTalkKey?: string;
  pttReleaseDelay?: number;
  cameraDeviceId?: string;
  alwaysPreviewVideo?: boolean;
  videoBackground?: string;
  customVideoBackgroundUrl?: string;
  showStreamPreviews?: boolean;
  streamResolution?: '720p' | '1080p' | '1440p' | '2160p' | 'source';
  streamFps?: 15 | 30 | 60;
  streamAttenuation?: boolean;
  streamAttenuationStrength?: number;
  screenHardwareAccel?: boolean;
  openH264?: boolean;
  soundDeafen?: boolean;
  soundUndeafen?: boolean;
  soundMute?: boolean;
  soundUnmute?: boolean;
  moreSoundsState?: Record<string, boolean>;
  soundboardVolume?: number;
  entranceServer?: string;
  entranceSound?: string;
  entranceSoundsByColony?: Record<string, string>;
  debugLogging?: boolean;
  audioSubsystem?: 'standard' | 'legacy' | 'experimental' | string;
  webrtcQos?: boolean;
  diagnosticPacketCapture?: boolean;
}

export const DEFAULT_MORE_SOUNDS_STATE: Record<string, boolean> = {
  cameraOn: true,
  cameraOff: true,
  voiceConnected: true,
  voiceDisconnected: true,
  userJoin: true,
  userLeave: true,
  screenShareStart: true,
  screenShareStop: true,
  pttActivate: true,
  pttDeactivate: true,
  streamStart: true,
  streamStop: true,
  activityLaunch: true,
  activityEnd: true,
  muteMember: true,
  deafenMember: true,
  ringingOutgoing: true,
  soundboardQuack: true,
};

export interface OverlaySettings {
  enableOverlay: boolean;
  enableLegacyOverlay: boolean;
  overlayLockKeybind: string;
  enableClickableRegions: boolean;
  widgetVoice: boolean;
  widgetQuickActions: boolean;
  widgetNotifications: boolean;
  widgetChat: boolean;
  widgetActivity: boolean;
  widgetVideo: boolean;
  widgetStreams: boolean;
  overlayAvatarSize: 'Large' | 'Small';
  overlayDisplayNames: 'Always' | 'Only While Speaking' | 'Never';
  overlayDisplayUsers: 'Always' | 'Only While Speaking';
  isVoiceWidgetPinned: boolean;
  overlayNotifMessages: boolean;
  overlayNotifWelcome: boolean;
  overlayNotifGoLive: boolean;
  overlayNotifGameActivity: boolean;
  overlayNotifNowPlaying: boolean;
  overlayOpacity?: number;
  alwaysOnTopDesktop?: boolean;
  widgetPositions?: Record<string, { x: number; y: number }>;
}

export interface UserSettings {
  privacy: PrivacySettings;
  permissions: PermissionsSettings;
  accessibility: AccessibilitySettings;
  system: SystemSettings;
  notifications: NotificationSettings;
  appearance: AppearanceSettings;
  voiceVideo: VoiceVideoSettings;
  overlay: OverlaySettings;
  activityPrivacy?: ActivityPrivacySettings;
  timeFormat?: 'auto' | '12h' | '24h';
  isAgeNoticeDismissed?: boolean;
  language: string;
  developer: {
    developerMode: boolean;
  };
}

export const DEFAULT_PERMISSIONS_SETTINGS: PermissionsSettings = {
  contentFilterTab: 'mature',
  contentFilterSettings: {
    mature: {
      friends: 'show',
      others: 'block',
      server: 'show',
    },
    graphic: {
      friends: 'show',
      others: 'block',
      server: 'show',
    },
  },
  allowAgeRestrictedCommands: false,
  allowAgeRestrictedIos: false,
  spamFilterOption: 'non-friends',
  enableMessageRequests: true,
  showPersonalizedFriendRequests: true,
  allowGameDmsAndInvites: true,
  gameDmsVisibility: 'all',
  allowDmsFromServerMembers: true,
  colonyDmOverrides: {},
  allowFriendRequestsFrom: {
    everyone: true,
    friendsOfFriends: true,
    serverMembers: true,
  },
};

export const DEFAULT_ACCESSIBILITY_SETTINGS: AccessibilitySettings = {
  showUserAvatars: true,
  chatFontSize: 16,
  alwaysUnderlineLinks: false,
  displayNameStyles: true,
  uiDensity: 'default',
  chatMessageDisplay: 'default',
  spaceMessageGroups: 16,
  zoomLevel: 100,
  saturationLevel: 100,
  applySaturationCustomColors: false,
  enableHighContrast: false,
  syncContrastSettings: true,
  roleColorsDisplay: 'names',
  officialMessagesStyle: 'default',
  showOnOffIndicators: false,
  enableReducedMotion: false,
  syncReducedMotionComputer: true,
  notificationDuration: 3,
  playGifsFocused: true,
  playAnimatedEmoji: true,
  stickerAnimationMode: 'always',
  ttsRate: 1.0,
  showImageDescriptions: false,
  useLegacyChatInput: false,
};

export const DEFAULT_SYSTEM_SETTINGS: SystemSettings = {
  autoStartApp: true,
  startMinimized: false,
  minimizeToTray: true,
  enableHardwareAcceleration: true,
  systemHelperInstalled: false,
  customKeybinds: [
    {
      id: 'kb-1',
      action: 'Activate Overlay Chat',
      keybind: 'No Keybind Set',
      enabled: true,
    },
  ],
};

export const DEFAULT_ACTIVITY_PRIVACY_SETTINGS: ActivityPrivacySettings = {
  shareMyActivity: true,
  shareWhenOnline: true,
  shareWhenStreaming: true,
  shareServerScope: 'all',
  allowFriendsJoinGame: true,
  allowVoiceParticipantsJoinGame: true,
  colonyPrivacyMap: {},
  activityJoinOverrides: {},
};

const SETTINGS_STORAGE_KEY = 'anticeil_user_settings';

export const DEFAULT_USER_SETTINGS: UserSettings = {
  privacy: {
    safeDirectMessaging: 'safe',
    allowDmsFromServerMembers: true,
    allowFriendRequestsFrom: {
      everyone: true,
      friendsOfFriends: true,
      serverMembers: true,
    },
    useDataForImprovement: true,
    useDataForPersonalization: true,
    voiceE2eeEnabled: true,
    profileVisibility: 'everyone',
    showConnectedAccounts: true,
    showProfileActivity: true,
    hideEmailAndPhone: false,
  },
  permissions: DEFAULT_PERMISSIONS_SETTINGS,
  accessibility: DEFAULT_ACCESSIBILITY_SETTINGS,
  system: DEFAULT_SYSTEM_SETTINGS,
  notifications: {
    enableDesktopNotifications: true,
    enableTaskbarFlashing: true,
    notifyStreaming: true,
    notifyAnniversary: true,
    notifyFriendsOnline: true,
    notifyProfileUpdates: true,
    notifyReactions: 'all',
    soundNewMessage: true,
    soundCurrentChannel: false,
    soundIncomingRing: true,
    disableAllSounds: false,
    enableUnreadBadges: true,
    emailCommunication: true,
    emailSocial: true,
    emailAnnouncements: false,
    emailTips: false,
    emailRecommendations: false,
    mobileTimeout: '10m',
    ttsNotifications: 'never',
    allowTtsCommand: true,
  },
  appearance: {
    theme: 'dark',
    accentColor: 'teal',
    chatFontScale: 'normal',
    messageDisplay: 'cozy',
    sameAsDeviceTheme: false,
    selectedDefaultTheme: 'navy',
    selectedColorTheme: 'default_dark',
    syncThemeDevices: true,
    applyThemeToProfiles: false,
    selectedAppIcon: 'default',
    showMediaFromLinks: true,
    showMediaUploaded: true,
    showEmbedsPreviews: true,
    showEmojiReactions: true,
    spoilerDisplay: 'click',
    openThreadsSplitView: true,
    showUserAvatars: true,
    showFavoritesServer: false,
    previewMarkdownAsType: true,
    convertEmoticonsToEmoji: true,
    showStickersAutocomplete: false,
    showGamesAutocomplete: true,
    showSendMessageButton: false,
    dmSearchScope: 'single',
    streamerModeEnabled: false,
    autoStreamerModeObs: true,
    streamerHidePersonalInfo: true,
    streamerHideInviteLinks: true,
    streamerDisableSounds: true,
    streamerDisableNotifications: true,
    streamerHideWindowCapture: false,
  },
  voiceVideo: {
    inputDeviceId: 'default',
    outputDeviceId: 'default',
    inputVolume: 100,
    outputVolume: 100,
    inputProfile: 'voice-isolation',
    autoSensitivity: true,
    sensitivityThreshold: 50,
    noiseSuppression: 'krisp',
    echoCancellation: true,
    automaticGainControl: true,
    advancedVoiceActivity: true,
    bypassSystemAudio: false,
    pushToTalk: false,
    pushToTalkKey: 'Space',
    pttReleaseDelay: 200,
    cameraDeviceId: 'default',
    alwaysPreviewVideo: false,
    videoBackground: 'none',
    customVideoBackgroundUrl: '',
    showStreamPreviews: true,
    streamResolution: '1080p',
    streamFps: 60,
    streamAttenuation: true,
    streamAttenuationStrength: 75,
    screenHardwareAccel: true,
    openH264: true,
    soundDeafen: true,
    soundUndeafen: true,
    soundMute: true,
    soundUnmute: true,
    moreSoundsState: { ...DEFAULT_MORE_SOUNDS_STATE },
    soundboardVolume: 100,
    entranceServer: 'all',
    entranceSound: 'none',
    entranceSoundsByColony: {},
    debugLogging: false,
    audioSubsystem: 'standard',
    webrtcQos: true,
    diagnosticPacketCapture: false,
  },
  overlay: {
    enableOverlay: true,
    enableLegacyOverlay: true,
    overlayLockKeybind: "SHIFT + '",
    enableClickableRegions: true,
    widgetVoice: true,
    widgetQuickActions: true,
    widgetNotifications: true,
    widgetChat: true,
    widgetActivity: true,
    widgetVideo: true,
    widgetStreams: true,
    overlayAvatarSize: 'Large',
    overlayDisplayNames: 'Always',
    overlayDisplayUsers: 'Always',
    isVoiceWidgetPinned: true,
    overlayNotifMessages: true,
    overlayNotifWelcome: true,
    overlayNotifGoLive: true,
    overlayNotifGameActivity: true,
    overlayNotifNowPlaying: true,
    overlayOpacity: 92,
    alwaysOnTopDesktop: false,
    widgetPositions: {},
  },
  activityPrivacy: DEFAULT_ACTIVITY_PRIVACY_SETTINGS,
  timeFormat: 'auto',
  language: 'id',
  developer: {
    developerMode: false,
  },
};

const NESTED_SETTING_SECTIONS = [
  'privacy',
  'permissions',
  'accessibility',
  'system',
  'notifications',
  'appearance',
  'voiceVideo',
  'overlay',
  'activityPrivacy',
  'developer',
] as const;

const EXTRA_DRAFT_KEYS = {
  colorTheme: 'anticeil_color_theme',
  customThemeConfig: 'anticeil_custom_theme_config',
  appIcon: 'anticeil_app_icon',
  themeMode: 'anticeil_theme',
  locale: 'anticeil_locale',
  timeFormat: 'anticeil_time_format',
  voiceSettings: 'anticeil_voice_settings_v1',
  voiceE2ee: 'anticeil_voice_e2ee_enabled',
} as const;

export interface SettingsDraftSnapshot {
  settingsJson: string;
  colorTheme: string | null;
  customThemeConfig: string | null;
  appIcon: string | null;
  themeMode: string | null;
  locale: string | null;
  timeFormat: string | null;
  voiceSettings: string | null;
  voiceE2ee: string | null;
}

function mergeUserSettings(
  base: Partial<UserSettings>,
  patch: Partial<UserSettings>,
): UserSettings {
  const merged: any = {
    ...DEFAULT_USER_SETTINGS,
    ...base,
    ...patch,
  };
  for (const section of NESTED_SETTING_SECTIONS) {
    merged[section] = {
      ...(DEFAULT_USER_SETTINGS as any)[section],
      ...((base as any)[section] || {}),
      ...((patch as any)[section] || {}),
    };
  }
  if (merged.privacy) {
    merged.privacy.allowFriendRequestsFrom = {
      ...DEFAULT_USER_SETTINGS.privacy.allowFriendRequestsFrom,
      ...(base.privacy?.allowFriendRequestsFrom || {}),
      ...(patch.privacy?.allowFriendRequestsFrom || {}),
    };
  }
  if (merged.activityPrivacy) {
    merged.activityPrivacy.colonyPrivacyMap = {
      ...(DEFAULT_ACTIVITY_PRIVACY_SETTINGS.colonyPrivacyMap || {}),
      ...(base.activityPrivacy?.colonyPrivacyMap || {}),
      ...(patch.activityPrivacy?.colonyPrivacyMap || {}),
    };
    merged.activityPrivacy.activityJoinOverrides = {
      ...(DEFAULT_ACTIVITY_PRIVACY_SETTINGS.activityJoinOverrides || {}),
      ...(base.activityPrivacy?.activityJoinOverrides || {}),
      ...(patch.activityPrivacy?.activityJoinOverrides || {}),
    };
  }
  if (merged.voiceVideo) {
    const vv = merged.voiceVideo;
    if (typeof vv.noiseSuppression === 'boolean') {
      vv.noiseSuppression = vv.noiseSuppression ? 'standard' : 'none';
    }
    vv.moreSoundsState = {
      ...DEFAULT_MORE_SOUNDS_STATE,
      ...(base.voiceVideo?.moreSoundsState || {}),
      ...(patch.voiceVideo?.moreSoundsState || {}),
    };
    vv.entranceSoundsByColony = {
      ...(base.voiceVideo?.entranceSoundsByColony || {}),
      ...(patch.voiceVideo?.entranceSoundsByColony || {}),
    };
  }
  return merged as UserSettings;
}

function mergePartialSettingsPatch(
  acc: Partial<UserSettings>,
  updates: Partial<UserSettings>,
): Partial<UserSettings> {
  const next: any = { ...acc, ...updates };
  for (const section of NESTED_SETTING_SECTIONS) {
    if ((acc as any)[section] || (updates as any)[section]) {
      next[section] = {
        ...((acc as any)[section] || {}),
        ...((updates as any)[section] || {}),
      };
    }
  }
  if (next.privacy && (acc.privacy?.allowFriendRequestsFrom || updates.privacy?.allowFriendRequestsFrom)) {
    next.privacy.allowFriendRequestsFrom = {
      ...(acc.privacy?.allowFriendRequestsFrom || {}),
      ...(updates.privacy?.allowFriendRequestsFrom || {}),
    };
  }
  if (next.activityPrivacy) {
    if (acc.activityPrivacy?.colonyPrivacyMap || updates.activityPrivacy?.colonyPrivacyMap) {
      next.activityPrivacy.colonyPrivacyMap = {
        ...(acc.activityPrivacy?.colonyPrivacyMap || {}),
        ...(updates.activityPrivacy?.colonyPrivacyMap || {}),
      };
    }
    if (acc.activityPrivacy?.activityJoinOverrides || updates.activityPrivacy?.activityJoinOverrides) {
      next.activityPrivacy.activityJoinOverrides = {
        ...(acc.activityPrivacy?.activityJoinOverrides || {}),
        ...(updates.activityPrivacy?.activityJoinOverrides || {}),
      };
    }
  }
  if (next.voiceVideo && (acc.voiceVideo?.moreSoundsState || updates.voiceVideo?.moreSoundsState)) {
    next.voiceVideo.moreSoundsState = {
      ...(acc.voiceVideo?.moreSoundsState || {}),
      ...(updates.voiceVideo?.moreSoundsState || {}),
    };
  }
  if (next.voiceVideo && (acc.voiceVideo?.entranceSoundsByColony || updates.voiceVideo?.entranceSoundsByColony)) {
    next.voiceVideo.entranceSoundsByColony = {
      ...(acc.voiceVideo?.entranceSoundsByColony || {}),
      ...(updates.voiceVideo?.entranceSoundsByColony || {}),
    };
  }
  return next;
}

function readCachedUserSettings(): UserSettings {
  try {
    const stored = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (stored) {
      return mergeUserSettings(JSON.parse(stored), {});
    }
  } catch {}
  return mergeUserSettings({}, {});
}

function safeGetStorage(key: string): string | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
  } catch {
    return null;
  }
}

function safeSetOrRemoveStorage(key: string, value: string | null): void {
  try {
    if (typeof localStorage === 'undefined') return;
    if (value === null) {
      localStorage.removeItem(key);
    } else {
      localStorage.setItem(key, value);
    }
  } catch {}
}

let draftSessionActive = false;
let draftUserEdited = false;
let draftBaseline: SettingsDraftSnapshot | null = null;
let pendingDraftUpdates: Partial<UserSettings> = {};

function captureDraftSnapshot(): SettingsDraftSnapshot {
  return {
    settingsJson: JSON.stringify(readCachedUserSettings()),
    colorTheme: safeGetStorage(EXTRA_DRAFT_KEYS.colorTheme) || 'default_dark',
    customThemeConfig: safeGetStorage(EXTRA_DRAFT_KEYS.customThemeConfig),
    appIcon: safeGetStorage(EXTRA_DRAFT_KEYS.appIcon) || 'default',
    themeMode: safeGetStorage(EXTRA_DRAFT_KEYS.themeMode) || 'dark',
    locale: safeGetStorage(EXTRA_DRAFT_KEYS.locale) || 'id',
    timeFormat: safeGetStorage(EXTRA_DRAFT_KEYS.timeFormat) || 'auto',
    voiceSettings: safeGetStorage(EXTRA_DRAFT_KEYS.voiceSettings),
    voiceE2ee: safeGetStorage(EXTRA_DRAFT_KEYS.voiceE2ee),
  };
}

function emitUserSettingsUpdated(settings?: UserSettings): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('anticeil_user_settings_updated', {
        detail: settings || readCachedUserSettings(),
      }),
    );
  }
}

function emitDraftChanged(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('anticeil_settings_draft_changed'));
  }
}

export const userSettingsApi = {
  getCachedSettings: readCachedUserSettings,

  beginDraftSession: () => {
    draftSessionActive = true;
    draftUserEdited = false;
    pendingDraftUpdates = {};
    draftBaseline = captureDraftSnapshot();
    emitDraftChanged();
  },

  endDraftSession: () => {
    draftSessionActive = false;
    draftUserEdited = false;
    pendingDraftUpdates = {};
    draftBaseline = null;
  },

  syncVoiceBaseline: () => {
    if (draftSessionActive && !draftUserEdited && draftBaseline) {
      draftBaseline = {
        ...draftBaseline,
        voiceSettings: safeGetStorage(EXTRA_DRAFT_KEYS.voiceSettings),
      };
    }
  },

  isDraftDirty: (): boolean => {
    if (!draftSessionActive || !draftBaseline) return false;
    const current = captureDraftSnapshot();
    return (
      current.settingsJson !== draftBaseline.settingsJson ||
      current.colorTheme !== draftBaseline.colorTheme ||
      current.customThemeConfig !== draftBaseline.customThemeConfig ||
      current.appIcon !== draftBaseline.appIcon ||
      current.themeMode !== draftBaseline.themeMode ||
      current.locale !== draftBaseline.locale ||
      current.timeFormat !== draftBaseline.timeFormat ||
      current.voiceSettings !== draftBaseline.voiceSettings ||
      current.voiceE2ee !== draftBaseline.voiceE2ee
    );
  },

  commitDraftSession: async (): Promise<UserSettings> => {
    const patch = pendingDraftUpdates;
    const current = readCachedUserSettings();
    let finalSettings = current;

    if (Object.keys(patch).length > 0) {
      try {
        const res = await api.put<UserSettings>('/v1/users/me/settings', patch);
        if (res && typeof res === 'object') {
          finalSettings = mergeUserSettings(current, res);
          safeSetOrRemoveStorage(SETTINGS_STORAGE_KEY, JSON.stringify(finalSettings));
        }
      } catch {}
    }

    pendingDraftUpdates = {};
    draftUserEdited = false;
    draftBaseline = captureDraftSnapshot();
    emitDraftChanged();
    emitUserSettingsUpdated(finalSettings);
    return finalSettings;
  },

  revertDraftSession: (): SettingsDraftSnapshot | null => {
    if (!draftBaseline) return null;
    const snap = draftBaseline;
    safeSetOrRemoveStorage(SETTINGS_STORAGE_KEY, snap.settingsJson);
    safeSetOrRemoveStorage(EXTRA_DRAFT_KEYS.colorTheme, snap.colorTheme);
    safeSetOrRemoveStorage(EXTRA_DRAFT_KEYS.customThemeConfig, snap.customThemeConfig);
    safeSetOrRemoveStorage(EXTRA_DRAFT_KEYS.appIcon, snap.appIcon);
    safeSetOrRemoveStorage(EXTRA_DRAFT_KEYS.themeMode, snap.themeMode);
    safeSetOrRemoveStorage(EXTRA_DRAFT_KEYS.locale, snap.locale);
    safeSetOrRemoveStorage(EXTRA_DRAFT_KEYS.timeFormat, snap.timeFormat);
    safeSetOrRemoveStorage(EXTRA_DRAFT_KEYS.voiceSettings, snap.voiceSettings);
    safeSetOrRemoveStorage(EXTRA_DRAFT_KEYS.voiceE2ee, snap.voiceE2ee);

    pendingDraftUpdates = {};
    draftUserEdited = false;
    emitDraftChanged();
    emitUserSettingsUpdated();
    return snap;
  },

  getSettings: async (): Promise<UserSettings> => {
    const cached = readCachedUserSettings();

    // While user has unsaved edits in the modal, keep their draft intact
    if (draftSessionActive && draftUserEdited) {
      return cached;
    }

    // Fetch fresh from backend
    try {
      const remote = await api.get<UserSettings>('/v1/users/me/settings');
      if (remote && typeof remote === 'object' && !(draftSessionActive && draftUserEdited)) {
        const merged = mergeUserSettings(cached, remote);
        safeSetOrRemoveStorage(SETTINGS_STORAGE_KEY, JSON.stringify(merged));
        if (merged.timeFormat) {
          safeSetOrRemoveStorage(EXTRA_DRAFT_KEYS.timeFormat, merged.timeFormat);
        }
        if (typeof merged.privacy?.voiceE2eeEnabled === 'boolean') {
          safeSetOrRemoveStorage(
            EXTRA_DRAFT_KEYS.voiceE2ee,
            merged.privacy.voiceE2eeEnabled ? 'true' : 'false',
          );
        }
        if (merged.appearance?.selectedAppIcon) {
          safeSetOrRemoveStorage(EXTRA_DRAFT_KEYS.appIcon, merged.appearance.selectedAppIcon);
        }
        if (merged.appearance?.selectedColorTheme) {
          safeSetOrRemoveStorage(EXTRA_DRAFT_KEYS.colorTheme, merged.appearance.selectedColorTheme);
        }
        if (merged.appearance?.customTheme) {
          safeSetOrRemoveStorage(
            EXTRA_DRAFT_KEYS.customThemeConfig,
            JSON.stringify(merged.appearance.customTheme),
          );
        }
        if (draftSessionActive && !draftUserEdited && draftBaseline) {
          draftBaseline = {
            ...draftBaseline,
            settingsJson: JSON.stringify(merged),
            voiceE2ee: safeGetStorage(EXTRA_DRAFT_KEYS.voiceE2ee),
          };
        }
        emitUserSettingsUpdated(merged);
        return merged;
      }
    } catch {}

    return cached;
  },

  updateSettings: async (
    updates: Omit<Partial<UserSettings>, 'voiceVideo'> & {
      voiceVideo?: Partial<VoiceVideoSettings>;
    },
  ): Promise<UserSettings> => {
    const current = readCachedUserSettings();
    const updated = mergeUserSettings(current, updates as Partial<UserSettings>);
    safeSetOrRemoveStorage(SETTINGS_STORAGE_KEY, JSON.stringify(updated));
    if (typeof updates.privacy?.voiceE2eeEnabled === 'boolean') {
      safeSetOrRemoveStorage(
        EXTRA_DRAFT_KEYS.voiceE2ee,
        updates.privacy.voiceE2eeEnabled ? 'true' : 'false',
      );
    }
    emitUserSettingsUpdated(updated);

    if (draftSessionActive) {
      pendingDraftUpdates = mergePartialSettingsPatch(
        pendingDraftUpdates,
        updates as Partial<UserSettings>,
      );
      draftUserEdited = true;
      emitDraftChanged();
      return updated;
    }

    // Persist to backend immediately when outside User Settings draft session
    try {
      const res = await api.put<UserSettings>('/v1/users/me/settings', updates);
      if (res && typeof res === 'object') {
        const finalMerged = mergeUserSettings(updated, res);
        safeSetOrRemoveStorage(SETTINGS_STORAGE_KEY, JSON.stringify(finalMerged));
        emitUserSettingsUpdated(finalMerged);
        return finalMerged;
      }
    } catch {}

    return updated;
  },

  exportAccountData: async (): Promise<{ blob: Blob; filename: string; data: any }> => {
    const remote = await api.get<any>('/v1/users/me/data-export');
    const json = JSON.stringify(remote, null, 2);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const dateTag = new Date().toISOString().slice(0, 10);
    return {
      blob,
      filename: `anticeil-data-package-${dateTag}.json`,
      data: remote,
    };
  },
};
