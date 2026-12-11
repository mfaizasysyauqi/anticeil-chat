export type ColonyRole =
  | 'owner'
  | 'admin'
  | 'moderator'
  | 'member'
  | 'bot'
  | 'platform_admin'
  | 'platform_operator'
  | 'project_admin'
  | 'project_editor'
  | 'project_viewer'
  | 'creator'
  | 'pro'
  | (string & {});

export type {
  ColonyId,
  ColonyCustomEmoji,
  ColonySticker,
  ColonySound,
  Colony,
  ColonyCreatorIntegration,
} from '@/features/colonies/domain/entities/colony';

export type ColonyChannelType = 'text' | 'voice' | 'forum' | 'kanban' | 'announcement' | 'stage';

export interface ChannelPermissionOverwrite {
  id: string; // role ID or member ID (e.g. '@everyone', 'role-admin', 'user-123')
  type: 'role' | 'member';
  name?: string;
  allow: string[];
  deny: string[];
}

export type ColonyChannel = {
  id: string;
  name: string;
  description: string;
  category: 'CHANNELS' | 'DIRECT MESSAGES';
  colonyId?: string;
  hubId?: string;
  isDirectMessage?: boolean;
  dmUserId?: string;
  isGroupDm?: boolean;
  dmUserIds?: string[];
  dmIcon?: string;
  avatar?: string | null;
  recipientAvatar?: string | null;
  ownerId?: string;
  unreadCount?: number;
  type?: ColonyChannelType;
  isPrivate?: boolean;
  slowmode?: number;
  contentVisibility?: 'default' | 'spoiler' | 'nsfw';
  categoryId?: string;
  categoryName?: string;
  isMuted?: boolean;
  mutedUntil?: string | null;
  permissionOverwrites?: ChannelPermissionOverwrite[];
  isAnnouncement?: boolean;
  defaultAutoArchiveDuration?: number;
  topic?: string;
  userLimit?: number; // 0 = default safe cap, 1-25 for voice channel (WebRTC Mesh)
  bitrate?: number; // bitrate in bps (e.g. 64000, 96000, 128000, 256000, 384000)
};

import { COLONY_LIMITS } from '@/core/constants/layout';
export { COLONY_LIMITS };

export function resolveChannelType(channel?: Partial<ColonyChannel> | null): ColonyChannelType {
  if (!channel) return 'text';
  if (channel.isAnnouncement) return 'announcement';
  const rawType = (channel.type || '').toLowerCase();
  if (
    rawType === 'voice' ||
    rawType === 'forum' ||
    rawType === 'kanban' ||
    rawType === 'announcement' ||
    rawType === 'stage'
  ) {
    return rawType as ColonyChannelType;
  }
  const identifier = ((channel.name || '') + ' ' + (channel.id || '')).toLowerCase();
  if (identifier.includes('announcement') || identifier.includes('pengumuman') || identifier.includes('broadcast')) {
    return 'announcement';
  }
  if (identifier.includes('stage') || identifier.includes('panggung')) {
    return 'stage';
  }
  if (identifier.includes('voice') || identifier.includes('suara')) {
    return 'voice';
  }
  if (identifier.includes('forum') || identifier.includes('diskusi') || identifier.includes('thread')) {
    return 'forum';
  }
  if (identifier.includes('kanban') || identifier.includes('board') || identifier.includes('tugas')) {
    return 'kanban';
  }
  return 'text';
}

export type DiscordPollAnswer = {
  id: number | string;
  text: string;
  emoji?: string;
  votes?: string[]; // userIds who voted for this option
};

export type DiscordPollData = {
  question: string;
  answers: DiscordPollAnswer[];
  allowMultiselect?: boolean;
  durationHours?: number;
  expiresAt?: string; // ISO string
  closed?: boolean;
};

