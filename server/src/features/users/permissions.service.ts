import { dbQuery, kvGet, kvSet } from '../../infrastructure/db';
import { clampUserSettingsWithFamilySafeguards } from '../family/family.service';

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

function normalizeFilterLevel(v: any, fallback: SensitiveFilterLevel): SensitiveFilterLevel {
  return v === 'show' || v === 'blur' || v === 'block' ? v : fallback;
}

export function normalizePermissionsSettings(rawPerms: any, rawPrivacy?: any): PermissionsSettingsPayload {
  const p = rawPerms && typeof rawPerms === 'object' ? rawPerms : {};
  const priv = rawPrivacy && typeof rawPrivacy === 'object' ? rawPrivacy : {};
  const rawOverrides = p.colonyDmOverrides && typeof p.colonyDmOverrides === 'object' ? p.colonyDmOverrides : {};
  const cleanOverrides: Record<string, boolean> = {};
  for (const [hubId, val] of Object.entries(rawOverrides)) {
    if (typeof val === 'boolean' && hubId) {
      cleanOverrides[hubId] = val;
    }
  }

  const matureIn = p.contentFilterSettings?.mature || {};
  const graphicIn = p.contentFilterSettings?.graphic || {};
  const frIn = p.allowFriendRequestsFrom || priv.allowFriendRequestsFrom || {};

  return {
    contentFilterTab: p.contentFilterTab === 'graphic' ? 'graphic' : 'mature',
    contentFilterSettings: {
      mature: {
        friends: normalizeFilterLevel(matureIn.friends, 'show'),
        others: normalizeFilterLevel(matureIn.others, 'block'),
        server: normalizeFilterLevel(matureIn.server, 'show'),
      },
      graphic: {
        friends: normalizeFilterLevel(graphicIn.friends, 'show'),
        others: normalizeFilterLevel(graphicIn.others, 'block'),
        server: normalizeFilterLevel(graphicIn.server, 'show'),
      },
    },
    allowAgeRestrictedCommands: Boolean(p.allowAgeRestrictedCommands),
    allowAgeRestrictedIos: Boolean(p.allowAgeRestrictedIos),
    spamFilterOption:
      p.spamFilterOption === 'all' || p.spamFilterOption === 'none' || p.spamFilterOption === 'non-friends'
        ? p.spamFilterOption
        : 'non-friends',
    enableMessageRequests: p.enableMessageRequests !== undefined ? Boolean(p.enableMessageRequests) : true,
    showPersonalizedFriendRequests:
      p.showPersonalizedFriendRequests !== undefined ? Boolean(p.showPersonalizedFriendRequests) : true,
    allowGameDmsAndInvites: p.allowGameDmsAndInvites !== undefined ? Boolean(p.allowGameDmsAndInvites) : true,
    gameDmsVisibility:
      p.gameDmsVisibility === 'game-players' || p.gameDmsVisibility === 'none' ? p.gameDmsVisibility : 'all',
    allowDmsFromServerMembers:
      p.allowDmsFromServerMembers !== undefined
        ? Boolean(p.allowDmsFromServerMembers)
        : priv.allowDmsFromServerMembers !== undefined
          ? Boolean(priv.allowDmsFromServerMembers)
          : true,
    colonyDmOverrides: cleanOverrides,
    allowFriendRequestsFrom: {
      everyone: frIn.everyone !== undefined ? Boolean(frIn.everyone) : true,
      friendsOfFriends: frIn.friendsOfFriends !== undefined ? Boolean(frIn.friendsOfFriends) : true,
      serverMembers: frIn.serverMembers !== undefined ? Boolean(frIn.serverMembers) : true,
    },
  };
}

function normalizeBooleanRecord(raw: any): Record<string, boolean> {
  const src = raw && typeof raw === 'object' ? raw : {};
  const clean: Record<string, boolean> = {};
  for (const [k, v] of Object.entries(src)) {
    if (k && typeof v === 'boolean') {
      clean[k] = v;
    }
  }
  return clean;
}

