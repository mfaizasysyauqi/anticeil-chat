import { getReqUserId, kvGet } from '../../../../core/infrastructure/db';
import { loadColonySafetyContext } from './moderation.safety';
import type { ModerationRuntimeCtx } from './moderation.runtime';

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
