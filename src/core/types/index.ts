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

export type {
  DiscordPollAnswer,
  DiscordPollData,
  ColonyAttachment,
  ColonyMessageReply,
  ColonyMessage,
  ColonyChannelNotificationLevel,
  ColonyChannelNotification,
  ColonyThread,
} from './messages';
export type {
  ColonyMember,
  ColonyAuditEntry,
  ColonyInvite,
  ColonyInvitePreview,
  ColonyBan,
  ColonyTimeout,
  ColonyModReport,
  ColonyCustomRole,
  ColonyStats,
} from './members';
import type {
  ColonyAttachment,
  ColonyChannelNotification,
  ColonyChannelNotificationLevel,
  ColonyMessage,
  ColonyThread,
} from './messages';
import type {
  ColonyAuditEntry,
  ColonyBan,
  ColonyCustomRole,
  ColonyInvite,
  ColonyMember,
  ColonyStats,
} from './members';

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
