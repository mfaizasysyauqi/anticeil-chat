import type { FastifyInstance } from 'fastify';
import { getDbUserProfile, kvGet, requireAuthUserId } from '../../../../core/infrastructure/db';
import { registerDual } from '../../data/repositories/community-extras.shared';
import {
  assertColonyModerationPermission,
  getModerationRuntimeContext,
  verifyChannelAccess,
} from '../../data/repositories/moderation.service';
import { dispatchUserNotifications, recordColonyAuditLog } from '../../data/repositories/notifications-audit.service';

export function registerCommandRoutes(app: FastifyInstance) {
  registerDual(app, 'post', '/v1/community/slash-command', async (req, reply) => {
    const callerId = requireAuthUserId(req, reply);
    if (!callerId) return;
    const body = (req.body as any) || {};
    const command = String(body.command || '').trim();
    const channelId = String(body.channelId || '');
    const colonyId = body.colonyId ? String(body.colonyId) : null;
    if (!command.startsWith('/')) {
      return reply.status(400).send({ message: 'Format perintah slash tidak valid' });
    }
    const modCtx = await getModerationRuntimeContext(app);
    if (channelId) {
      const chAccess = await verifyChannelAccess(modCtx, callerId, channelId);
      if (!chAccess.ok) {
        return reply.status(chAccess.status || 403).send({ error: chAccess.error, message: chAccess.message });
      }
    }
    const [cmdWord, ...restArgs] = command.slice(1).trim().split(/\s+/);
    const cmd = (cmdWord || '').toLowerCase();
    const argText = restArgs.join(' ');
    const callerProfile = await getDbUserProfile(callerId).catch(() => null);
    const callerKv = await kvGet<any>(`user_profile_kv_${callerId}`, null);
    const callerName = callerProfile?.name || callerKv?.displayName || 'Moderator';

    if (cmd === 'warn' || cmd === 'carl-bot') {
      if (!colonyId || colonyId === 'anticeil') {
        return reply.status(403).send({ error: 'FORBIDDEN', message: 'Perintah moderasi hanya tersedia di dalam Colony yang Anda kelola.' });
      }
      const perm = await assertColonyModerationPermission(req, modCtx, colonyId, 'kick_members', {
        targetUserId: body.targetUserId ? String(body.targetUserId) : null,
      });
      if (!perm.ok) {
        return reply.status(perm.status).send({ error: perm.error, message: perm.message });
      }
      const targetToken = restArgs[0] || '@anggota';
      const reason = restArgs.slice(1).join(' ') || 'Peringatan moderator';
      if (colonyId && colonyId !== 'anticeil') {
        await recordColonyAuditLog({
          ds: null,
          dbReady: false,
          app,
          memoryAuditLog: {},
          hubId: colonyId,
          action: 'MODERATOR_WARN',
          actorId: callerId,
          actorName: callerName,
          targetName: targetToken,
          details: { reason, channelId },
        }).catch(() => {});
      }
      if (body.targetUserId) {
        await dispatchUserNotifications({
          ds: null,
          dbReady: false,
          app,
          recipientIds: [String(body.targetUserId)],
          actorId: callerId,
          actorName: callerName,
          type: 'system',
          title: 'Peringatan Moderator',
          summary: `${callerName} memberikan peringatan: "${reason}"`,
          channelId,
          colonyId,
        }).catch(() => {});
      }
      return {
        executed: true,
        command: cmd,
        replyContent: `🛡️ Peringatan tercatat untuk **${targetToken}**: ${reason}`,
      };
    }

    if (cmd === 'play' || cmd === 'sound') {
      const soundName = argText || 'Sound Effect';
      try {
        (app as any).io?.emit('COMMUNITY_SOUNDBOARD_PLAY', {
          hubId: colonyId,
          channelId,
          soundId: `cmd_${cmd}`,
          name: soundName,
          soundType: 'ding',
          volume: 0.8,
          playedBy: callerName,
        });
      } catch {}
      return {
        executed: true,
        command: cmd,
        replyContent: `🎵 Memutar suara **"${soundName}"** di saluran aktif.`,
      };
    }

    return reply.status(404).send({
      error: 'UNKNOWN_COMMAND',
      message: `Perintah /${cmd} tidak dikenal.`,
    });
  });

  registerDual(app, 'post', '/v1/channels/:channelId/soundboard', async (req, reply) => {
    const userId = requireAuthUserId(req, reply);
    if (!userId) return;
    const { channelId } = req.params as { channelId: string };
    const modCtx = await getModerationRuntimeContext(app);
    const chAccess = await verifyChannelAccess(modCtx, userId, channelId);
    if (!chAccess.ok) {
      return reply.status(chAccess.status || 403).send({ error: chAccess.error, message: chAccess.message });
    }
    const body = (req.body as any) || {};
    const payload = {
      channelId,
      hubId: chAccess.hubId || body.hubId || null,
      soundId: body.soundId || `sb_${Date.now()}`,
      name: body.name || 'Sound',
      emoji: body.emoji || '🔊',
      soundType: body.soundType || 'ding',
      url: body.url || null,
      volume: typeof body.volume === 'number' ? body.volume : 0.85,
      playedBy: userId,
      playedAt: new Date().toISOString(),
    };
    try {
      (app as any).io?.emit('COMMUNITY_SOUNDBOARD_PLAY', payload);
    } catch {}
    return { success: true, ...payload };
  });
}
