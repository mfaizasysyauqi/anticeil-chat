import type { ColonySafetySettingsState } from '../usecases/normalize-safety-settings';

export type CommunityModerationContext = {
  ds: unknown;
  dbReady: boolean;
  app?: unknown;
  memoryHubs?: unknown[];
  memoryChannels?: unknown[];
  memoryMessages?: Record<string, unknown[]>;
  memoryHubMembers?: Record<string, Record<string, string>>;
  memoryRoles?: Record<string, unknown[]>;
  memoryBans?: Record<string, unknown[]>;
  memoryAuditLog?: Record<string, unknown[]>;
  persistCoreStoreKv?: (kind: string, val: unknown) => Promise<void>;
};

export type CommunityMemberTimeout = {
  userId: string;
  hubId: string;
  until: string;
  reason?: string;
  moderatorId?: string;
  moderatorName?: string;
  updatedAt: string;
};

export type CommunitySafetyUpdate = {
  changes: Array<{ field: string; label: string; oldValue: unknown; newValue: unknown }>;
  summaryFields: string[];
};

export interface CommunityModerationRepository {
  normalizeSafetySettings(raw: unknown): ColonySafetySettingsState;
  buildSafetyUpdateChanges(prevRaw: unknown, nextRaw: unknown): CommunitySafetyUpdate;
  loadColonySafetyContext(
    ctx: CommunityModerationContext,
    target: { hubId?: string | null; channelId?: string | null }
  ): Promise<{
    hubId: string | null;
    hubRow: unknown;
    safety: ColonySafetySettingsState;
  }>;
  isUserBannedFromHub(
    ctx: CommunityModerationContext,
    hubId: string,
    userId: string
  ): Promise<{ banned: boolean; reason?: string }>;
  getActiveMemberTimeout(
    ctx: CommunityModerationContext,
    hubId: string,
    userId: string
  ): Promise<CommunityMemberTimeout | null>;
  listActiveHubTimeouts(
    ctx: CommunityModerationContext,
    hubId: string
  ): Promise<CommunityMemberTimeout[]>;
  setMemberTimeoutInHub(
    ctx: CommunityModerationContext,
    params: {
      hubId: string;
      userId: string;
      durationSeconds: number | null;
      reason?: string;
      moderatorId: string;
      moderatorName: string;
      targetName: string;
    }
  ): Promise<CommunityMemberTimeout | null>;
  assertColonyModerationPermission(
    req: unknown,
    ctx: CommunityModerationContext,
    hubId: string,
    requiredPerm:
      | 'ban_members'
      | 'kick_members'
      | 'timeout_members'
      | 'manage_colony'
      | 'view_audit_log'
      | 'manage_messages',
    opts?: { targetUserId?: string | null; require2faCheck?: boolean }
  ): Promise<
    | { ok: true; callerId: string; callerRole: string }
    | { ok: false; status: number; error: string; message: string }
  >;
  evaluateColonySafetyContent(
    ctx: CommunityModerationContext,
    params: {
      hubId: string;
      channelId?: string | null;
      senderId?: string | null;
      senderName?: string | null;
      senderRole?: string | null;
      content?: string | null;
      attachments?: unknown[] | null;
      draftSafety?: unknown;
      dryRun?: boolean;
    }
  ): Promise<unknown>;
  emitColonySafetyIncident(
    ctx: CommunityModerationContext,
    params: {
      hubId: string;
      type: 'AUTOMOD_BLOCK' | 'RAID_ALERT' | 'INVITES_PAUSED';
      targetName: string;
      channelId?: string | null;
      matchedKeyword?: string;
      rule?: string;
      reason?: string;
    }
  ): Promise<void>;
  issueJoinCaptchaChallenge(
    hubId: string,
    userId: string
  ): { provider: 'turnstile' | 'anticeil_challenge'; challengeToken: string; prompt: string };
  verifyJoinCaptchaProof(hubId: string, userId: string, body: unknown): Promise<boolean>;
  evaluateJoinRaidAndChallenge(
    ctx: CommunityModerationContext,
    params: {
      hubId: string;
      hubName: string;
      ownerId?: string | null;
      userId: string;
      req: unknown;
    }
  ): Promise<unknown>;
  deleteUserMessagesInHub(
    ctx: CommunityModerationContext,
    params: { hubId: string; userId: string; deleteMessageDays: number }
  ): Promise<number>;
  verifyChannelAccess(
    ctx: CommunityModerationContext,
    callerId: string,
    channelId: string,
    opts?: { allowPublicAnticeil?: boolean }
  ): Promise<{
    ok: boolean;
    status?: number;
    error?: string;
    message?: string;
    hubId?: string | null;
    isDirectMessage?: boolean;
    channel?: unknown;
  }>;
}
