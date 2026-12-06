import crypto from 'crypto';
import { env } from '../../config/env';
import { getReqUserId, kvGet, kvSet, sharedMemoryKv } from '../../infrastructure/db';
import { classifyMessageSensitivity } from '../users/permissions.service';
import { dispatchUserNotifications, recordColonyAuditLog } from './notifications-audit.service';

export interface ColonySafetySettingsState {
  raidProtection: {
    captchaOnJoin: boolean;
    raidAlerts: boolean;
    autoPauseInvites: boolean;
  };
  dmSpamProtection: {
    filterExplicitMedia: boolean;
    blockKnownSpam: boolean;
    rateLimitNewMembers: boolean;
    warnUnverifiedLinks: boolean;
    filterInvites: boolean;
  };
  autoMod: {
    blockFlaggedWords: boolean;
    blockSevereProfanity: boolean;
    blockSpamRepeated: boolean;
    blockEveryoneMentions: boolean;
    customBlocklist: string[];
  };
  permissions: {
    restrictEveryoneMention: boolean;
    disableUploadsUnverified: boolean;
    require2faModeration: boolean;
  };
}

export const DEFAULT_COLONY_SAFETY: ColonySafetySettingsState = {
  raidProtection: {
    captchaOnJoin: true,
    raidAlerts: true,
    autoPauseInvites: false,
  },
  dmSpamProtection: {
    filterExplicitMedia: true,
    blockKnownSpam: true,
    rateLimitNewMembers: true,
    warnUnverifiedLinks: true,
    filterInvites: true,
  },
  autoMod: {
    blockFlaggedWords: true,
    blockSevereProfanity: false,
    blockSpamRepeated: false,
    blockEveryoneMentions: false,
    customBlocklist: ['free nitro', 'crypto-airdrop', 'steam-gift-card'],
  },
  permissions: {
    restrictEveryoneMention: true,
    disableUploadsUnverified: false,
    require2faModeration: false,
  },
};

export interface ModerationRuntimeCtx {
  ds: any;
  dbReady: boolean;
  app?: any;
  memoryHubs?: any[];
  memoryChannels?: any[];
  memoryMessages?: Record<string, any[]>;
  memoryHubMembers?: Record<string, Record<string, string>>;
  memoryRoles?: Record<string, any[]>;
  memoryBans?: Record<string, any[]>;
  memoryAuditLog?: Record<string, any[]>;
  persistCoreStoreKv?: (kind: string, val: any) => Promise<void>;
}

let sharedModerationCtx: Omit<ModerationRuntimeCtx, 'ds' | 'dbReady'> & {
  getDb?: () => Promise<any>;
  isDbReady?: () => boolean;
} | null = null;

/** Registers live runtime stores from community.engine.js for shared moderation routes. */
export function registerModerationRuntimeContext(
  ctx: Omit<ModerationRuntimeCtx, 'ds' | 'dbReady'> & {
    getDb?: () => Promise<any>;
    isDbReady?: () => boolean;
  }
) {
  sharedModerationCtx = ctx;
}

/** Resolves a ModerationRuntimeCtx usable inside standalone Fastify route plugins. */
export async function getModerationRuntimeContext(appFallback?: any): Promise<ModerationRuntimeCtx> {
  const ds = sharedModerationCtx?.getDb ? await sharedModerationCtx.getDb() : null;
  const dbReady = sharedModerationCtx?.isDbReady ? Boolean(sharedModerationCtx.isDbReady()) : false;
  return {
    ds,
    dbReady,
    app: sharedModerationCtx?.app || appFallback,
    memoryHubs: sharedModerationCtx?.memoryHubs,
    memoryChannels: sharedModerationCtx?.memoryChannels,
    memoryMessages: sharedModerationCtx?.memoryMessages,
    memoryHubMembers: sharedModerationCtx?.memoryHubMembers,
    memoryRoles: sharedModerationCtx?.memoryRoles,
    memoryBans: sharedModerationCtx?.memoryBans,
    memoryAuditLog: sharedModerationCtx?.memoryAuditLog,
    persistCoreStoreKv: sharedModerationCtx?.persistCoreStoreKv,
  };
}

const FLAGGED_ABUSE_WORDS = [
  'scam',
  'phishing',
  'carding',
  'slot gacor',
  'judol',
  'judi online',
  'hack akun',
  'kirim saldo',
  'cheat gratis',
  'token grabber',
];

const SEVERE_PROFANITY_WORDS = [
  'anjing',
  'bangsat',
  'babi',
  'kontol',
  'memek',
  'ngentot',
  'fuck',
  'bitch',
  'asshole',
  'kys',
];

const KNOWN_SPAM_PATTERNS = [
  /free[-.\s]?nitro/i,
  /discord[-.\s]?(?:nitro|gift|app\.ru)/i,
  /steamcommun[il]ty/i,
  /airdrop[-.\s]?claim/i,
  /wallet[-.\s]?connect[-.\s]?claim/i,
  /grabify\.link/i,
  /iplogger\.org/i,
  /@everyone\s+.*(?:http|free|claim|airdrop)/i,
];

const EXPLICIT_URL_OR_NAME_PATTERN = /(nsfw|porn|xxx|hentai|nude|gore|explicit|bokep|sexvideo)/i;
const repeatedContentWindow = new Map<string, { content: string; time: number }>();
const newMemberRateWindow = new Map<string, number>();

/** Merges raw/partial Colony safety settings with platform defaults. */
export function normalizeSafetySettings(raw: any): ColonySafetySettingsState {
  const src = raw && typeof raw === 'object' ? raw : {};
  return {
    raidProtection: {
      captchaOnJoin: src.raidProtection?.captchaOnJoin ?? DEFAULT_COLONY_SAFETY.raidProtection.captchaOnJoin,
      raidAlerts: src.raidProtection?.raidAlerts ?? DEFAULT_COLONY_SAFETY.raidProtection.raidAlerts,
      autoPauseInvites: src.raidProtection?.autoPauseInvites ?? DEFAULT_COLONY_SAFETY.raidProtection.autoPauseInvites,
    },
    dmSpamProtection: {
      filterExplicitMedia: src.dmSpamProtection?.filterExplicitMedia ?? DEFAULT_COLONY_SAFETY.dmSpamProtection.filterExplicitMedia,
      blockKnownSpam: src.dmSpamProtection?.blockKnownSpam ?? DEFAULT_COLONY_SAFETY.dmSpamProtection.blockKnownSpam,
      rateLimitNewMembers: src.dmSpamProtection?.rateLimitNewMembers ?? DEFAULT_COLONY_SAFETY.dmSpamProtection.rateLimitNewMembers,
      warnUnverifiedLinks: src.dmSpamProtection?.warnUnverifiedLinks ?? DEFAULT_COLONY_SAFETY.dmSpamProtection.warnUnverifiedLinks,
      filterInvites: src.dmSpamProtection?.filterInvites ?? DEFAULT_COLONY_SAFETY.dmSpamProtection.filterInvites,
    },
    autoMod: {
      blockFlaggedWords: src.autoMod?.blockFlaggedWords ?? DEFAULT_COLONY_SAFETY.autoMod.blockFlaggedWords,
      blockSevereProfanity: src.autoMod?.blockSevereProfanity ?? DEFAULT_COLONY_SAFETY.autoMod.blockSevereProfanity,
      blockSpamRepeated: src.autoMod?.blockSpamRepeated ?? DEFAULT_COLONY_SAFETY.autoMod.blockSpamRepeated,
      blockEveryoneMentions: src.autoMod?.blockEveryoneMentions ?? DEFAULT_COLONY_SAFETY.autoMod.blockEveryoneMentions,
      customBlocklist: Array.isArray(src.autoMod?.customBlocklist)
        ? src.autoMod.customBlocklist.map((w: any) => String(w || '').trim()).filter(Boolean)
        : [...DEFAULT_COLONY_SAFETY.autoMod.customBlocklist],
    },
    permissions: {
      restrictEveryoneMention: src.permissions?.restrictEveryoneMention ?? DEFAULT_COLONY_SAFETY.permissions.restrictEveryoneMention,
      disableUploadsUnverified: src.permissions?.disableUploadsUnverified ?? DEFAULT_COLONY_SAFETY.permissions.disableUploadsUnverified,
      require2faModeration: src.permissions?.require2faModeration ?? DEFAULT_COLONY_SAFETY.permissions.require2faModeration,
    },
  };
}