export type ColonyAttachment = {
  type: 'image' | 'video' | 'audio' | 'voice-note' | 'file' | 'template' | 'sticker' | 'gif' | 'gift' | 'activity' | 'poll' | 'system_event';
  url: string;
  name: string;
  size?: string;
  duration?: number;
  s3Key?: string;
  uploadedAt?: string;
  retentionPaused?: boolean;
  expiresAt?: string | null;
  expired?: boolean;
  expiredAt?: string;
  systemData?: {
    kind: 'welcome' | 'boost' | 'tips';
    colonyId?: string;
    colonyName?: string;
    replyWelcomeSticker?: boolean;
    targetUserId?: string;
    targetUserName?: string;
    targetUserAvatar?: string | null;
    boostsCount?: number;
    boostTier?: number;
    tips?: Array<{ id: string; label: string }>;
  };
  templateData?: {
    name: string;
    description: string;
    pieceCount: number;
    price?: string;
    flowJson?: string;
  };
  giftData?: {
    tier: 'nectar' | 'pollen' | 'royal' | 'nitro' | 'nitro_basic';
    price: string;
    claimed?: boolean;
    code?: string;
  };
  activityData?: {
    appId: string;
    name: string;
    developer?: string;
    description?: string;
    icon?: string;
    iconBg?: string;
    bannerGradient?: string;
    startedBy?: string;
    startedById?: string;
    startedByAvatar?: string | null;
    channelId?: string;
    channelName?: string;
  };
  pollData?: DiscordPollData;
};

export type ColonyMessageReply = {
  id: string;
  senderId: string;
  senderName: string;
  senderUsername?: string | null;
  content: string;
  senderAvatar?: string | null;
};

export type ColonyMessage = {
  replyTo?: ColonyMessageReply | null;
  id: string;
  channelId: string;
  senderId: string;
  senderName: string;
  senderEmail: string;
  senderAvatar?: string | null;
  senderRole: ColonyRole;
  content: string;
  createdAt: string;
  editedAt?: string | null;
  attachments?: ColonyAttachment[];
  poll?: DiscordPollData;
  reactions?: Record<string, string[]>; // emoji: [userId, ...]
  superReactions?: Record<string, string[]>; // super emoji: [userId, ...]
  isPinned?: boolean;
  pinnedAt?: string | null;
  pinnedBy?: string | null;
  threadId?: string | null;
  crosspostSource?: {
    sourceChannelId: string;
    sourceChannelName: string;
    sourceColonyId: string;
    sourceColonyName: string;
    originalMessageId?: string;
    originalSenderName?: string;
  } | null;
};

export type ColonyChannelNotificationLevel = 'default' | 'all' | 'mentions' | 'nothing';

export type ColonyChannelNotification = {
  id?: string;
  channelId: string;
  userId: string;
  level: ColonyChannelNotificationLevel;
  isMuted: boolean;
  mutedUntil?: string | null;
};

export type ColonyThread = {
  id: string;
  channelId: string;
  name: string;
  creatorId: string;
  creatorName: string;
  creatorAvatar?: string | null;
  messageCount: number;
  lastMessageAt: string;
  createdAt?: string;
  created?: string;
  updated?: string;
  updatedAt?: string;
};

export type ColonyMember = {
  id: string;
  name: string;
  email: string;
  username?: string | null;
  avatar?: string | null;
  role: ColonyRole;
  roleLabel?: string;
  platformRole?: string;
  projectRole?: string | null;
  isBooster?: boolean;
  subscriptionPlan?: 'free' | 'nectar_basic' | 'nectar_boost' | 'royal_enterprise';
  status: 'online' | 'idle' | 'offline';
  customStatus?: string;
  bio?: string;
  activity?: string;
  joinedAt?: string;
  accountCreatedAt?: string;
  joinMethod?: string;
  nickname?: string;
};

export type ColonyAuditEntry = {
  id: string;
  colonyId: string;
  hubId?: string;
  action: string;
  actorId?: string | null;
  actorName: string;
  actorAvatar?: string | null;
  targetId?: string | null;
  targetName?: string;
  details?: Record<string, any> | string;
  createdAt: string;
};