export function normalizePrivacySettings(
  rawPrivacy: any,
  rawPerms?: PermissionsSettingsPayload,
): PrivacySettingsPayload {
  const priv = rawPrivacy && typeof rawPrivacy === 'object' ? rawPrivacy : {};
  const fr = rawPerms?.allowFriendRequestsFrom || priv.allowFriendRequestsFrom || {};
  return {
    safeDirectMessaging:
      priv.safeDirectMessaging === 'friends' || priv.safeDirectMessaging === 'none'
        ? priv.safeDirectMessaging
        : 'safe',
    allowDmsFromServerMembers:
      rawPerms?.allowDmsFromServerMembers !== undefined
        ? rawPerms.allowDmsFromServerMembers
        : priv.allowDmsFromServerMembers !== undefined
          ? Boolean(priv.allowDmsFromServerMembers)
          : true,
    allowFriendRequestsFrom: {
      everyone: fr.everyone !== undefined ? Boolean(fr.everyone) : true,
      friendsOfFriends: fr.friendsOfFriends !== undefined ? Boolean(fr.friendsOfFriends) : true,
      serverMembers: fr.serverMembers !== undefined ? Boolean(fr.serverMembers) : true,
    },
    useDataForImprovement:
      priv.useDataForImprovement !== undefined ? Boolean(priv.useDataForImprovement) : true,
    useDataForPersonalization:
      priv.useDataForPersonalization !== undefined ? Boolean(priv.useDataForPersonalization) : true,
    voiceE2eeEnabled:
      priv.voiceE2eeEnabled !== undefined ? Boolean(priv.voiceE2eeEnabled) : true,
    profileVisibility:
      priv.profileVisibility === 'friends' || priv.profileVisibility === 'colonies'
        ? priv.profileVisibility
        : 'everyone',
    showConnectedAccounts:
      priv.showConnectedAccounts !== undefined ? Boolean(priv.showConnectedAccounts) : true,
    showProfileActivity:
      priv.showProfileActivity !== undefined ? Boolean(priv.showProfileActivity) : true,
    hideEmailAndPhone: Boolean(priv.hideEmailAndPhone),
    hideAgeRestrictedOnIos: Boolean(priv.hideAgeRestrictedOnIos),
    explicitMediaFilter:
      priv.explicitMediaFilter === 'block' || priv.explicitMediaFilter === 'show'
        ? priv.explicitMediaFilter
        : 'blur',
    dmSpamFilter:
      priv.dmSpamFilter === 'all' || priv.dmSpamFilter === 'none'
        ? priv.dmSpamFilter
        : 'friends',
    allowAgeRestrictedServers: Boolean(priv.allowAgeRestrictedServers),
    useVoiceForImprovement:
      priv.useVoiceForImprovement !== undefined ? Boolean(priv.useVoiceForImprovement) : true,
  };
}

export function normalizeActivityPrivacySettings(rawActivityPrivacy: any): ActivityPrivacySettingsPayload {
  const ap = rawActivityPrivacy && typeof rawActivityPrivacy === 'object' ? rawActivityPrivacy : {};
  return {
    shareMyActivity: ap.shareMyActivity !== undefined ? Boolean(ap.shareMyActivity) : true,
    shareWhenOnline: ap.shareWhenOnline !== undefined ? Boolean(ap.shareWhenOnline) : true,
    shareWhenStreaming: ap.shareWhenStreaming !== undefined ? Boolean(ap.shareWhenStreaming) : true,
    shareServerScope:
      ap.shareServerScope === 'small' || ap.shareServerScope === 'none' ? ap.shareServerScope : 'all',
    allowFriendsJoinGame:
      ap.allowFriendsJoinGame !== undefined ? Boolean(ap.allowFriendsJoinGame) : true,
    allowVoiceParticipantsJoinGame:
      ap.allowVoiceParticipantsJoinGame !== undefined ? Boolean(ap.allowVoiceParticipantsJoinGame) : true,
    colonyPrivacyMap: normalizeBooleanRecord(ap.colonyPrivacyMap),
    activityJoinOverrides: normalizeBooleanRecord(ap.activityJoinOverrides),
  };
}

