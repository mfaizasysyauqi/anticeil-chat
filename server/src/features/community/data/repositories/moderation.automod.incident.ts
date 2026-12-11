import { recordColonyAuditLog } from './notifications-audit.service';
import type { ModerationRuntimeCtx } from './moderation.runtime';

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