export type ColonyInvite = {
  id: string;
  colonyId: string;
  hubId?: string;
  code: string;
  inviterId?: string | null;
  inviterName?: string;
  channelId?: string | null;
  uses: number;
  maxUses?: number;
  expiresAt?: string | null;
  createdAt: string;
};

export type ColonyInvitePreview = {
  valid: boolean;
  code: string;
  kind?: 'primary' | 'custom' | 'vanity';
  colony?: Colony;
  inviterName?: string;
  uses?: number;
  maxUses?: number;
  expiresAt?: string | null;
  isPaused?: boolean;
  alreadyMember?: boolean;
  isBanned?: boolean;
  errorCode?: string | null;
  message?: string | null;
};

export type ColonyBan = {
  id: string;
  colonyId: string;
  userId: string;
  userName: string;
  userEmail?: string;
  reason: string;
  bannedByName?: string;
  deleteMessageDays?: number;
  deletedMessagesCount?: number;
  createdAt: string;
};

export type ColonyTimeout = {
  hubId: string;
  userId: string;
  until: string;
  reason?: string;
  moderatorId?: string;
  moderatorName?: string;
  updatedAt?: string;
};

export type ColonyModReport = {
  id: string;
  messageId: string;
  channelId: string;
  hubId: string;
  reporterId: string;
  reporterName?: string;
  senderId?: string;
  senderName?: string;
  reason: string;
  contentSnapshot?: string;
  status: 'open' | 'resolved' | 'dismissed';
  resolvedBy?: string;
  resolvedByName?: string;
  resolvedAt?: string;
  deletedMessage?: boolean;
  createdAt: string;
};

export type ColonyCustomRole = {
  id: string;
  colonyId: string;
  name: string;
  color: string;
  permissions: string[];
  memberCount?: number;
  position?: number;
  icon?: string | null;
  style?: string;
  hoist?: boolean;
  mentionable?: boolean;
  requirements?: Array<{ id: string; platform: string; condition: string }>;
};

export type ColonyStats = {
  totalMessages: number;
  totalChannels: number;
  totalMembers: number;
  totalBots: number;
  botMessages: number;
  channelActivity: Array<{ channelId: string; channelName: string; messageCount: number }>;
};

import type {
  Colony,
  ColonyCustomEmoji,
  ColonyApp,
  ColonySafetySettings,
  ColonyCommunitySettings,
  ColonyOnboarding,
  ColonyOnboardingQuestion,
  ColonyOnboardingOption,
  ColonyTemplateSettings,
  ColonyInsights,
  ColonyAccessSettings,
  ColonyApplication,
} from '@/features/colonies/domain/entities/colony';
export type {
  ColonyApp,
  ColonySafetySettings,
  ColonyCommunitySettings,
  ColonyOnboarding,
  ColonyOnboardingQuestion,
  ColonyOnboardingOption,
  ColonyTemplateSettings,
  ColonyInsights,
  ColonyAccessSettings,
  ColonyApplication,
};

// ── Domain Aliases ────────────────────────────────────────────────────
export type Server = Colony;
export type ServerId = string;
export type ServerRole = ColonyRole;
export type Channel = ColonyChannel;
export type ChannelType = ColonyChannelType;
export type ChatMessage = ColonyMessage;
export type ChatAttachment = ColonyAttachment;
export type ChatThread = ColonyThread;
export type ServerMember = ColonyMember;
export type ServerInvite = ColonyInvite;
export type ServerBan = ColonyBan;
export type ServerCustomRole = ColonyCustomRole;
export type ServerStats = ColonyStats;
export type ServerAuditEntry = ColonyAuditEntry;
export type ChannelNotification = ColonyChannelNotification;
export type ChannelNotificationLevel = ColonyChannelNotificationLevel;

// ── Compatibility Aliases ──
export type CommunityAuditEntry = ColonyAuditEntry;
export type CommunityInvite = ColonyInvite;
export type CommunityCustomRole = ColonyCustomRole;
export type CommunityCustomEmoji = ColonyCustomEmoji;
export type CommunityAttachment = ColonyAttachment;