/** Keeps mirrored Privacy & Permissions fields in lockstep without drift. */
export function syncPrivacyAndPermissions(settings: any, incomingPatch?: any): any {
  const out = settings && typeof settings === 'object' ? { ...settings } : {};
  const privInPatch = incomingPatch?.privacy;
  const permInPatch = incomingPatch?.permissions;

  const normalizedPerms = normalizePermissionsSettings(out.permissions, out.privacy);
  const rawPriv = out.privacy && typeof out.privacy === 'object' ? { ...out.privacy } : {};

  if (privInPatch && !permInPatch) {
    if (typeof privInPatch.allowDmsFromServerMembers === 'boolean') {
      normalizedPerms.allowDmsFromServerMembers = privInPatch.allowDmsFromServerMembers;
    }
    if (privInPatch.allowFriendRequestsFrom) {
      normalizedPerms.allowFriendRequestsFrom = {
        ...normalizedPerms.allowFriendRequestsFrom,
        ...privInPatch.allowFriendRequestsFrom,
      };
    }
    if (privInPatch.dmSpamFilter) {
      normalizedPerms.spamFilterOption =
        privInPatch.dmSpamFilter === 'all'
          ? 'all'
          : privInPatch.dmSpamFilter === 'none'
            ? 'none'
            : 'non-friends';
    }
  } else if (permInPatch?.spamFilterOption && !privInPatch?.dmSpamFilter) {
    rawPriv.dmSpamFilter =
      permInPatch.spamFilterOption === 'all'
        ? 'all'
        : permInPatch.spamFilterOption === 'none'
          ? 'none'
          : 'friends';
  }

  const normalizedPriv = normalizePrivacySettings(rawPriv, normalizedPerms);
  const normalizedActivityPriv = normalizeActivityPrivacySettings(out.activityPrivacy);

  out.permissions = normalizedPerms;
  out.privacy = normalizedPriv;
  out.activityPrivacy = normalizedActivityPriv;
  return out;
}

export async function loadUserFullSettings(
  ctx: PolicyEvalContext,
  userId: string,
): Promise<{
  raw: any;
  permissions: PermissionsSettingsPayload;
  privacy: PrivacySettingsPayload;
  activityPrivacy: ActivityPrivacySettingsPayload;
}> {
  if (!userId || userId === 'default-user') {
    return {
      raw: {},
      permissions: { ...DEFAULT_PERMISSIONS_SETTINGS },
      privacy: { ...DEFAULT_PRIVACY_SETTINGS },
      activityPrivacy: { ...DEFAULT_ACTIVITY_PRIVACY_SETTINGS },
    };
  }

  let saved: any = null;
  if (ctx.ds && ctx.dbReady) {
    try {
      const ids = ctx.resolveEquivalentUserIds ? await ctx.resolveEquivalentUserIds(ctx.ds, userId) : [userId];
      const rows = await ctx.ds.query(
        'SELECT settings FROM anticeil_user_settings WHERE user_id = ANY($1) ORDER BY updated_at DESC LIMIT 1',
        [ids],
      );
      if (rows?.[0]?.settings) {
        saved = typeof rows[0].settings === 'string' ? JSON.parse(rows[0].settings) : rows[0].settings;
      }
    } catch {}
  }

  if (!saved) {
    saved = await kvGet(`user_settings_kv_${userId}`, null);
  }

  const synced = syncPrivacyAndPermissions(saved || {});
  const clamped = await clampUserSettingsWithFamilySafeguards(userId, synced);
  const finalSynced = syncPrivacyAndPermissions(clamped || {});
  return {
    raw: finalSynced,
    permissions: finalSynced.permissions,
    privacy: finalSynced.privacy,
    activityPrivacy: finalSynced.activityPrivacy,
  };
}

export async function loadUserPermissions(
  ctx: PolicyEvalContext,
  userId: string,
): Promise<PermissionsSettingsPayload> {
  const full = await loadUserFullSettings(ctx, userId);
  return full.permissions;
}

export async function getUserPrivacyAndActivitySettings(userId: string): Promise<{
  permissions: PermissionsSettingsPayload;
  privacy: PrivacySettingsPayload;
  activityPrivacy: ActivityPrivacySettingsPayload;
}> {
  const full = await loadUserFullSettings({ ds: { query: dbQuery }, dbReady: true }, userId);
  return {
    permissions: full.permissions,
    privacy: full.privacy,
    activityPrivacy: full.activityPrivacy,
  };
}

// ── KV FALLBACK STORES (used automatically when local Postgres is offline) ──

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

const KV_FRIEND_REQS_KEY = 'community_friend_requests_v1';
const KV_MSG_REQS_KEY = 'community_message_requests_v1';
const KV_DM_ACCEPTED_KEY = 'community_dm_accepted_channels_v1';

export async function kvGetFriends(userId: string): Promise<KvFriendRecord[]> {
  return (await kvGet<KvFriendRecord[]>(`community_friends_${userId}`, [])) || [];
}

