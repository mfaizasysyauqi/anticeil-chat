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

export interface ChatBackgroundSettings {
  imageUrl?: string | null;
  overlayOpacity?: number;
  positionX?: number;
  positionY?: number;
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
  chatBackground?: ChatBackgroundSettings;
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
  overlayMonitorIndex?: number;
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

export type UserSettingsUpdate = Omit<Partial<UserSettings>, 'voiceVideo'> & {
  voiceVideo?: Partial<VoiceVideoSettings>;
};

export interface AccountDataExport {
  blob: Blob;
  filename: string;
  data: unknown;
}
