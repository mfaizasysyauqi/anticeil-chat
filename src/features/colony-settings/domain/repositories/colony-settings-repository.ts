import type {
  ColonyAuditEntry,
  ColonyBan,
  ColonyCustomRole,
  ColonyInvite,
  ColonyModReport,
  ColonyRole,
  ColonyStats,
  ColonyTimeout,
} from '@/features/chat/domain/entities/chat-types';
import type {
  Colony,
  ColonyAccessSettings,
  ColonyApplication,
  ColonyInsights,
  ColonySafetySettings,
} from '@/features/colonies/domain/entities/colony';

export interface CreateColonyRoleInput {
  name: string;
  color: string;
  permissions?: string[];
  icon?: string | null;
  style?: string;
  hoist?: boolean;
  mentionable?: boolean;
  requirements?: unknown[];
}

export interface UpdateColonyRoleInput {
  name?: string;
  color?: string;
  permissions?: string[];
  position?: number;
  icon?: string | null;
  style?: string;
  hoist?: boolean;
  mentionable?: boolean;
  requirements?: unknown[];
}

export interface CreateColonyInviteInput {
  maxUses?: number;
  expiresAt?: string | null;
  channelId?: string | null;
}

export interface ColonyInvitePauseState {
  isPaused: boolean;
  pauseDuration: string;
  pauseDMs: boolean;
  pausedUntil?: string | null;
}

export interface BanColonyUserInput {
  userId: string;
  userName: string;
  userEmail?: string;
  reason: string;
  deleteMessageDays?: number;
}

export interface TimeoutColonyMemberInput {
  durationSeconds: number;
  reason?: string;
}

export interface ColonyAuditLogFilters {
  userId?: string;
  action?: string;
  q?: string;
  limit?: number;
  offset?: number;
}

export interface AutoModTestResult {
  allowed: boolean;
  rule?: string;
  matchedKeyword?: string;
  reason?: string;
}

export interface BoostColonyResult {
  success: boolean;
  boostsCount: number;
  boostTier: number;
  remainingBoostSlots?: number;
  expiresAt?: string;
  nextResetAt?: string | null;
}

export interface VerifyColonyDomainResult {
  success: boolean;
  domainVerified: boolean;
  token?: string;
}

export interface ColonySettingsRepository {
  getRoles: (colonyId: string) => Promise<ColonyCustomRole[]>;
  createRole: (colonyId: string, payload: CreateColonyRoleInput) => Promise<ColonyCustomRole>;
  updateRole: (
    colonyId: string,
    roleId: string,
    payload: UpdateColonyRoleInput,
  ) => Promise<ColonyCustomRole>;
  deleteRole: (colonyId: string, roleId: string) => Promise<{ success: boolean; id: string }>;
  getInvites: (colonyId: string) => Promise<ColonyInvite[]>;
  createInvite: (colonyId: string, payload: CreateColonyInviteInput) => Promise<ColonyInvite>;
  revokeInvite: (colonyId: string, inviteId: string) => Promise<{ success: boolean; id: string }>;
  regeneratePrimaryInvite: (
    colonyId: string,
  ) => Promise<{ success: boolean; inviteCode: string }>;
  getPauseInvites: (colonyId: string) => Promise<ColonyInvitePauseState>;
  setPauseInvites: (
    colonyId: string,
    payload: { isPaused: boolean; pauseDuration?: string; pauseDMs?: boolean },
  ) => Promise<ColonyInvitePauseState>;
  getBans: (colonyId: string) => Promise<ColonyBan[]>;
  banUser: (colonyId: string, payload: BanColonyUserInput) => Promise<ColonyBan>;
  unbanUser: (colonyId: string, userId: string) => Promise<{ success: boolean; userId: string }>;
  getTimeouts: (colonyId: string) => Promise<ColonyTimeout[]>;
  timeoutMember: (
    colonyId: string,
    userId: string,
    payload: TimeoutColonyMemberInput,
  ) => Promise<{ success: boolean; timeout: ColonyTimeout | null }>;
  removeMemberTimeout: (colonyId: string, userId: string) => Promise<{ success: boolean }>;
  updateMemberRole: (
    colonyId: string,
    userId: string,
    role: ColonyRole,
  ) => Promise<{ success: boolean; userId: string; role: ColonyRole }>;
  kickMember: (colonyId: string, userId: string) => Promise<{ success: boolean; userId: string }>;
  getAuditLog: (
    colonyId: string,
    filters?: ColonyAuditLogFilters,
  ) => Promise<ColonyAuditEntry[]>;
  getHubStats: (colonyId: string) => Promise<ColonyStats>;
  getColonyInsights: (colonyId: string, days?: number) => Promise<ColonyInsights>;
  getColonyAccess: (colonyId: string) => Promise<ColonyAccessSettings>;
  updateColonyAccess: (
    colonyId: string,
    accessSettings: ColonyAccessSettings,
  ) => Promise<ColonyAccessSettings>;
  getColonyApplications: (colonyId: string) => Promise<ColonyApplication[]>;
  approveColonyApplication: (colonyId: string, appId: string) => Promise<{ success: boolean }>;
  rejectColonyApplication: (colonyId: string, appId: string) => Promise<{ success: boolean }>;
  getColonyTag: (colonyId: string) => Promise<Colony['serverTag']>;
  updateColonyTag: (colonyId: string, tag: Colony['serverTag']) => Promise<Colony['serverTag']>;
  getColonySafety: (colonyId: string) => Promise<ColonySafetySettings>;
  updateColonySafety: (
    colonyId: string,
    payload: ColonySafetySettings,
  ) => Promise<ColonySafetySettings>;
  getColonyReports: (colonyId: string) => Promise<ColonyModReport[]>;
  resolveColonyReport: (
    colonyId: string,
    reportId: string,
    payload: { status: 'resolved' | 'dismissed'; deleteMessage?: boolean },
  ) => Promise<{ success: boolean; report: ColonyModReport }>;
  getColonySafetyIncidents: (colonyId: string) => Promise<ColonyAuditEntry[]>;
  testAutoMod: (
    colonyId: string,
    payload: { content: string; draftSafety?: ColonySafetySettings },
  ) => Promise<AutoModTestResult>;
  sendTestSystemMessage: (
    colonyId: string,
    payload: { kind: 'welcome' | 'boost' | 'tips'; systemChannelId?: string; force?: boolean },
  ) => Promise<{ success: boolean; message?: unknown }>;
  boostHub: (colonyId: string) => Promise<BoostColonyResult>;
  verifyColonyDomain: (colonyId: string, domain: string) => Promise<VerifyColonyDomainResult>;
}