export async function kvAddFriendPair(userA: KvFriendRecord, userB: KvFriendRecord): Promise<void> {
  const listA = await kvGetFriends(userA.id);
  const nextA = [...listA.filter((f) => f.id !== userB.id), { ...userB, status: 'accepted' }];
  await kvSet(`community_friends_${userA.id}`, nextA);

  const listB = await kvGetFriends(userB.id);
  const nextB = [...listB.filter((f) => f.id !== userA.id), { ...userA, status: 'accepted' }];
  await kvSet(`community_friends_${userB.id}`, nextB);
}

export async function kvGetFriendRequests(): Promise<KvFriendRequestRecord[]> {
  return (await kvGet<KvFriendRequestRecord[]>(KV_FRIEND_REQS_KEY, [])) || [];
}

export async function kvSaveFriendRequests(items: KvFriendRequestRecord[]): Promise<void> {
  await kvSet(KV_FRIEND_REQS_KEY, items);
}

export async function kvGetMessageRequests(): Promise<KvMessageRequestRecord[]> {
  return (await kvGet<KvMessageRequestRecord[]>(KV_MSG_REQS_KEY, [])) || [];
}

export async function kvSaveMessageRequests(items: KvMessageRequestRecord[]): Promise<void> {
  await kvSet(KV_MSG_REQS_KEY, items);
}

export async function kvIsDmAccepted(channelId: string): Promise<boolean> {
  const map = (await kvGet<Record<string, boolean>>(KV_DM_ACCEPTED_KEY, {})) || {};
  return Boolean(map[channelId]);
}

export async function kvMarkDmAccepted(channelId: string): Promise<void> {
  const map = (await kvGet<Record<string, boolean>>(KV_DM_ACCEPTED_KEY, {})) || {};
  map[channelId] = true;
  await kvSet(KV_DM_ACCEPTED_KEY, map);
}

// ── RELATIONSHIP & DM HELPERS ──

export function extractDmPeerId(channelId: string, senderId?: string | null): string | null {
  if (!channelId || typeof channelId !== 'string') return null;
  if (!channelId.startsWith('dm-') && !channelId.startsWith('dm_')) return null;

  const sep = channelId.startsWith('dm_') ? '_' : '-';
  const rest = channelId.slice(3);
  if (!rest || rest === senderId) return null;

  if (senderId) {
    if (rest.startsWith(`${senderId}${sep}`)) return rest.slice(senderId.length + 1);
    if (rest.endsWith(`${sep}${senderId}`)) return rest.slice(0, rest.length - senderId.length - 1);
  }
  return rest;
}