/** Computes granular audit diff items when Colony safety settings change. */
export function buildSafetyUpdateChanges(prevRaw: any, nextRaw: any) {
  const prev = normalizeSafetySettings(prevRaw);
  const next = normalizeSafetySettings(nextRaw);
  const sections: Array<{ key: keyof ColonySafetySettingsState; label: string }> = [
    { key: 'raidProtection', label: 'Proteksi Raid & CAPTCHA' },
    { key: 'dmSpamProtection', label: 'Proteksi DM & Spam' },
    { key: 'autoMod', label: 'AutoMod & Daftar Kata' },
    { key: 'permissions', label: 'Izin & Verifikasi' },
  ];
  const changes: Array<{ field: string; label: string; oldValue: any; newValue: any }> = [];
  for (const sec of sections) {
    if (JSON.stringify(prev[sec.key]) !== JSON.stringify(next[sec.key])) {
      changes.push({
        field: sec.key,
        label: sec.label,
        oldValue: prev[sec.key],
        newValue: next[sec.key],
      });
    }
  }
  return {
    changes,
    summaryFields: changes.map((c) => c.label),
  };
}

/** Resolves Colony hub metadata and safety settings across SQL and KV stores. */
export async function loadColonySafetyContext(
  ctx: ModerationRuntimeCtx,
  target: { hubId?: string | null; channelId?: string | null }
): Promise<{
  hubId: string | null;
  hubRow: any | null;
  safety: ColonySafetySettingsState;
}> {
  let hubId = target.hubId || null;

  if (!hubId && target.channelId) {
    if (ctx.ds && ctx.dbReady) {
      try {
        const chRows = await ctx.ds.query(
          'SELECT hub_id FROM anticeil_community_channels WHERE id = $1 LIMIT 1',
          [target.channelId]
        );
        if (chRows?.[0]?.hub_id) hubId = chRows[0].hub_id;
      } catch {}
    }
    if (!hubId && Array.isArray(ctx.memoryChannels)) {
      const memCh = ctx.memoryChannels.find((c) => c?.id === target.channelId);
      hubId = memCh?.hubId || memCh?.colonyId || null;
    }
  }

  if (!hubId || hubId === 'anticeil') {
    return { hubId: null, hubRow: null, safety: normalizeSafetySettings(null) };
  }

  let hubRow: any | null = null;
  let safetyRaw: any = null;

  if (ctx.ds && ctx.dbReady) {
    try {
      const rows = await ctx.ds.query('SELECT * FROM anticeil_community_hubs WHERE id = $1 LIMIT 1', [hubId]);
      if (rows?.[0]) {
        hubRow = rows[0];
        safetyRaw = rows[0].safety_settings;
        if (typeof safetyRaw === 'string') {
          try {
            safetyRaw = JSON.parse(safetyRaw);
          } catch {
            safetyRaw = null;
          }
        }
      }
    } catch {}
  }

  if (!hubRow && Array.isArray(ctx.memoryHubs)) {
    hubRow = ctx.memoryHubs.find((h) => h?.id === hubId) || null;
    if (hubRow?.safetySettings) safetyRaw = hubRow.safetySettings;
  }

  if (!safetyRaw || (typeof safetyRaw === 'object' && Object.keys(safetyRaw).length === 0)) {
    const kvSafety = await kvGet<any>(`colony_safety_${hubId}`, null);
    if (kvSafety && typeof kvSafety === 'object') {
      safetyRaw = kvSafety;
    }
  }

  return {
    hubId,
    hubRow,
    safety: normalizeSafetySettings(safetyRaw),
  };
}

/** Checks whether a user is banned in either PostgreSQL or KV storage. */
export async function isUserBannedFromHub(
  ctx: ModerationRuntimeCtx,
  hubId: string,
  userId: string
): Promise<{ banned: boolean; reason?: string }> {
  if (!hubId || !userId || userId === 'default-user') return { banned: false };

  if (ctx.ds && ctx.dbReady) {
    try {
      const rows = await ctx.ds.query(
        'SELECT reason FROM anticeil_community_bans WHERE hub_id = $1 AND user_id = $2 LIMIT 1',
        [hubId, userId]
      );
      if (rows?.[0]) {
        return { banned: true, reason: rows[0].reason || 'Diblokir dari colony.' };
      }
    } catch {}
  }

  const memBan = (ctx.memoryBans?.[hubId] || []).find((b) => b?.userId === userId);
  if (memBan) {
    return { banned: true, reason: memBan.reason || 'Diblokir dari colony.' };
  }

  const kvBansMap = await kvGet<Record<string, any[]>>('colony_bans_kv', {});
  const kvBan = (kvBansMap?.[hubId] || []).find((b) => b?.userId === userId);
  if (kvBan) {
    return { banned: true, reason: kvBan.reason || 'Diblokir dari colony.' };
  }

  return { banned: false };
}

export interface MemberTimeoutRecord {
  userId: string;
  hubId: string;
  until: string;
  reason?: string;
  moderatorId?: string;
  moderatorName?: string;
  updatedAt: string;
}

/** Returns active (unexpired) timeout record for a member in a colony, if any. */
export async function getActiveMemberTimeout(
  ctx: ModerationRuntimeCtx,
  hubId: string,
  userId: string
): Promise<MemberTimeoutRecord | null> {
  if (!hubId || !userId || hubId === 'anticeil' || userId === 'default-user') return null;

  if (ctx.ds && ctx.dbReady) {
    try {
      const rows = await ctx.ds.query(
        'SELECT communication_disabled_until, timeout_reason FROM anticeil_community_members WHERE hub_id = $1 AND user_id = $2 LIMIT 1',
        [hubId, userId]
      );
      const rawUntil = rows?.[0]?.communication_disabled_until;
      if (rawUntil) {
        const untilMs = new Date(rawUntil).getTime();
        if (!Number.isNaN(untilMs) && untilMs > Date.now()) {
          return {
            hubId,
            userId,
            until: new Date(untilMs).toISOString(),
            reason: rows[0].timeout_reason || undefined,
            updatedAt: new Date().toISOString(),
          };
        }
      }
    } catch {}
  }

  const map = await kvGet<Record<string, MemberTimeoutRecord>>(`colony_timeouts_kv_${hubId}`, {});
  const rec = map?.[userId];
  if (rec?.until) {
    const untilMs = new Date(rec.until).getTime();
    if (!Number.isNaN(untilMs) && untilMs > Date.now()) {
      return rec;
    }
    if (!Number.isNaN(untilMs) && untilMs <= Date.now()) {
      delete map[userId];
      await kvSet(`colony_timeouts_kv_${hubId}`, map).catch(() => {});
    }
  }
  return null;
}

