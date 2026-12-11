import type {
  ColonyAuditEntry,
  ColonyBan,
  ColonyCustomRole,
  ColonyInvite,
  ColonyMember,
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
} from '../entities/colony';

export interface CreateColonyInput {
  name: string;
  description?: string;
  color?: string;
  icon?: string;
  iconUrl?: string;
  isPublic?: boolean;
  visibility?: 'public' | 'private';
  category?: string;
}

export interface BoostColonyResult {
  success: boolean;
  boostsCount: number;
  boostTier: number;
  remainingBoostSlots?: number;
  expiresAt?: string;
  nextResetAt?: string | null;
}

export interface CreateInviteInput {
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

export interface CreateRoleInput {
  name: string;
  color: string;
  permissions?: string[];
  icon?: string | null;
  style?: string;
  hoist?: boolean;
  mentionable?: boolean;
  requirements?: unknown[];
}

export interface UpdateRoleInput {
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

export interface AuditLogFilters {
  userId?: string;
  action?: string;
  q?: string;
  limit?: number;
  offset?: number;
}

export interface ColoniesRepository {
  getColonies: (userId?: string) => Promise<Colony[]>;
  createColony: (payload: CreateColonyInput) => Promise<Colony>;
  updateColony: (id: string, payload: Partial<Colony>) => Promise<Colony>;
  deleteColony: (id: string) => Promise<{ success: boolean; id: string }>;
  leaveColony: (id: string) => Promise<{ success: boolean; id: string }>;
  boostColony: (id: string) => Promise<BoostColonyResult>;
  updateMemberRole: (
    colonyId: string,
    userId: string,
    role: ColonyRole,
  ) => Promise<{ success: boolean; userId: string; role: ColonyRole }>;
  kickMember: (colonyId: string, userId: string) => Promise<{ success: boolean; userId: string }>;
  getMembers: (projectId?: string, colonyId?: string) => Promise<ColonyMember[]>;
  getInvites: (colonyId: string) => Promise<ColonyInvite[]>;
  createInvite: (colonyId: string, payload: CreateInviteInput) => Promise<ColonyInvite>;
  revokeInvite: (colonyId: string, inviteId: string) => Promise<{ success: boolean; id: string }>;
  deleteInvite: (colonyId: string, inviteId: string) => Promise<{ success: boolean; id: string }>;
  regeneratePrimaryInvite: (
    colonyId: string,
  ) => Promise<{ success: boolean; inviteCode: string }>;
  getPauseInvites: (colonyId: string) => Promise<ColonyInvitePauseState>;
  setPauseInvites: (
    colonyId: string,
    payload: { isPaused: boolean; pauseDuration?: string; pauseDMs?: boolean },
  ) => Promise<ColonyInvitePauseState>;
  getRoles: (colonyId: string) => Promise<ColonyCustomRole[]>;
  createRole: (colonyId: string, payload: CreateRoleInput) => Promise<ColonyCustomRole>;
  updateRole: (
    colonyId: string,
    roleId: string,
    payload: UpdateRoleInput,
  ) => Promise<ColonyCustomRole>;
  deleteRole: (colonyId: string, roleId: string) => Promise<{ success: boolean; id: string }>;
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
  getColonyApplications: (colonyId: string) => Promise<ColonyApplication[]>;
  createColonyApplication: (
    colonyId: string,
    payload: { answers: Record<string, string>; userId?: string; userName?: string; userAvatar?: string },
  ) => Promise<{ success: boolean; application?: ColonyApplication }>;
  approveColonyApplication: (colonyId: string, appId: string) => Promise<{ success: boolean }>;
  rejectColonyApplication: (colonyId: string, appId: string) => Promise<{ success: boolean }>;
  getColonyTag: (colonyId: string) => Promise<Colony['serverTag']>;
  updateColonyTag: (colonyId: string, tag: Colony['serverTag']) => Promise<Colony['serverTag']>;
  getColonyAccess: (colonyId: string) => Promise<ColonyAccessSettings>;
  updateColonyAccess: (
    colonyId: string,
    accessSettings: ColonyAccessSettings,
  ) => Promise<ColonyAccessSettings>;
  getAuditLog: (colonyId: string, filters?: AuditLogFilters) => Promise<ColonyAuditEntry[]>;
  getHubStats: (colonyId: string) => Promise<ColonyStats>;
  getColonyInsights: (colonyId: string, days?: number) => Promise<ColonyInsights>;
  getColonySafety: (colonyId: string) => Promise<ColonySafetySettings>;
  updateColonySafety: (
    colonyId: string,
    payload: ColonySafetySettings,
  ) => Promise<ColonySafetySettings>;
  getColonyReports: (colonyId: string) => Promise<ColonyModReport[]>;
  joinColony: (colonyOrId: Colony | string) => Promise<Colony>;
  getDiscoverColonies: (params?: { q?: string; category?: string }) => Promise<Colony[]>;
}