export async function evaluateRelationship(
  ctx: PolicyEvalContext,
  userA: string,
  userB: string,
  dmChannelId?: string,
): Promise<{
  isBlocked: boolean;
  areFriends: boolean;
  mutualFriendsCount: number;
  sharedColonyIds: string[];
  hasAcceptedDmConversation: boolean;
}> {
  let idsA = [userA];
  let idsB = [userB];

  if (ctx.ds && ctx.dbReady && ctx.resolveEquivalentUserIds) {
    try {
      idsA = await ctx.resolveEquivalentUserIds(ctx.ds, userA);
      idsB = await ctx.resolveEquivalentUserIds(ctx.ds, userB);
    } catch {}
  }

  let isBlocked = false;
  let areFriends = false;
  let mutualFriendsCount = 0;
  const sharedHubSet = new Set<string>();
  let hasAcceptedDmConversation = false;

  if (ctx.ds && ctx.dbReady) {
    try {
      const blocked = await ctx.ds.query(
        'SELECT 1 FROM anticeil_blocked_users WHERE (user_id = ANY($1) AND blocked_user_id = ANY($2)) OR (user_id = ANY($2) AND blocked_user_id = ANY($1)) LIMIT 1',
        [idsA, idsB],
      );
      isBlocked = Boolean(blocked && blocked.length > 0);

      const friendRows = await ctx.ds.query(
        `SELECT 1 FROM anticeil_friends
         WHERE (user_id = ANY($1) AND friend_id = ANY($2))
            OR (user_id = ANY($2) AND friend_id = ANY($1))
         LIMIT 1`,
        [idsA, idsB],
      );
      areFriends = Boolean(friendRows && friendRows.length > 0);

      if (!areFriends) {
        const mutualRows = await ctx.ds.query(
          `SELECT COUNT(DISTINCT a.fid)::int AS cnt FROM (
             SELECT CASE WHEN user_id = ANY($1) THEN friend_id ELSE user_id END AS fid
             FROM anticeil_friends WHERE user_id = ANY($1) OR friend_id = ANY($1)
           ) a
           INNER JOIN (
             SELECT CASE WHEN user_id = ANY($2) THEN friend_id ELSE user_id END AS fid
             FROM anticeil_friends WHERE user_id = ANY($2) OR friend_id = ANY($2)
           ) b ON a.fid = b.fid`,
          [idsA, idsB],
        );
        mutualFriendsCount = Number(mutualRows?.[0]?.cnt || 0);
      }

      const sharedHubRows = await ctx.ds.query(
        `SELECT DISTINCT a.hub_id
         FROM anticeil_community_members a
         INNER JOIN anticeil_community_members b ON a.hub_id = b.hub_id
         WHERE a.user_id = ANY($1) AND b.user_id = ANY($2) AND a.hub_id != 'anticeil'`,
        [idsA, idsB],
      );
      for (const r of sharedHubRows || []) {
        if (r.hub_id) sharedHubSet.add(r.hub_id);
      }

      if (dmChannelId) {
        const altUnderscore = dmChannelId.replace(/^dm-/, 'dm_').replace(/-/g, '_');
        const altDash = dmChannelId.replace(/^dm_/, 'dm-').replace(/_/g, '-');
        const candidates = Array.from(new Set([dmChannelId, altUnderscore, altDash]));

        const repliedRows = await ctx.ds.query(
          'SELECT 1 FROM anticeil_community_messages WHERE channel_id = ANY($1) AND sender_id = ANY($2) LIMIT 1',
          [candidates, idsB],
        );
        if (repliedRows && repliedRows.length > 0) {
          hasAcceptedDmConversation = true;
        } else {
          const acceptedChRows = await ctx.ds.query(
            'SELECT 1 FROM anticeil_community_channels WHERE id = ANY($1) AND is_direct_message = TRUE LIMIT 1',
            [candidates],
          );
          if (acceptedChRows && acceptedChRows.length > 0) {
            hasAcceptedDmConversation = true;
          }
        }
      }
    } catch {}
  } else {
    // KV & in-memory fallback parity
    const kvBlockedA = (await kvGet<string[]>(`community_blocked_${userA}`, [])) || [];
    const kvBlockedB = (await kvGet<string[]>(`community_blocked_${userB}`, [])) || [];
    isBlocked = kvBlockedA.includes(userB) || kvBlockedB.includes(userA);

    const friendsA = await kvGetFriends(userA);
    const friendsB = await kvGetFriends(userB);
    areFriends = friendsA.some((f) => idsB.includes(f.id)) || friendsB.some((f) => idsA.includes(f.id));
    if (!areFriends) {
      const setA = new Set(friendsA.map((f) => f.id));
      mutualFriendsCount = friendsB.filter((f) => setA.has(f.id)).length;
    }

    if (dmChannelId) {
      const msgs = ctx.memoryMessages?.[dmChannelId] || [];
      if (msgs.some((m) => m.senderId && idsB.includes(m.senderId)) || (await kvIsDmAccepted(dmChannelId))) {
        hasAcceptedDmConversation = true;
      }
    }
  }

  // Merge in-memory colony memberships (supports both Record<userId, role> map and arrays)
  if (ctx.memoryHubMembers) {
    for (const [hubId, entry] of Object.entries(ctx.memoryHubMembers)) {
      if (!hubId || hubId === 'anticeil' || !entry) continue;
      if (Array.isArray(entry)) {
        const hasA = entry.some((m) => idsA.includes(String(m?.userId || m?.id || '')));
        const hasB = entry.some((m) => idsB.includes(String(m?.userId || m?.id || '')));
        if (hasA && hasB) sharedHubSet.add(hubId);
      } else if (typeof entry === 'object') {
        const hasA = idsA.some((id) => Boolean((entry as Record<string, any>)[id]));
        const hasB = idsB.some((id) => Boolean((entry as Record<string, any>)[id]));
        if (hasA && hasB) sharedHubSet.add(hubId);
      }
    }
  }

  if (dmChannelId && !hasAcceptedDmConversation && (await kvIsDmAccepted(dmChannelId))) {
    hasAcceptedDmConversation = true;
  }

  return {
    isBlocked,
    areFriends,
    mutualFriendsCount,
    sharedColonyIds: Array.from(sharedHubSet),
    hasAcceptedDmConversation,
  };
}

