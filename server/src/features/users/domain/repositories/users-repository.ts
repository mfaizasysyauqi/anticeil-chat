import type { IdentityChangeStatus } from '../entities/identity.types';
import type {
  ActivityPrivacySettingsPayload,
  ContentSensitivityKind,
  KvFriendRecord,
  KvFriendRequestRecord,
  KvMessageRequestRecord,
  PermissionsSettingsPayload,
  PolicyEvalContext,
  PrivacySettingsPayload,
  SafeDirectMessagingMode,
} from '../entities/permissions.types';

export interface UsersRepository {
  ensureIdentityChangeTables(): Promise<boolean>;
  isUsernameReservedOrTaken(candidateUsername: string, excludeUserId?: string): Promise<UsernameReservation>;
  getIdentityChangeStatus(userId: string): Promise<IdentityChangeStatus>;
  checkUsernameAvailability(rawUsername: string, callerUserId?: string): Promise<UsernameAvailability>;
  updateMyUsername(userId: string, rawUsername: string): Promise<IdentityUpdateResult>;
  updateMyDisplayName(userId: string, rawDisplayName: string): Promise<IdentityUpdateResult>;
  normalizeUsernameInput(raw?: string | null): string;
  normalizeFullNameInput(raw?: string | null): string;
  splitFullName(fullName: string): { firstName: string; lastName: string };
  formatRemainingCooldown(targetIso?: string | null): string;
  normalizePermissionsSettings(rawPerms: unknown, rawPrivacy?: unknown): PermissionsSettingsPayload;
  normalizePrivacySettings(rawPrivacy: unknown, rawPerms?: PermissionsSettingsPayload): PrivacySettingsPayload;
  normalizeActivityPrivacySettings(rawActivityPrivacy: unknown): ActivityPrivacySettingsPayload;
  syncPrivacyAndPermissions(settings: unknown, incomingPatch?: unknown): Record<string, unknown>;
  loadUserFullSettings(ctx: PolicyEvalContext, userId: string): Promise<UserFullSettings>;
  loadUserPermissions(ctx: PolicyEvalContext, userId: string): Promise<PermissionsSettingsPayload>;
  getUserPrivacyAndActivitySettings(userId: string): Promise<UserPrivacyAndActivitySettings>;
  kvGetFriends(userId: string): Promise<KvFriendRecord[]>;
  kvAddFriendPair(userA: KvFriendRecord, userB: KvFriendRecord): Promise<void>;
  kvGetFriendRequests(): Promise<KvFriendRequestRecord[]>;
  kvSaveFriendRequests(items: KvFriendRequestRecord[]): Promise<void>;
  kvGetMessageRequests(): Promise<KvMessageRequestRecord[]>;
  kvSaveMessageRequests(items: KvMessageRequestRecord[]): Promise<void>;
  kvIsDmAccepted(channelId: string): Promise<boolean>;
  kvMarkDmAccepted(channelId: string): Promise<void>;
  extractDmPeerId(channelId: string, senderId?: string | null): string | null;
  evaluateRelationship(
    ctx: PolicyEvalContext,
    userA: string,
    userB: string,
    dmChannelId?: string,
  ): Promise<RelationshipEvaluation>;
  detectSpamMessage(content?: string, attachments?: unknown[], explicitSpam?: boolean): boolean;
  classifyMessageSensitivity(
    content?: string,
    attachments?: unknown[],
    explicitSensitivity?: unknown,
    options?: { scanSafeDm?: boolean },
  ): MessageSensitivity;
  evaluateFriendRequestPermission(
    ctx: PolicyEvalContext,
    senderId: string,
    receiverId: string,
  ): Promise<FriendRequestPermission>;
  evaluateDirectMessagePolicy(
    ctx: PolicyEvalContext,
    params: DirectMessagePolicyParams,
  ): Promise<DirectMessagePolicyResult>;
  enforceMessageRequestCreatePolicy(
    ctx: PolicyEvalContext,
    params: MessageRequestPolicyParams,
  ): Promise<MessageRequestPolicyResult>;
}

export interface UsernameReservation {
  taken: boolean;
  heldByOther: boolean;
  heldUntil: string | null;
}

export interface UsernameAvailability {
  status: 'available' | 'revert_available' | 'current' | 'taken' | 'held' | 'held_locked' | 'invalid';
  username: string;
  heldUntil?: string | null;
  message: string;
}

export type IdentityUpdateResult =
  | { ok: true; unchanged?: boolean; reverted?: boolean; status: IdentityChangeStatus }
  | { ok: false; status: number; error: string; message: string; cooldownEndsAt?: string | null };

export interface UserFullSettings {
  raw: Record<string, unknown>;
  permissions: PermissionsSettingsPayload;
  privacy: PrivacySettingsPayload;
  activityPrivacy: ActivityPrivacySettingsPayload;
}

export interface UserPrivacyAndActivitySettings {
  permissions: PermissionsSettingsPayload;
  privacy: PrivacySettingsPayload;
  activityPrivacy: ActivityPrivacySettingsPayload;
}

export interface RelationshipEvaluation {
  isBlocked: boolean;
  areFriends: boolean;
  mutualFriendsCount: number;
  sharedColonyIds: string[];
  hasAcceptedDmConversation: boolean;
}

export interface MessageSensitivity {
  sensitivity: ContentSensitivityKind | null;
  annotatedAttachments: unknown[];
  dmSafetyFlag: 'explicit' | 'suspicious' | null;
}

export interface FriendRequestPermission {
  allowed: boolean;
  status?: number;
  error?: string;
  message?: string;
  perms: PermissionsSettingsPayload;
}

export interface DirectMessagePolicyParams {
  channelId: string;
  senderId: string;
  peerId: string;
  content?: string;
  attachments?: unknown[];
  isGameInvite?: boolean;
  isAgeRestrictedCommand?: boolean;
  isExplicitSpam?: boolean;
}

export interface DirectMessagePolicyResult {
  action: 'deliver' | 'queue_request' | 'reject';
  status?: number;
  error?: string;
  message?: string;
  isSpam?: boolean;
  mutualServers?: number;
  shouldScanSafeDm?: boolean;
  safeDirectMessaging?: SafeDirectMessagingMode;
  isFriendSender?: boolean;
}

export interface MessageRequestPolicyParams {
  senderId: string;
  receiverId: string;
  initialMessage?: string;
  explicitSpam?: boolean;
  mutualServers?: number;
}

export interface MessageRequestPolicyResult {
  allowed: boolean;
  status?: number;
  error?: string;
  message?: string;
  isSpam: boolean;
  mutualServers: number;
}