/** Lists all currently active timeouts for a colony. */
export async function listActiveHubTimeouts(
  ctx: ModerationRuntimeCtx,
  hubId: string
): Promise<MemberTimeoutRecord[]> {
  const byUser = new Map<string, MemberTimeoutRecord>();
  const now = Date.now();

  if (ctx.ds && ctx.dbReady) {
    try {
      const rows = await ctx.ds.query(
        'SELECT user_id, communication_disabled_until, timeout_reason FROM anticeil_community_members WHERE hub_id = $1 AND communication_disabled_until > NOW()',
        [hubId]
      );
      for (const r of rows || []) {
        byUser.set(String(r.user_id), {
          hubId,
          userId: String(r.user_id),
          until: new Date(r.communication_disabled_until).toISOString(),
          reason: r.timeout_reason || undefined,
          updatedAt: new Date().toISOString(),
        });
      }
    } catch {}
  }

  const map = await kvGet<Record<string, MemberTimeoutRecord>>(`colony_timeouts_kv_${hubId}`, {});
  for (const [uid, rec] of Object.entries(map || {})) {
    if (!rec?.until || new Date(rec.until).getTime() <= now) continue;
    byUser.set(uid, { ...rec, userId: uid, hubId });
  }

  return Array.from(byUser.values());
}

/** Sets or clears a communication timeout on a Colony member across SQL and KV. */
export async function setMemberTimeoutInHub(
  ctx: ModerationRuntimeCtx,
  params: {
    hubId: string;
    userId: string;
    durationSeconds: number | null;
    reason?: string;
    moderatorId: string;
    moderatorName: string;
    targetName: string;
  }
): Promise<MemberTimeoutRecord | null> {
  const { hubId, userId, durationSeconds, reason, moderatorId, moderatorName, targetName } = params;
  const maxSeconds = 28 * 86400; // Discord max: 28 days
  const clear = !durationSeconds || Number(durationSeconds) <= 0;
  const clampedSec = clear ? 0 : Math.min(maxSeconds, Math.max(10, Math.round(Number(durationSeconds))));
  const untilIso = clear ? null : new Date(Date.now() + clampedSec * 1000).toISOString();

  if (ctx.ds && ctx.dbReady) {
    try {
      await ctx.ds.query(
        'UPDATE anticeil_community_members SET communication_disabled_until = $1, timeout_reason = $2 WHERE hub_id = $3 AND user_id = $4',
        [untilIso, clear ? null : (reason || null), hubId, userId]
      );
    } catch {}
  }

  const kvKey = `colony_timeouts_kv_${hubId}`;
  const map = await kvGet<Record<string, MemberTimeoutRecord>>(kvKey, {});
  let record: MemberTimeoutRecord | null = null;
  if (clear) {
    delete map[userId];
  } else {
    record = {
      hubId,
      userId,
      until: untilIso!,
      reason: reason || 'Pelanggaran sementara',
      moderatorId,
      moderatorName,
      updatedAt: new Date().toISOString(),
    };
    map[userId] = record;
  }
  await kvSet(kvKey, map);

  await recordColonyAuditLog({
    ds: ctx.ds,
    dbReady: ctx.dbReady,
    app: ctx.app,
    memoryAuditLog: ctx.memoryAuditLog || {},
    hubId,
    action: clear ? 'MEMBER_TIMEOUT_REMOVED' : 'MEMBER_TIMEOUT',
    actorId: moderatorId,
    actorName: moderatorName,
    targetId: userId,
    targetName,
    details: clear
      ? { userId }
      : { userId, durationSeconds: clampedSec, until: untilIso, reason: reason || 'Pelanggaran sementara' },
  }).catch(() => {});

  if (ctx.app?.io) {
    ctx.app.io.emit('COMMUNITY_MEMBER_TIMEOUT_UPDATED', {
      hubId,
      userId,
      until: untilIso,
      reason: record?.reason || null,
    });
  }

  if (!clear && userId !== moderatorId) {
    await dispatchUserNotifications({
      ds: ctx.ds,
      dbReady: ctx.dbReady,
      app: ctx.app,
      recipientIds: [userId],
      actorId: moderatorId,
      actorName: moderatorName,
      type: 'system',
      title: 'Timeout Sementara Diterapkan',
      summary: `${moderatorName} membisukan Anda sementara (${Math.ceil(clampedSec / 60)} menit)${reason ? `: ${reason}` : '.'}`,
      colonyId: hubId,
    }).catch(() => {});
  }

  return record;
}

const ROLE_DEFAULT_PERMS: Record<string, string[]> = {
  owner: ['administrator', 'manage_colony', 'ban_members', 'kick_members', 'timeout_members', 'manage_roles', 'manage_channels', 'manage_messages', 'view_audit_log', 'mention_everyone'],
  admin: ['administrator', 'manage_colony', 'ban_members', 'kick_members', 'timeout_members', 'manage_roles', 'manage_channels', 'manage_messages', 'view_audit_log', 'mention_everyone'],
  moderator: ['kick_members', 'ban_members', 'timeout_members', 'manage_messages', 'view_audit_log', 'mention_everyone'],
  member: ['send_messages'],
};

/** Verifies caller permissions, hierarchy safety, and optional 2FA gate before moderation actions. */
export async function assertColonyModerationPermission(
  req: any,
  ctx: ModerationRuntimeCtx,
  hubId: string,
  requiredPerm: 'ban_members' | 'kick_members' | 'timeout_members' | 'manage_colony' | 'view_audit_log' | 'manage_messages',
  opts?: { targetUserId?: string | null; require2faCheck?: boolean }
): Promise<
  | { ok: true; callerId: string; callerRole: string }
  | { ok: false; status: number; error: string; message: string }
