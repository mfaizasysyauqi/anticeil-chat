import type { FastifyPluginAsync } from 'fastify';
import { getReqUserId } from '../../infrastructure/db';
import { livekitService } from './livekit.service';

export const voiceRoutes: FastifyPluginAsync = async (app) => {
  const prefixes = ['/v1/colony', '/v1/community', '/api/v1/colony', '/api/v1/community'];

  for (const prefix of prefixes) {
    app.post(`${prefix}/channels/:channelId/livekit-token`, async (req, reply) => {
      if (!livekitService.isConfigured()) {
        return reply.send({ configured: false, url: '', token: '', roomName: '' });
      }

      const { channelId } = (req.params as Record<string, string>) || {};
      const body = ((req as any).body || {}) as Record<string, any>;
      const reqUserId = getReqUserId(req);
      const identity = String(
        (reqUserId && reqUserId !== 'default-user' ? reqUserId : body.userId) || `guest_${Date.now()}`
      );
      const userName = String(body.userName || 'Anticeil Member');
      const isStageAudience = body.channelType === 'stage' && body.isSpeaker === false;
      const roomName = `colony_${channelId}`;

      const token = livekitService.createRoomToken({
        roomName,
        identity,
        name: userName,
        metadata: JSON.stringify({ userId: identity, userName, userAvatar: body.userAvatar }),
        canPublish: !isStageAudience,
      });

      return reply.send({
        configured: true,
        url: livekitService.getPublicUrl(),
        token,
        roomName,
      });
    });
  }
};