// ── CONTENT & SPAM CLASSIFICATION ──

const SPAM_PATTERNS: RegExp[] = [
  /free\s*(nitro|nectar|crypto|gift|robux)/i,
  /claim\s*(your\s*)?(prize|gift|airdrop|reward)/i,
  /airdrop.*(claim|connect|wallet)/i,
  /steamcommun[il1]ty|disc0rd|antice[il1]gift/i,
  /(bit\.ly|tinyurl\.com|t\.me\/joinchat)/i,
  /@everyone/i,
  /(.)\1{14,}/,
];

const DANGEROUS_EXT_RE = /\.(exe|bat|cmd|scr|vbs|pif|msi)$/i;

export function detectSpamMessage(content?: string, attachments?: any[], explicitSpam?: boolean): boolean {
  if (explicitSpam) return true;
  const text = String(content || '').trim();
  if (text && SPAM_PATTERNS.some((re) => re.test(text))) {
    return true;
  }
  if (Array.isArray(attachments)) {
    for (const att of attachments) {
      const name = String(att?.name || att?.url || '');
      if (name && DANGEROUS_EXT_RE.test(name)) return true;
    }
  }
  return false;
}

export function classifyMessageSensitivity(
  content?: string,
  attachments?: any[],
  explicitSensitivity?: any,
  options?: { scanSafeDm?: boolean },
): { sensitivity: ContentSensitivityKind | null; annotatedAttachments: any[]; dmSafetyFlag: 'explicit' | 'suspicious' | null } {
  const list = Array.isArray(attachments) ? attachments : [];
  let msgLevel: ContentSensitivityKind | null =
    explicitSensitivity === 'graphic' || explicitSensitivity === 'mature' ? explicitSensitivity : null;
  let dmSafetyFlag: 'explicit' | 'suspicious' | null = null;

  const annotatedAttachments = list.map((att) => {
    if (!att || typeof att !== 'object') return att;
    const rawLevel = att.sensitivity;
    const labelStr = `${att.name || ''} ${att.url || ''}`.toLowerCase();

    let level: ContentSensitivityKind | null =
      rawLevel === 'graphic' || rawLevel === 'mature' ? rawLevel : null;

    if (!level) {
      if (att.isGraphic || /\b(gore|graphic|violence|blood)_/i.test(labelStr) || /_(gore|graphic)\b/i.test(labelStr)) {
        level = 'graphic';
      } else if (
        att.isMature ||
        att.isNsfw ||
        att.isSensitive ||
        /\b(nsfw|mature|explicit|18\+|nude|porn)_/i.test(labelStr) ||
        /_(nsfw|mature|explicit)\b/i.test(labelStr)
      ) {
        level = 'mature';
      }
    }

    if (level === 'graphic') msgLevel = 'graphic';
    else if (level === 'mature' && !msgLevel) msgLevel = 'mature';

    return level ? { ...att, sensitivity: level } : att;
  });

  if (typeof content === 'string') {
    if (/\[(graphic|gore)\]/i.test(content)) msgLevel = 'graphic';
    else if (!msgLevel && /\[(nsfw|mature|18\+)\]/i.test(content)) msgLevel = 'mature';

    if (options?.scanSafeDm) {
      const lower = content.toLowerCase();
      if (SPAM_PATTERNS.some((re) => re.test(content))) {
        dmSafetyFlag = 'suspicious';
      } else if (/\b(nsfw|porn|xxx|hentai|nude|onlyfans\.com|18\+)\b/i.test(lower)) {
        dmSafetyFlag = 'explicit';
        if (!msgLevel) msgLevel = 'mature';
      }
    }
  }

  return { sensitivity: msgLevel, annotatedAttachments, dmSafetyFlag };
}

// ── POLICY ENFORCEMENT GATES ──

