import crypto from 'crypto';
import type { FastifyPluginAsync } from 'fastify';
import { env } from '../../../../core/config/env';
import { requireAuthUserId } from '../../../../core/infrastructure/db';
import {
  getActiveMemberTimeout,
  getModerationRuntimeContext,
  verifyChannelAccess,
} from '../../../community/data/repositories/moderation.service';
import { atlasVoiceRoutes } from './atlas-voice.routes';
import { livekitService } from '../../data/repositories/livekit.service';

export const voiceRoutes: FastifyPluginAsync = async (app) => {
  await app.register(atlasVoiceRoutes);
  const prefixes = ['/v1/colony', '/v1/community', '/api/v1/colony', '/api/v1/community'];

  for (const prefix of prefixes) {
    app.post(`${prefix}/channels/:channelId/livekit-token`, async (req, reply) => {
      const callerId = requireAuthUserId(req, reply);
      if (!callerId) return;

      if (!livekitService.isConfigured()) {
        return reply.send({ configured: false, url: '', token: '', roomName: '' });
      }

      const { channelId } = (req.params as Record<string, string>) || {};
      const body = ((req as any).body || {}) as Record<string, any>;
      const modCtx = await getModerationRuntimeContext(app);
      const access = await verifyChannelAccess(modCtx, callerId, channelId, { allowPublicAnticeil: false });
      if (!access.ok) {
        return reply.status(access.status || 403).send({
          ok: false,
          error: access.error || 'CHANNEL_ACCESS_DENIED',
          message: access.message || 'Anda tidak memiliki akses ke saluran suara ini.',
        });
      }

      const activeTimeout = access.hubId
        ? await getActiveMemberTimeout(modCtx, access.hubId, callerId)
        : null;
      const userName = String(body.userName || 'Anticeil Member').slice(0, 64);
      const isStageAudience = body.channelType === 'stage' && body.isSpeaker === false;
      const roomName = `colony_${channelId}`;

      const token = livekitService.createRoomToken({
        roomName,
        identity: callerId,
        name: userName,
        metadata: JSON.stringify({ userId: callerId, userName, userAvatar: body.userAvatar }),
        canPublish: !isStageAudience && !activeTimeout,
      });

      const e2eeKey = crypto
        .createHmac('sha256', env.jwtSecret())
        .update(`dave_room_${roomName}`)
        .digest('base64url');

      return reply.send({
        configured: true,
        url: livekitService.getPublicUrl(),
        token,
        roomName,
        timedOutUntil: activeTimeout?.until || null,
        e2eeProtocol: 'DAVE-AES-GCM',
        e2eeKey,
      });
    });
  }
};
