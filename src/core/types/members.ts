import type { Colony } from '@/shared/contracts/colonies/colony';
import type { ColonyRole } from './roles';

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
  nameplate?: string;
  avatarDecoration?: string;
  profileEffect?: string;
  profileFrame?: string;
  displayNameStyle?: string;
  customCosmeticUrls?: Record<string, string> | null;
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


