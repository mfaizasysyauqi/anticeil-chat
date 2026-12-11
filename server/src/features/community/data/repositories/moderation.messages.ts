import { kvGet } from '../../../../core/infrastructure/db';
import { isUserBannedFromHub } from './moderation.members';
import { loadColonySafetyContext } from './moderation.safety';
import type { ModerationRuntimeCtx } from './moderation.runtime';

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