> {
  const callerId = String(getReqUserId(req) || req?.principal?.id || req?.user?.id || '').trim();

  if (!callerId || callerId === 'default-user' || callerId === 'me') {
    return {
      ok: false,
      status: 401,
      error: 'UNAUTHORIZED',
      message: 'Autentikasi diperlukan untuk melakukan tindakan moderasi.',
    };
  }

  const { hubRow, safety } = await loadColonySafetyContext(ctx, { hubId });
  const ownerId = hubRow?.owner_id || hubRow?.ownerId || null;

  let callerRole = 'member';
  if (ownerId && String(ownerId) === callerId) {
    callerRole = 'owner';
  } else {
    let foundRole: string | null = null;
    if (ctx.ds && ctx.dbReady) {
      try {
        const rows = await ctx.ds.query(
          'SELECT role FROM anticeil_community_members WHERE hub_id = $1 AND user_id = $2 LIMIT 1',
          [hubId, callerId]
        );
        if (rows?.[0]?.role) foundRole = String(rows[0].role);
      } catch {}
    }
    if (!foundRole) {
      foundRole = ctx.memoryHubMembers?.[hubId]?.[callerId] || null;
    }
    if (!foundRole) {
      const kvMem = await kvGet<Record<string, Record<string, string>>>('colony_members_kv', {});
      foundRole = kvMem?.[hubId]?.[callerId] || null;
    }
    if (!foundRole) {
      return {
        ok: false,
        status: 403,
        error: 'NOT_A_MEMBER',
        message: 'Anda bukan anggota colony ini.',
      };
    }
    callerRole = String(foundRole).toLowerCase();
  }

  const permSet = new Set<string>(ROLE_DEFAULT_PERMS[callerRole] || []);
  let customRoles: any[] = ctx.memoryRoles?.[hubId] || [];
  if (ctx.ds && ctx.dbReady) {
    try {
      const rRows = await ctx.ds.query('SELECT name, permissions FROM anticeil_community_roles WHERE hub_id = $1', [hubId]);
      if (Array.isArray(rRows) && rRows.length > 0) customRoles = rRows;
    } catch {}
  }
  const matchedRole = customRoles.find((r) => String(r?.name || '').toLowerCase() === callerRole);
  if (matchedRole?.permissions) {
    const rawPerms = typeof matchedRole.permissions === 'string'
      ? (() => { try { return JSON.parse(matchedRole.permissions); } catch { return []; } })()
      : matchedRole.permissions;
    if (Array.isArray(rawPerms)) {
      for (const p of rawPerms) permSet.add(String(p).toLowerCase());
    }
  }

  const hasPerm = permSet.has('administrator') || permSet.has(requiredPerm.toLowerCase());
  if (!hasPerm) {
    return {
      ok: false,
      status: 403,
      error: 'MISSING_PERMISSIONS',
      message: 'Anda tidak memiliki izin moderasi untuk tindakan ini.',
    };
  }

  const targetUserId = opts?.targetUserId ? String(opts.targetUserId).trim() : '';
  if (targetUserId && (requiredPerm === 'ban_members' || requiredPerm === 'kick_members' || requiredPerm === 'timeout_members')) {
    if (targetUserId === callerId) {
      return {
        ok: false,
        status: 400,
        error: 'SELF_MODERATION_BLOCKED',
        message: 'Anda tidak dapat memblokir, mengeluarkan, atau melakukan timeout pada diri sendiri.',
      };
    }
    if (ownerId && targetUserId === String(ownerId)) {
      return {
        ok: false,
        status: 403,
        error: 'CANNOT_MODERATE_OWNER',
        message: 'Pemilik Colony tidak dapat diblokir, dikeluarkan, atau ditimeout.',
      };
    }
    if (callerRole === 'moderator') {
      let targetRole = ctx.memoryHubMembers?.[hubId]?.[targetUserId] || 'member';
      if (ctx.ds && ctx.dbReady) {
        try {
          const tRows = await ctx.ds.query(
            'SELECT role FROM anticeil_community_members WHERE hub_id = $1 AND user_id = $2 LIMIT 1',
            [hubId, targetUserId]
          );
          if (tRows?.[0]?.role) targetRole = String(tRows[0].role);
        } catch {}
      }
      if (targetRole === 'owner' || targetRole === 'admin') {
        return {
          ok: false,
          status: 403,
          error: 'ROLE_HIERARCHY_BLOCKED',
          message: 'Moderator tidak dapat menindak Admin atau Pemilik Colony.',
        };
      }
    }
  }

  if (opts?.require2faCheck && safety.permissions.require2faModeration) {
    const tfaKv = await kvGet<any>(`user_2fa_status_${callerId}`, null);
    const has2fa = Boolean(tfaKv?.isEnabled || req?.principal?.twoFactorEnabled);
    if (!has2fa) {
      return {
        ok: false,
        status: 403,
        error: 'TWO_FACTOR_REQUIRED',
        message: 'Keamanan Colony mewajibkan Autentikasi Dua Faktor (2FA) untuk tindakan moderasi. Aktifkan 2FA di Pengaturan Akun Anda.',
      };
    }
  }

  return { ok: true, callerId, callerRole };
}

/** Logs AutoMod/Safety incidents into audit log, memory/KV, and realtime Socket.IO alerts. */
export async function emitColonySafetyIncident(
  ctx: ModerationRuntimeCtx,
  params: {
    hubId: string;
    type: 'AUTOMOD_BLOCK' | 'RAID_ALERT' | 'INVITES_PAUSED';
    targetName: string;
    channelId?: string | null;
    matchedKeyword?: string;
    rule?: string;
    reason?: string;
  }
) {
  await recordColonyAuditLog({
    ds: ctx.ds,
    dbReady: ctx.dbReady,
    app: ctx.app,
    memoryAuditLog: ctx.memoryAuditLog || {},
    hubId: params.hubId,
    action: params.type,
    actorId: 'automod',
    actorName: 'AutoMod',
    targetName: params.targetName,
    details: {
      rule: params.rule || params.type,
      keyword: params.matchedKeyword || undefined,
      matchedKeyword: params.matchedKeyword || undefined,
      channelId: params.channelId || undefined,
      reason: params.reason || undefined,
    },
  }).catch(() => {});

  if (ctx.app?.io) {
    ctx.app.io.emit('COMMUNITY_SAFETY_ALERT', {
      type: params.type,
      hubId: params.hubId,
      channelId: params.channelId || null,
      senderName: params.targetName,
      matchedKeyword: params.matchedKeyword || params.rule || '',
      reason: params.reason || '',
      timestamp: new Date().toISOString(),
    });
  }
}

/** Evaluates a message, edit, or thread payload against all active Colony safety & AutoMod policies. */
export async function evaluateColonySafetyContent(
  ctx: ModerationRuntimeCtx,
  params: {
    hubId: string;
    channelId?: string | null;
    senderId?: string | null;
    senderName?: string | null;
    senderRole?: string | null;
    content?: string | null;
    attachments?: any[] | null;
    draftSafety?: any;
    dryRun?: boolean;
  }
): Promise<
  | { allowed: true }
  | { allowed: false; status: number; error: string; message: string; rule: string; matchedKeyword?: string }