export async function evaluateFriendRequestPermission(
  ctx: PolicyEvalContext,
  senderId: string,
  receiverId: string,
): Promise<{ allowed: boolean; status?: number; error?: string; message?: string; perms: PermissionsSettingsPayload }> {
  const perms = await loadUserPermissions(ctx, receiverId);
  const rel = await evaluateRelationship(ctx, senderId, receiverId);

  if (rel.isBlocked) {
    return {
      allowed: false,
      status: 403,
      error: 'USER_BLOCKED',
      message: 'Tidak dapat mengirim permintaan pertemanan karena salah satu pengguna memblokir.',
      perms,
    };
  }

  const fr = perms.allowFriendRequestsFrom;
  if (fr.everyone) {
    return { allowed: true, perms };
  }

  if (fr.friendsOfFriends && rel.mutualFriendsCount > 0) {
    return { allowed: true, perms };
  }

  // "Colony members can only send you friend requests from colonies where you also allow Direct Messages."
  if (fr.serverMembers && rel.sharedColonyIds.length > 0) {
    const allowsFromSharedColony = rel.sharedColonyIds.some((hubId) => {
      const override = perms.colonyDmOverrides?.[hubId];
      const effectiveDm = override !== undefined ? override : perms.allowDmsFromServerMembers;
      return effectiveDm !== false;
    });
    if (allowsFromSharedColony) {
      return { allowed: true, perms };
    }
  }

  return {
    allowed: false,
    status: 403,
    error: 'FRIEND_REQUEST_RESTRICTED',
    message: 'Pengguna ini membatasi siapa yang dapat mengirim permintaan pertemanan sesuai pengaturan Izin Pesan mereka.',
    perms,
  };
}

export async function evaluateDirectMessagePolicy(
  ctx: PolicyEvalContext,
  params: {
    channelId: string;
    senderId: string;
    peerId: string;
    content?: string;
    attachments?: any[];
    isGameInvite?: boolean;
    isAgeRestrictedCommand?: boolean;
    isExplicitSpam?: boolean;
  },
): Promise<{
  action: 'deliver' | 'queue_request' | 'reject';
  status?: number;
  error?: string;
  message?: string;
  isSpam?: boolean;
  mutualServers?: number;
  shouldScanSafeDm?: boolean;
  safeDirectMessaging?: SafeDirectMessagingMode;
  isFriendSender?: boolean;
}> {
  const { channelId, senderId, peerId, content, attachments, isGameInvite, isAgeRestrictedCommand, isExplicitSpam } = params;

  const [senderPerms, recipientFull, rel] = await Promise.all([
    loadUserPermissions(ctx, senderId),
    loadUserFullSettings(ctx, peerId),
    evaluateRelationship(ctx, senderId, peerId, channelId),
  ]);
  const recipientPerms = recipientFull.permissions;
  const safeDirectMessaging = recipientFull.privacy.safeDirectMessaging || 'safe';
  const shouldScanSafeDm =
    safeDirectMessaging === 'safe'
      ? true
      : safeDirectMessaging === 'friends'
        ? !rel.areFriends
        : false;

  if (rel.isBlocked) {
    return {
      action: 'reject',
      status: 403,
      error: 'USER_BLOCKED',
      message: 'Pesan tidak dapat dikirim karena salah satu pengguna memblokir.',
    };
  }

  if (isAgeRestrictedCommand && !senderPerms.allowAgeRestrictedCommands) {
    return {
      action: 'reject',
      status: 403,
      error: 'AGE_RESTRICTED_COMMAND_DISABLED',
      message: 'Perintah aplikasi terbatas usia (18+) dinonaktifkan di pengaturan Izin Pesan Anda.',
    };
  }

  const hasActivityInvite =
    Boolean(isGameInvite) || (Array.isArray(attachments) && attachments.some((a) => a?.type === 'activity'));
  if (hasActivityInvite && !recipientPerms.allowGameDmsAndInvites) {
    return {
      action: 'reject',
      status: 403,
      error: 'GAME_DMS_DISABLED',
      message: 'Penerima menonaktifkan pesan langsung dan undangan dari game/aplikasi terhubung.',
    };
  }

  const spamDetected = detectSpamMessage(content, attachments, isExplicitSpam);
  const spamRuleTriggered =
    recipientPerms.spamFilterOption === 'all'
      ? spamDetected
      : recipientPerms.spamFilterOption === 'non-friends'
        ? !rel.areFriends && spamDetected
        : false;

  // Friends and previously accepted DM conversations bypass non-friend gates unless 'all' spam filter catches phishing/spam
  if (rel.areFriends || rel.hasAcceptedDmConversation) {
    if (spamRuleTriggered && recipientPerms.enableMessageRequests) {
      return {
        action: 'queue_request',
        isSpam: true,
        mutualServers: rel.sharedColonyIds.length,
      };
    }
    if (spamRuleTriggered && !recipientPerms.enableMessageRequests) {
      return {
        action: 'reject',
        status: 403,
        error: 'MESSAGE_FILTERED_AS_SPAM',
        message: 'Pesan ditolak oleh filter keamanan spam penerima.',
      };
    }
    return {
      action: 'deliver',
      shouldScanSafeDm,
      safeDirectMessaging,
      isFriendSender: rel.areFriends,
    };
  }

  // Non-friend first contact: evaluate shared colony DM permission + colony overrides
  const allowedViaSharedColony = rel.sharedColonyIds.some((hubId) => {
    const override = recipientPerms.colonyDmOverrides?.[hubId];
    return (override !== undefined ? override : recipientPerms.allowDmsFromServerMembers) !== false;
  });

  // If recipient explicitly disabled DMs for all shared colonies (or global server-member DMs when no shared colony), reject immediately
  if (!allowedViaSharedColony && (rel.sharedColonyIds.length > 0 || !recipientPerms.allowDmsFromServerMembers || !recipientPerms.enableMessageRequests)) {
    return {
      action: 'reject',
      status: 403,
      error: 'DM_DISABLED_BY_RECIPIENT',
      message: 'Pengguna ini tidak menerima pesan langsung dari anggota colony atau non-teman.',
    };
  }

  // Filter suspected spam into Spam inbox when Spam Filter catches it
  if (spamRuleTriggered) {
    return {
      action: 'queue_request',
      isSpam: true,
      mutualServers: rel.sharedColonyIds.length,
    };
  }

  // Non-friends go to Permintaan Pesan when Message Requests is enabled, or deliver directly when Message Requests is off
  if (recipientPerms.enableMessageRequests || rel.sharedColonyIds.length === 0) {
    if (!recipientPerms.enableMessageRequests) {
      return {
        action: 'reject',
        status: 403,
        error: 'DM_DISABLED_BY_RECIPIENT',
        message: 'Pengguna ini menonaktifkan penerimaan pesan dari non-teman.',
      };
    }
    return {
      action: 'queue_request',
      isSpam: false,
      mutualServers: rel.sharedColonyIds.length,
    };
  }

  return {
    action: 'deliver',
    shouldScanSafeDm,
    safeDirectMessaging,
    isFriendSender: rel.areFriends,
  };
}

