import type { ColonyRole } from './roles';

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
  type: 'image' | 'video' | 'audio' | 'voice-note' | 'file' | 'template' | 'sticker' | 'gif' | 'gift' | 'antapp' | 'poll' | 'system_event';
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
  antappData?: {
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
  pending?: boolean;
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