> {
  const { hubId, hubRow, safety: savedSafety } = await loadColonySafetyContext(ctx, {
    hubId: params.hubId,
    channelId: params.channelId,
  });
  const safety = params.draftSafety ? normalizeSafetySettings(params.draftSafety) : savedSafety;
  const effectiveHubId = hubId || params.hubId;
  const senderId = String(params.senderId || '').trim();
  const senderName = String(params.senderName || 'Anggota');
  const senderRole = String(params.senderRole || 'member').toLowerCase();
  const isPrivileged = senderRole === 'owner' || senderRole === 'admin';
  const isModeratorOrHigher = isPrivileged || senderRole === 'moderator';
  const contentStr = String(params.content || '');
  const lowerContent = contentStr.toLowerCase();
  const atts = Array.isArray(params.attachments) ? params.attachments : [];
  const dryRun = Boolean(params.dryRun);

  if (!dryRun && effectiveHubId && senderId && senderId !== 'default-user' && senderId !== 'system') {
    const activeTimeout = await getActiveMemberTimeout(ctx, effectiveHubId, senderId);
    if (activeTimeout) {
      return {
        allowed: false,
        status: 403,
        error: 'USER_TIMED_OUT',
        rule: 'timeout',
        message: `Anda sedang dalam status timeout hingga ${new Date(activeTimeout.until).toLocaleString('id-ID')}.`,
      };
    }
  }

  // 1. Restrict @everyone / @here mentions
  if ((safety.autoMod.blockEveryoneMentions || safety.permissions.restrictEveryoneMention) && !isPrivileged) {
    if (lowerContent.includes('@everyone') || lowerContent.includes('@here')) {
      if (!dryRun) {
        await emitColonySafetyIncident(ctx, {
          hubId: effectiveHubId,
          type: 'AUTOMOD_BLOCK',
          targetName: senderName,
          channelId: params.channelId,
          matchedKeyword: lowerContent.includes('@everyone') ? '@everyone' : '@here',
          rule: 'restrictEveryoneMention',
        });
      }
      return {
        allowed: false,
        status: 400,
        error: 'AUTOMOD_EVERYONE_MENTION',
        rule: 'blockEveryoneMentions',
        matchedKeyword: lowerContent.includes('@everyone') ? '@everyone' : '@here',
        message: 'Pesan diblokir oleh AutoMod: penyebutan @everyone/@here dibatasi untuk moderator dan admin.',
      };
    }
  }

  // 2. Custom Blocklist keywords check
  if (safety.autoMod.customBlocklist.length > 0 && lowerContent) {
    const matched = safety.autoMod.customBlocklist.find((kw) => kw && lowerContent.includes(kw.toLowerCase()));
    if (matched) {
      if (!dryRun) {
        await emitColonySafetyIncident(ctx, {
          hubId: effectiveHubId,
          type: 'AUTOMOD_BLOCK',
          targetName: senderName,
          channelId: params.channelId,
          matchedKeyword: matched,
          rule: 'customBlocklist',
        });
      }
      return {
        allowed: false,
        status: 400,
        error: 'AUTOMOD_CUSTOM_KEYWORD',
        rule: 'customBlocklist',
        matchedKeyword: matched,
        message: `Pesan diblokir oleh AutoMod: mengandung frasa terlarang ("${matched}").`,
      };
    }
  }

  // 3. Commonly flagged words check
  if (safety.autoMod.blockFlaggedWords && lowerContent) {
    const matchedFlag = FLAGGED_ABUSE_WORDS.find((w) => lowerContent.includes(w));
    if (matchedFlag) {
      if (!dryRun) {
        await emitColonySafetyIncident(ctx, {
          hubId: effectiveHubId,
          type: 'AUTOMOD_BLOCK',
          targetName: senderName,
          channelId: params.channelId,
          matchedKeyword: matchedFlag,
          rule: 'blockFlaggedWords',
        });
      }
      return {
        allowed: false,
        status: 400,
        error: 'AUTOMOD_FLAGGED_WORD',
        rule: 'blockFlaggedWords',
        matchedKeyword: matchedFlag,
        message: `Pesan diblokir oleh AutoMod: terdeteksi kata berisiko tinggi ("${matchedFlag}").`,
      };
    }
  }

  // 4. Severe Profanity & Hate Speech
  if (safety.autoMod.blockSevereProfanity && lowerContent) {
    const matchedProf = SEVERE_PROFANITY_WORDS.find((w) => new RegExp(`\\b${w}\\b`, 'i').test(lowerContent) || (w.length >= 5 && lowerContent.includes(w)));
    if (matchedProf) {
      if (!dryRun) {
        await emitColonySafetyIncident(ctx, {
          hubId: effectiveHubId,
          type: 'AUTOMOD_BLOCK',
          targetName: senderName,
          channelId: params.channelId,
          matchedKeyword: matchedProf,
          rule: 'blockSevereProfanity',
        });
      }
      return {
        allowed: false,
        status: 400,
        error: 'AUTOMOD_PROFANITY',
        rule: 'blockSevereProfanity',
        matchedKeyword: matchedProf,
        message: 'Pesan diblokir oleh AutoMod: mengandung kata-kata kasar atau ujaran terlarang.',
      };
    }
  }

  // 5. Known Spam & Phishing Links
  if (safety.dmSpamProtection.blockKnownSpam && contentStr) {
    const matchedPattern = KNOWN_SPAM_PATTERNS.find((re) => re.test(contentStr));
    if (matchedPattern) {
      if (!dryRun) {
        await emitColonySafetyIncident(ctx, {
          hubId: effectiveHubId,
          type: 'AUTOMOD_BLOCK',
          targetName: senderName,
          channelId: params.channelId,
          matchedKeyword: 'phishing-spam-link',
          rule: 'blockKnownSpam',
        });
      }
      return {
        allowed: false,
        status: 400,
        error: 'AUTOMOD_KNOWN_SPAM',
        rule: 'blockKnownSpam',
        matchedKeyword: 'phishing-spam-link',
        message: 'Pesan diblokir oleh Proteksi Spam: terdeteksi pola tautan phishing atau penipuan.',
      };
    }
  }

  // 6. External Community Invite Links
  if (safety.dmSpamProtection.filterInvites && !isPrivileged && contentStr) {
    const extMatch = contentStr.match(/(discord\.(?:gg|com\/invite)|t\.me\/joinchat|t\.me\/[a-zA-Z0-9_]+|anticeil\.com\/invite\/[a-zA-Z0-9_-]+)/i);
    if (extMatch) {
      const ownCode = String(hubRow?.invite_code || hubRow?.inviteCode || '').toLowerCase();
      const vanity = String(hubRow?.custom_invite_vanity || hubRow?.customInviteVanity || '').toLowerCase();
      const matchedStr = extMatch[0].toLowerCase();
      const isSelfInvite = (ownCode && matchedStr.includes(ownCode)) || (vanity && matchedStr.includes(vanity));
      if (!isSelfInvite) {
        if (!dryRun) {
          await emitColonySafetyIncident(ctx, {
            hubId: effectiveHubId,
            type: 'AUTOMOD_BLOCK',
            targetName: senderName,
            channelId: params.channelId,
            matchedKeyword: extMatch[0],
            rule: 'filterInvites',
          });
        }
        return {
          allowed: false,
          status: 400,
          error: 'AUTOMOD_INVITE_FILTERED',
          rule: 'filterInvites',
          matchedKeyword: extMatch[0],
          message: 'Pesan diblokir: tautan undangan komunitas luar tidak diizinkan oleh kebijakan keamanan colony.',
        };
      }
    }
  }

  // 7. Repeated Character Flooding & Duplicate Spam
  if (safety.autoMod.blockSpamRepeated && contentStr) {
    const charFlood = /(.)\1{8,}/.test(contentStr);
    const key = `${effectiveHubId}:${params.channelId || 'ch'}:${senderId || senderName}`;
    const prev = repeatedContentWindow.get(key);
    const now = Date.now();
    const isRepeat = !dryRun && prev && prev.content === contentStr.trim() && now - prev.time < 5000;
    if (charFlood || isRepeat) {
      if (!dryRun) {
        await emitColonySafetyIncident(ctx, {
          hubId: effectiveHubId,
          type: 'AUTOMOD_BLOCK',
          targetName: senderName,
          channelId: params.channelId,
          matchedKeyword: charFlood ? 'character-flood' : 'duplicate-spam',
          rule: 'blockSpamRepeated',
        });
      }
      return {
        allowed: false,
        status: 400,
        error: 'AUTOMOD_REPEATED_SPAM',
        rule: 'blockSpamRepeated',
        matchedKeyword: charFlood ? 'character-flood' : 'duplicate-spam',
        message: 'Pesan diblokir oleh AutoMod: spam pesan berulang atau pemanjangan karakter terdeteksi.',
      };
    }
    if (!dryRun) {
      repeatedContentWindow.set(key, { content: contentStr.trim(), time: now });
    }
  }

  // 8. Explicit Media & Sensitivity Scan inside Colony
  if (safety.dmSpamProtection.filterExplicitMedia && atts.length > 0 && !isPrivileged) {
    const hasExplicitAtt = atts.some((att) =>
      EXPLICIT_URL_OR_NAME_PATTERN.test(`${att?.name || ''} ${att?.url || ''}`)
    );
    const sensitivity = classifyMessageSensitivity(contentStr, atts, undefined, { scanSafeDm: true });
    if (hasExplicitAtt || sensitivity.sensitivity === 'graphic' || sensitivity.sensitivity === 'mature') {
      if (!dryRun) {
        await emitColonySafetyIncident(ctx, {
          hubId: effectiveHubId,
          type: 'AUTOMOD_BLOCK',
          targetName: senderName,
          channelId: params.channelId,
          matchedKeyword: 'explicit-media',
          rule: 'filterExplicitMedia',
        });
      }
      return {
        allowed: false,
        status: 400,
        error: 'AUTOMOD_EXPLICIT_MEDIA',
        rule: 'filterExplicitMedia',
        matchedKeyword: 'explicit-media',
        message: 'Unggahan media eksplisit diblokir oleh Filter Keamanan Colony.',
      };
    }
  }

  // 9. Disable Uploads for Unverified / Brand-New Members
  if (!dryRun && safety.permissions.disableUploadsUnverified && atts.length > 0 && !isModeratorOrHigher) {
    let isVerified = false;
    if (senderId && senderId !== 'default-user' && !senderId.startsWith('guest_')) {
      if (ctx.ds && ctx.dbReady) {
        try {
          const uRows = await ctx.ds.query(
            'SELECT email_verified, created_at FROM anticeil_users WHERE id = $1 LIMIT 1',
            [senderId]
          );
          if (uRows?.[0]) {
            const ageMs = uRows[0].created_at ? Date.now() - new Date(uRows[0].created_at).getTime() : 99999999;
            isVerified = Boolean(uRows[0].email_verified) && ageMs >= 10 * 60_000;
          }
        } catch {}
      }
      const kvVer = await kvGet<any>(`user_verification_${senderId}`, null);
      if (kvVer?.verified) isVerified = true;
    }
    if (!isVerified) {
      return {
        allowed: false,
        status: 403,
        error: 'UPLOADS_REQUIRE_VERIFICATION',
        rule: 'disableUploadsUnverified',
        message: 'Unggahan lampiran dibatasi hingga akun Anda terverifikasi oleh kebijakan keamanan colony.',
      };
    }
  }

  // 10. Rate-limit Rapid Messages from New Members (<10 minutes in colony)
  if (!dryRun && safety.dmSpamProtection.rateLimitNewMembers && !isModeratorOrHigher && senderId && senderId !== 'default-user') {
    let joinedAtIso: string | null = null;
    if (ctx.ds && ctx.dbReady) {
      try {
        const mRows = await ctx.ds.query(
          'SELECT created_at FROM anticeil_community_members WHERE hub_id = $1 AND user_id = $2 LIMIT 1',
          [effectiveHubId, senderId]
        );
        if (mRows?.[0]?.created_at) joinedAtIso = new Date(mRows[0].created_at).toISOString();
      } catch {}
    }
    if (!joinedAtIso) {
      joinedAtIso = await kvGet<string | null>(`colony_member_joined_${effectiveHubId}_${senderId}`, null);
    }
    if (joinedAtIso && Date.now() - new Date(joinedAtIso).getTime() < 10 * 60_000) {
      const rlKey = `${effectiveHubId}:${senderId}`;
      const lastSent = newMemberRateWindow.get(rlKey) || 0;
      const now = Date.now();
      if (now - lastSent < 5000) {
        const waitSec = Math.ceil((5000 - (now - lastSent)) / 1000);
        return {
          allowed: false,
          status: 429,
          error: 'NEW_MEMBER_RATE_LIMIT',
          rule: 'rateLimitNewMembers',
          message: `Anggota baru memiliki batas kirim cepat. Coba lagi dalam ${waitSec} detik.`,
        };
      }
      newMemberRateWindow.set(rlKey, now);
    }
  }

  return { allowed: true };
}