export async function enforceMessageRequestCreatePolicy(
  ctx: PolicyEvalContext,
  params: { senderId: string; receiverId: string; initialMessage?: string; explicitSpam?: boolean; mutualServers?: number },
): Promise<{
  allowed: boolean;
  status?: number;
  error?: string;
  message?: string;
  isSpam: boolean;
  mutualServers: number;
}> {
  const { senderId, receiverId, initialMessage, explicitSpam, mutualServers } = params;
  const [recipientPerms, rel] = await Promise.all([
    loadUserPermissions(ctx, receiverId),
    evaluateRelationship(ctx, senderId, receiverId),
  ]);

  if (rel.isBlocked) {
    return {
      allowed: false,
      status: 403,
      error: 'USER_BLOCKED',
      message: 'Tidak dapat mengirim permintaan pesan karena pengguna memblokir.',
      isSpam: false,
      mutualServers: 0,
    };
  }

  const allowedViaSharedColony = rel.sharedColonyIds.some((hubId) => {
    const override = recipientPerms.colonyDmOverrides?.[hubId];
    return (override !== undefined ? override : recipientPerms.allowDmsFromServerMembers) !== false;
  });

  if (!recipientPerms.enableMessageRequests || (!allowedViaSharedColony && (rel.sharedColonyIds.length > 0 || !recipientPerms.allowDmsFromServerMembers))) {
    return {
      allowed: false,
      status: 403,
      error: 'MESSAGE_REQUESTS_DISABLED',
      message: 'Pengguna ini menonaktifkan penerimaan Permintaan Pesan.',
      isSpam: false,
      mutualServers: rel.sharedColonyIds.length,
    };
  }

  const spamDetected = detectSpamMessage(initialMessage, undefined, explicitSpam);
  const isSpam =
    recipientPerms.spamFilterOption === 'all'
      ? spamDetected
      : recipientPerms.spamFilterOption === 'non-friends'
        ? !rel.areFriends && spamDetected
        : false;

  return {
    allowed: true,
    isSpam,
    mutualServers: typeof mutualServers === 'number' && mutualServers > 0 ? mutualServers : rel.sharedColonyIds.length,
  };
}
