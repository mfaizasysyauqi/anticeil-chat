import type { FastifyInstance } from 'fastify';
import { requireAuthUserId } from '../../../../core/infrastructure/db';
import { registerDual } from '../../data/repositories/community-extras.shared';
import {
  followAnnouncementChannel,
  listAnnouncementChannels,
  listFollowedChannels,
  testFollowedChannel,
  unfollowChannel,
  updateFollowedChannel,
} from '../../data/repositories/integrations.service';
import { assertColonyModerationPermission, getModerationRuntimeContext } from '../../data/repositories/moderation.service';

export function registerFollowedChannelsRoutes(app: FastifyInstance) {
  const listAnnouncementSourcesHandler = async () => listAnnouncementChannels();
  registerDual(app, 'get', '/v1/colony/announcement-channels', listAnnouncementSourcesHandler);
  registerDual(app, 'get', '/v1/colonies/announcement-channels', listAnnouncementSourcesHandler);

  for (const base of ['/v1/colonies', '/v1/colony/colonies']) {
    registerDual(app, 'get', `${base}/:colonyId/followed-channels`, async (req, reply) => {
      const userId = requireAuthUserId(req, reply);
      if (!userId) return;
      const { colonyId } = req.params as { colonyId: string };
      const channelIdFilter = (req.query as any)?.channelId ? String((req.query as any).channelId) : undefined;
      return listFollowedChannels(colonyId, channelIdFilter);
    });

    registerDual(app, 'put', `${base}/:colonyId/followed-channels/:followId`, async (req, reply) => {
      const { colonyId, followId } = req.params as { colonyId: string; followId: string };
      const modCtx = await getModerationRuntimeContext(app);
      const perm = await assertColonyModerationPermission(req, modCtx, colonyId, 'manage_colony');
      if (!perm.ok) {
        return reply.status(perm.status).send({ error: perm.error, message: perm.message });
      }
      const body = (req.body as any) || {};
      return updateFollowedChannel({
        colonyId,
        followId,
        updates: {
          targetChannelId: body.targetChannelId,
          targetChannelName: body.targetChannelName,
          enabled: body.enabled,
        },
      });
    });

    registerDual(app, 'post', `${base}/:colonyId/followed-channels/:followId/test`, async (req, reply) => {
      const { colonyId, followId } = req.params as { colonyId: string; followId: string };
      const modCtx = await getModerationRuntimeContext(app);
      const perm = await assertColonyModerationPermission(req, modCtx, colonyId, 'manage_colony');
      if (!perm.ok) {
        return reply.status(perm.status).send({ error: perm.error, message: perm.message });
      }
      const res = await testFollowedChannel({
        colonyId,
        followId,
        actorName: (req as any).principal?.name || 'Admin',
      });
      if (!res) {
        return reply.status(404).send({ error: 'Saluran yang diikuti tidak ditemukan.' });
      }
      if (!res.ok) {
        return reply.status(res.status).send({ error: res.error, message: res.message });
      }
      return res;
    });

    registerDual(app, 'delete', `${base}/:colonyId/followed-channels/:followId`, async (req, reply) => {
      const { colonyId, followId } = req.params as { colonyId: string; followId: string };
      const modCtx = await getModerationRuntimeContext(app);
      const perm = await assertColonyModerationPermission(req, modCtx, colonyId, 'manage_colony');
      if (!perm.ok) {
        return reply.status(perm.status).send({ error: perm.error, message: perm.message });
      }
      return unfollowChannel({ colonyId, followId });
    });
  }

  const followChannelHandler = async (req: any, reply: any) => {
    const { channelId: paramSourceChannelId } = req.params as { channelId: string };
    const body = (req.body as any) || {};
    const targetColonyId = String(body.targetColonyId || body.colonyId || '');
    const targetChannelId = String(body.targetChannelId || '');
    const sourceChannelId = String(body.sourceChannelId || paramSourceChannelId || '');
    if (!targetColonyId || !targetChannelId || !sourceChannelId) {
      return reply.status(400).send({ error: 'targetColonyId, targetChannelId, and sourceChannelId are required' });
    }
    const modCtx = await getModerationRuntimeContext(app);
    const perm = await assertColonyModerationPermission(req, modCtx, targetColonyId, 'manage_colony');
    if (!perm.ok) {
      return reply.status(perm.status).send({ error: perm.error, message: perm.message });
    }
    try {
      return await followAnnouncementChannel({
        sourceChannelId,
        targetColonyId,
        targetChannelId,
        body,
        userId: perm.callerId,
        actorName: req.principal?.name || 'Admin',
      });
    } catch (err: any) {
      return reply.status(err?.statusCode || 403).send({ error: 'INVALID_FOLLOW_SOURCE', message: err?.message || 'Hanya saluran pengumuman publik yang dapat diikuti.' });
    }
  };
  registerDual(app, 'post', '/v1/channels/:channelId/follow', followChannelHandler);
  registerDual(app, 'post', '/v1/colony/channels/:channelId/follow', followChannelHandler);
}