/** Issues an HMAC-signed anti-bot join challenge when suspicious join activity requires verification. */
export function issueJoinCaptchaChallenge(hubId: string, userId: string) {
  const a = crypto.randomInt(2, 10);
  const b = crypto.randomInt(2, 10);
  const answer = String(a + b);
  const exp = Date.now() + 5 * 60_000;
  const payload = `${hubId}:${userId}:${answer}:${exp}`;
  const sig = crypto.createHmac('sha256', env.jwtSecret()).update(payload).digest('hex');
  const challengeToken = Buffer.from(JSON.stringify({ hubId, userId, exp, sig })).toString('base64url');

  return {
    provider: (process.env.TURNSTILE_SECRET_KEY || '').trim() ? ('turnstile' as const) : ('anticeil_challenge' as const),
    challengeToken,
    prompt: `Verifikasi Anti-Bot: Berapakah hasil dari ${a} + ${b}?`,
  };
}

/** Verifies Cloudflare Turnstile or signed Anti-Bot challenge proof on suspicious join. */
export async function verifyJoinCaptchaProof(
  hubId: string,
  userId: string,
  body: any
): Promise<boolean> {
  const turnstileSecret = (process.env.TURNSTILE_SECRET_KEY || '').trim();
  const cfToken = body?.turnstileToken || body?.captchaToken;
  if (turnstileSecret && typeof cfToken === 'string' && cfToken.length > 10 && !body?.challengeToken) {
    try {
      const form = new URLSearchParams({ secret: turnstileSecret, response: cfToken });
      const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
        method: 'POST',
        body: form,
      });
      const json: any = await res.json();
      return Boolean(json?.success);
    } catch {
      return false;
    }
  }

  const rawToken = String(body?.challengeToken || '');
  const rawAnswer = String(body?.challengeAnswer ?? body?.captchaAnswer ?? '').trim();
  if (!rawToken || !rawAnswer) return false;
  try {
    const parsed = JSON.parse(Buffer.from(rawToken, 'base64url').toString('utf8'));
    if (!parsed || parsed.hubId !== hubId || parsed.userId !== userId) return false;
    if (Date.now() > Number(parsed.exp || 0)) return false;
    const expectedPayload = `${hubId}:${userId}:${rawAnswer}:${parsed.exp}`;
    const expectedSig = crypto.createHmac('sha256', env.jwtSecret()).update(expectedPayload).digest('hex');
    return crypto.timingSafeEqual(Buffer.from(expectedSig), Buffer.from(String(parsed.sig || '')));
  } catch {
    return false;
  }
}

