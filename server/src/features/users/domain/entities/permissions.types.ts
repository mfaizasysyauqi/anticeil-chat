export type SensitiveFilterLevel = 'show' | 'blur' | 'block';

export type ContentSensitivityKind = 'mature' | 'graphic';

export type SafeDirectMessagingMode = 'safe' | 'friends' | 'none';

export type ProfileVisibilityMode = 'everyone' | 'friends' | 'colonies';

export interface PrivacySettingsPayload {
  safeDirectMessaging: SafeDirectMessagingMode;
  allowDmsFromServerMembers: boolean;
  allowFriendRequestsFrom: {
    everyone: boolean;
    friendsOfFriends: boolean;
    serverMembers: boolean;
  };
  useDataForImprovement: boolean;
  useDataForPersonalization: boolean;
  voiceE2eeEnabled: boolean;
  profileVisibility: ProfileVisibilityMode;
  showConnectedAccounts: boolean;
  showProfileActivity: boolean;
  hideEmailAndPhone: boolean;
  hideAgeRestrictedOnIos: boolean;
  explicitMediaFilter: 'blur' | 'block' | 'show';
  dmSpamFilter: 'all' | 'friends' | 'none';
  allowAgeRestrictedServers: boolean;
  useVoiceForImprovement: boolean;
}

export interface ActivityPrivacySettingsPayload {
  shareMyActivity: boolean;
  shareWhenOnline: boolean;
  shareWhenStreaming: boolean;
  shareServerScope: 'all' | 'small' | 'none';
  allowFriendsJoinGame: boolean;
  allowVoiceParticipantsJoinGame: boolean;
  colonyPrivacyMap: Record<string, boolean>;
  activityJoinOverrides: Record<string, boolean>;
}

export const DEFAULT_PRIVACY_SETTINGS: PrivacySettingsPayload = {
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
  hideAgeRestrictedOnIos: false,
  explicitMediaFilter: 'blur',
  dmSpamFilter: 'friends',
  allowAgeRestrictedServers: false,
  useVoiceForImprovement: true,
};

export const DEFAULT_ACTIVITY_PRIVACY_SETTINGS: ActivityPrivacySettingsPayload = {
  shareMyActivity: true,
  shareWhenOnline: true,
  shareWhenStreaming: true,
  shareServerScope: 'all',
  allowFriendsJoinGame: true,
  allowVoiceParticipantsJoinGame: true,
  colonyPrivacyMap: {},
  activityJoinOverrides: {},
};

export interface PermissionsSettingsPayload {
  contentFilterTab: ContentSensitivityKind;
  contentFilterSettings: {
    mature: { friends: SensitiveFilterLevel; others: SensitiveFilterLevel; server: SensitiveFilterLevel };
    graphic: { friends: SensitiveFilterLevel; others: SensitiveFilterLevel; server: SensitiveFilterLevel };
  };
  allowAgeRestrictedCommands: boolean;
  allowAgeRestrictedIos: boolean;
  spamFilterOption: 'all' | 'non-friends' | 'none';
  enableMessageRequests: boolean;
  showPersonalizedFriendRequests: boolean;
  allowGameDmsAndInvites: boolean;
  gameDmsVisibility: 'all' | 'game-players' | 'none';
  allowDmsFromServerMembers: boolean;
  colonyDmOverrides: Record<string, boolean>;
  allowFriendRequestsFrom: {
    everyone: boolean;
    friendsOfFriends: boolean;
    serverMembers: boolean;
  };
}

export const DEFAULT_PERMISSIONS_SETTINGS: PermissionsSettingsPayload = {
  contentFilterTab: 'mature',
  contentFilterSettings: {
    mature: { friends: 'show', others: 'block', server: 'show' },
    graphic: { friends: 'show', others: 'block', server: 'show' },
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

export interface PolicyEvalContext {
  ds: any;
  dbReady: boolean;
  resolveEquivalentUserIds?: (ds: any, userId: string) => Promise<string[]>;
  memoryHubMembers?: Record<string, Array<{ id?: string; userId?: string }>>;
  memoryHubs?: Array<{ id: string; ownerId?: string }>;
  memoryChannels?: Array<{ id: string; isDirectMessage?: boolean; dmUserId?: string }>;
  memoryMessages?: Record<string, Array<{ senderId?: string }>>;
}

export interface KvFriendRecord {
  id: string;
  name: string;
  username: string | null;
  avatar: string | null;
  email?: string | null;
  status?: string;
  createdAt?: string;
}

export interface KvFriendRequestRecord {
  id: string;
  senderId: string;
  senderName: string;
  senderUsername: string | null;
  senderAvatar: string | null;
  receiverId: string;
  receiverName: string;
  receiverUsername?: string | null;
  receiverAvatar?: string | null;
  note?: string | null;
  status: string;
  createdAt: string;
}

export interface KvMessageRequestRecord {
  id: string;
  receiverId: string;
  senderId: string;
  senderName: string;
  senderUsername: string | null;
  senderAvatar: string | null;
  initialMessage: string;
  isSpam: boolean;
  mutualServers: number;
  channelId?: string;
  createdAt: string;
}
