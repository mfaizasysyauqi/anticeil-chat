import { kvGet, kvSet } from '../../../../core/infrastructure/db';
import { dispatchUserNotifications, recordColonyAuditLog } from './notifications-audit.service';
import type { ModerationRuntimeCtx } from './moderation.runtime';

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