/** Tracks per-colony join velocity, enforces suspicious join CAPTCHA, and fires Raid Alerts + Auto-Pause. */
export async function evaluateJoinRaidAndChallenge(
  ctx: ModerationRuntimeCtx,
  params: {
    hubId: string;
    hubName: string;
    ownerId?: string | null;
    userId: string;
    req: any;
  }
): Promise<
  | { allowed: true }
  | { allowed: false; status: number; error: string; message: string; challenge?: any }
> {
  const { safety } = await loadColonySafetyContext(ctx, { hubId: params.hubId });
  const now = Date.now();
  const windowKey = `colony_join_velocity_${params.hubId}`;
  const rawEntries = (sharedMemoryKv.get(windowKey) as Array<{ userId: string; time: number }> | undefined) || [];
  const activeEntries = rawEntries.filter((e) => e && now - e.time < 60_000 && e.userId !== params.userId);
  const nextRecent = [...activeEntries, { userId: params.userId, time: now }];
  sharedMemoryKv.set(windowKey, nextRecent);

  const isExplicitSuspicious =
    params.req?.headers?.['x-suspicious-join'] === 'true' || Boolean(params.req?.body?.requireCaptcha);
  const joinVelocityCount = nextRecent.length;
  const isRaidInflux = joinVelocityCount >= 5;
  const isSuspiciousVelocity = joinVelocityCount >= 3 || isExplicitSuspicious;

  if (isRaidInflux) {
    if (safety.raidProtection.raidAlerts) {
      await emitColonySafetyIncident(ctx, {
        hubId: params.hubId,
        type: 'RAID_ALERT',
        targetName: params.hubName || params.hubId,
        matchedKeyword: `${joinVelocityCount} join / 60s`,
        rule: 'raidAlerts',
        reason: `Lonjakan bergabung mencurigakan terdeteksi (${joinVelocityCount} pengguna dalam 60 detik).`,
      });
      if (params.ownerId && params.ownerId !== params.userId) {
        await dispatchUserNotifications({
          ds: ctx.ds,
          dbReady: ctx.dbReady,
          app: ctx.app,
          recipientIds: [params.ownerId],
          actorId: 'automod',
          actorName: 'Anticeil Guard',
          type: 'system',
          title: `Peringatan Raid: ${params.hubName}`,
          summary: `Lonjakan ${joinVelocityCount} join baru dalam 60 detik terdeteksi di ${params.hubName}.`,
          colonyId: params.hubId,
          hubName: params.hubName,
        }).catch(() => {});
      }
    }

    if (safety.raidProtection.autoPauseInvites) {
      const pauseKey = `colony_security_pause_${params.hubId}`;
      const existingPause = await kvGet<any>(pauseKey, null);
      if (!existingPause?.isPaused) {
        await kvSet(pauseKey, {
          isPaused: true,
          pauseDuration: '2 hours',
          pauseDMs: false,
          pausedUntil: new Date(Date.now() + 2 * 3600_000).toISOString(),
          updatedBy: 'automod',
          reason: 'auto_raid_influx',
          updatedAt: new Date().toISOString(),
        });
        await emitColonySafetyIncident(ctx, {
          hubId: params.hubId,
          type: 'INVITES_PAUSED',
          targetName: params.hubName || params.hubId,
          matchedKeyword: 'autoPauseInvites',
          rule: 'autoPauseInvites',
          reason: 'Undangan dijeda otomatis selama 2 jam karena lonjakan join (Raid Protection).',
        });
      }
      return {
        allowed: false,
        status: 403,
        error: 'INVITES_PAUSED',
        message: 'Tautan undangan ke colony ini dijeda sementara secara otomatis oleh proteksi Anti-Raid.',
      };
    }
  }

  if (safety.raidProtection.captchaOnJoin && isSuspiciousVelocity) {
    const solved = await verifyJoinCaptchaProof(params.hubId, params.userId, params.req?.body || {});
    if (!solved) {
      const challenge = issueJoinCaptchaChallenge(params.hubId, params.userId);
      return {
        allowed: false,
        status: 403,
        error: 'CAPTCHA_REQUIRED',
        message: 'Aktivitas bergabung mencurigakan terdeteksi. Selesaikan verifikasi anti-bot terlebih dahulu.',
        challenge,
      };
    }
  }

  return { allowed: true };
}

/** Deletes a banned user's message history in a Colony within the requested day window. */
export async function deleteUserMessagesInHub(
  ctx: ModerationRuntimeCtx,
  params: { hubId: string; userId: string; deleteMessageDays: number }
): Promise<number> {
  const days = Math.max(0, Math.min(7, Number(params.deleteMessageDays || 0)));
  if (!days) return 0;
  const cutoffIso = new Date(Date.now() - days * 86400_000).toISOString();
  const channelIds = new Set<string>();
  let deletedCount = 0;

  if (ctx.ds && ctx.dbReady) {
    try {
      const chRows = await ctx.ds.query(
        'SELECT id FROM anticeil_community_channels WHERE hub_id = $1',
        [params.hubId]
      );
      for (const c of chRows || []) {
        if (c?.id) channelIds.add(String(c.id));
      }
      const chArr = Array.from(channelIds);
      if (chArr.length > 0) {
        const delRows = await ctx.ds.query(
          `DELETE FROM anticeil_community_messages
           WHERE channel_id = ANY($1::varchar[]) AND sender_id = $2 AND created_at >= $3
           RETURNING id, channel_id`,
          [chArr, params.userId, cutoffIso]
        );
        if (Array.isArray(delRows)) {
          deletedCount += delRows.length;
          if (ctx.app?.io) {
            for (const row of delRows) {
              ctx.app.io.emit('COMMUNITY_MESSAGE_DELETED', { id: row.id, channelId: row.channel_id });
            }
          }
        }
      }
    } catch {}
  }

  for (const c of ctx.memoryChannels || []) {
    if (c?.hubId === params.hubId || c?.colonyId === params.hubId) {
      channelIds.add(c.id);
    }
  }

  if (ctx.memoryMessages) {
    let memChanged = false;
    for (const chId of channelIds) {
      const list = ctx.memoryMessages[chId];
      if (!Array.isArray(list) || list.length === 0) continue;
      const kept: any[] = [];
      for (const m of list) {
        if (m?.senderId === params.userId && (!m.createdAt || String(m.createdAt) >= cutoffIso)) {
          deletedCount++;
          memChanged = true;
          ctx.app?.io?.emit('COMMUNITY_MESSAGE_DELETED', { id: m.id, channelId: chId });
        } else {
          kept.push(m);
        }
      }
      ctx.memoryMessages[chId] = kept;
    }
    if (memChanged && ctx.persistCoreStoreKv) {
      await ctx.persistCoreStoreKv('messages', ctx.memoryMessages).catch(() => {});
    }
  }

  return deletedCount;
}

/**
 * Verifies whether an authenticated user has read/join access to a DM or Colony channel.
 */
export async function verifyChannelAccess(
  ctx: ModerationRuntimeCtx,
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
  channel?: any;
}> {
  const cleanCaller = String(callerId || '').trim();
  if (!cleanCaller || cleanCaller === 'default-user' || cleanCaller === 'me') {
    return {
      ok: false,
      status: 401,
      error: 'AUTHENTICATION_REQUIRED',
      message: 'Silakan login terlebih dahulu.',
    };
  }
  const cleanChannelId = String(channelId || '').trim();
  if (!cleanChannelId) {
    return { ok: false, status: 400, error: 'INVALID_CHANNEL', message: 'Channel ID wajib diisi.' };
  }

  let channel: any = null;
  if (ctx.ds && ctx.dbReady) {
    try {
      const rows = await ctx.ds.query(
        'SELECT * FROM anticeil_community_channels WHERE id = $1 LIMIT 1',
        [cleanChannelId]
      );
      channel = rows?.[0] || null;
    } catch {}
  }
  if (!channel && Array.isArray(ctx.memoryChannels)) {
    channel = ctx.memoryChannels.find((c) => String(c?.id || '') === cleanChannelId) || null;
  }
  if (!channel) {
    const kvChans = await kvGet<any[]>('colony_channels_kv', []);
    if (Array.isArray(kvChans)) {
      channel = kvChans.find((c) => String(c?.id || '') === cleanChannelId) || null;
    }
  }

  const isDmId =
    cleanChannelId.startsWith('dm-') ||
    cleanChannelId.startsWith('dm_') ||
    cleanChannelId.startsWith('gdm-') ||
    cleanChannelId.startsWith('gdm_');
  const isDm =
    isDmId ||
    Boolean(channel?.is_direct_message ?? channel?.isDirectMessage) ||
    String(channel?.category || '').toUpperCase() === 'DIRECT MESSAGES';

  if (isDm) {
    const rawParticipants = channel?.participants ?? channel?.memberIds;
    if (Array.isArray(rawParticipants) && rawParticipants.length > 0) {
      const ok = rawParticipants.map((p: any) => String(p)).includes(cleanCaller);
      if (!ok) {
        return {
          ok: false,
          status: 403,
          error: 'DM_ACCESS_DENIED',
          message: 'Anda bukan partisipan dalam percakapan langsung ini.',
        };
      }
      return { ok: true, hubId: null, isDirectMessage: true, channel };
    }

    const matchesDm =
      cleanChannelId === `dm-${cleanCaller}` ||
      cleanChannelId === `dm_${cleanCaller}` ||
      cleanChannelId.startsWith(`dm-${cleanCaller}-`) ||
      cleanChannelId.endsWith(`-${cleanCaller}`) ||
      cleanChannelId.startsWith(`dm_${cleanCaller}_`) ||
      cleanChannelId.endsWith(`_${cleanCaller}`);
    if (!matchesDm) {
      return {
        ok: false,
        status: 403,
        error: 'DM_ACCESS_DENIED',
        message: 'Anda bukan partisipan dalam percakapan langsung ini.',
      };
    }
    return { ok: true, hubId: null, isDirectMessage: true, channel };
  }

  if (!channel) {
    return {
      ok: false,
      status: 404,
      error: 'CHANNEL_NOT_FOUND',
      message: 'Saluran tidak ditemukan.',
    };
  }

  const hubId = String(channel.hub_id || channel.hubId || channel.colonyId || '').trim();
  if (!hubId) {
    return {
      ok: false,
      status: 403,
      error: 'CHANNEL_ACCESS_DENIED',
      message: 'Akses ke saluran ini ditolak.',
    };
  }

  const banCheck = await isUserBannedFromHub(ctx, hubId, cleanCaller);
  if (banCheck.banned) {
    return {
      ok: false,
      status: 403,
      error: 'USER_BANNED',
      message: 'Anda diblokir dari Colony ini.',
    };
  }

  const safetyCtx = await loadColonySafetyContext(ctx, { hubId, channelId: cleanChannelId });
  const ownerId = safetyCtx.hubRow?.owner_id || safetyCtx.hubRow?.ownerId || null;
  const isOwner = Boolean(ownerId && String(ownerId) === cleanCaller);
  const isPrivate = Boolean(channel.is_private ?? channel.isPrivate);

  let memberRole: string | null = isOwner ? 'owner' : null;
  if (!memberRole && ctx.ds && ctx.dbReady) {
    try {
      const mRows = await ctx.ds.query(
        'SELECT role FROM anticeil_community_members WHERE hub_id = $1 AND user_id = $2 LIMIT 1',
        [hubId, cleanCaller]
      );
      if (mRows?.[0]?.role) memberRole = String(mRows[0].role);
    } catch {}
  }
  if (!memberRole) {
    memberRole = ctx.memoryHubMembers?.[hubId]?.[cleanCaller] || null;
  }
  if (!memberRole) {
    const kvMem = await kvGet<Record<string, Record<string, string>>>('colony_members_kv', {});
    memberRole = kvMem?.[hubId]?.[cleanCaller] || null;
  }

  const allowPublicAnticeil = opts?.allowPublicAnticeil !== false && hubId === 'anticeil' && !isPrivate;
  if (!memberRole && !allowPublicAnticeil) {
    return {
      ok: false,
      status: 403,
      error: 'NOT_A_MEMBER',
      message: 'Anda bukan anggota Colony ini.',
    };
  }

  if (isPrivate && !isOwner && String(memberRole || '').toLowerCase() !== 'admin') {
    const rawOv = channel.permission_overwrites ?? channel.permissionOverwrites;
    let overwrites: any[] = [];
    if (Array.isArray(rawOv)) {
      overwrites = rawOv;
    } else if (typeof rawOv === 'string' && rawOv.trim()) {
      try {
        const parsed = JSON.parse(rawOv);
        if (Array.isArray(parsed)) overwrites = parsed;
      } catch {}
    }

    const roleName = String(memberRole || '').toLowerCase();
    let matchingRoleIds: string[] = [];
    if (ctx.ds && ctx.dbReady && roleName) {
      try {
        const rRows = await ctx.ds.query(
          'SELECT id, name FROM anticeil_community_roles WHERE hub_id = $1',
          [hubId]
        );
        matchingRoleIds = (rRows || [])
          .filter((r: any) => String(r?.name || '').toLowerCase() === roleName || String(r?.id || '').toLowerCase() === roleName)
          .map((r: any) => String(r.id));
      } catch {}
    }

    const candidateTargets = new Set<string>([cleanCaller, roleName, ...matchingRoleIds].filter(Boolean));
    let explicitlyAllowed = false;
    let explicitlyDenied = false;
    for (const ov of overwrites) {
      const ovId = String(ov?.id || ov?.targetId || '').trim();
      if (!ovId || !candidateTargets.has(ovId)) continue;
      const denyList = Array.isArray(ov?.deny) ? ov.deny.map((x: any) => String(x).toUpperCase()) : [];
      const allowList = Array.isArray(ov?.allow) ? ov.allow.map((x: any) => String(x).toUpperCase()) : [];
      if (denyList.includes('VIEW_CHANNEL')) explicitlyDenied = true;
      if (allowList.includes('VIEW_CHANNEL') || ov?.allowed === true) explicitlyAllowed = true;
    }
    if (explicitlyDenied || !explicitlyAllowed) {
      return {
        ok: false,
        status: 403,
        error: 'PRIVATE_CHANNEL_ACCESS_DENIED',
        message: 'Anda tidak memiliki izin mengakses saluran privat ini.',
      };
    }
  }

  return { ok: true, hubId, isDirectMessage: false, channel };
}
