import type { FastifyPluginAsync } from 'fastify';
import { getReqUserId } from '../../../../core/infrastructure/db';
import { getUserPrivacyAndActivitySettings } from '../../../users/data/repositories/permissions.service';
import {
  getUserBadgesSummary,
  markBadgesSeen,
  recordBadgeTelemetry,
  updateBadgePreferences,
} from '../../data/repositories/badges.service';

export const badgesRoutes: FastifyPluginAsync = async (app) => {
  const prefixes = ['/v1/users', '/api/v1/users'];

  for (const prefix of prefixes) {
    app.get(`${prefix}/me/badges`, async (req, reply) => {
      const userId = getReqUserId(req);
      if (!userId || userId === 'default-user' || userId === 'me') {
        return reply.status(401).send({ message: 'Unauthorized' });
      }
      try {
        const summary = await getUserBadgesSummary(userId);
        return reply.send(summary);
      } catch (err) {
        req.log.error({ err }, '[Badges] Failed to load /me/badges');
        return reply.status(500).send({ message: 'Failed to load badges' });
      }
    });

    app.get(`${prefix}/:userId/badges`, async (req, reply) => {
      const { userId: paramUserId } = req.params as { userId: string };
      const authUserId = getReqUserId(req);
      const targetUserId = paramUserId === 'me' ? authUserId : paramUserId;
      if (!targetUserId || targetUserId === 'default-user' || targetUserId === 'me') {
        return reply.status(401).send({ message: 'Unauthorized' });
      }
      try {
        const summary = await getUserBadgesSummary(targetUserId);
        // For non-self viewers, strip personal unseen state while keeping earned badges & layout
        if (targetUserId !== authUserId) {
          return reply.send({
            ...summary,
            unseenCount: 0,
            badges: summary.badges.map((b) => ({ ...b, isUnseen: false })),
          });
        }
        return reply.send(summary);
      } catch (err) {
        req.log.error({ err }, '[Badges] Failed to load /:userId/badges');
        return reply.status(500).send({ message: 'Failed to load badges' });
      }
    });

    app.put(`${prefix}/me/badges/preferences`, async (req, reply) => {
      const userId = getReqUserId(req);
      if (!userId || userId === 'default-user' || userId === 'me') {
        return reply.status(401).send({ message: 'Unauthorized' });
      }
      const body = ((req as any).body || {}) as {
        hiddenBadges?: string[];
        badgeOrder?: string[];
      };
      try {
        const summary = await updateBadgePreferences(userId, body);
        return reply.send({ success: true, ...summary });
      } catch (err) {
        req.log.error({ err }, '[Badges] Failed to update preferences');
        return reply.status(500).send({ message: 'Failed to update badge preferences' });
      }
    });

    app.post(`${prefix}/me/badges/seen`, async (req, reply) => {
      const userId = getReqUserId(req);
      if (!userId || userId === 'default-user' || userId === 'me') {
        return reply.status(401).send({ message: 'Unauthorized' });
      }
      const body = ((req as any).body || {}) as { badgeIds?: string[] };
      const keys = Array.isArray(body.badgeIds) ? body.badgeIds : [];
      try {
        const summary = await markBadgesSeen(userId, keys);
        return reply.send({ success: true, ...summary });
      } catch (err) {
        req.log.error({ err }, '[Badges] Failed to mark badges seen');
        return reply.status(500).send({ message: 'Failed to mark badges as seen' });
      }
    });

    app.post(`${prefix}/me/badges/telemetry`, async (req, reply) => {
      const userId = getReqUserId(req);
      if (!userId || userId === 'default-user' || userId === 'me') {
        return reply.status(401).send({ message: 'Unauthorized' });
      }
      const body = ((req as any).body || {}) as {
        kind?: 'game' | 'stream';
        deltaSeconds?: number;
        gameName?: string;
        appId?: string;
      };
      const kind = body.kind === 'stream' ? 'stream' : 'game';
      try {
        const { privacy } = await getUserPrivacyAndActivitySettings(userId);
        if (privacy.useDataForImprovement === false) {
          const summary = await getUserBadgesSummary(userId);
          return reply.send({
            success: true,
            skipped: true,
            reason: 'useDataForImprovement_disabled',
            ...summary,
          });
        }
        const summary = await recordBadgeTelemetry(userId, {
          kind,
          deltaSeconds: body.deltaSeconds,
          gameName: body.gameName,
          appId: body.appId,
        });
        return reply.send({ success: true, ...summary });
      } catch (err) {
        req.log.error({ err }, '[Badges] Failed to record telemetry');
        return reply.status(500).send({ message: 'Failed to record badge telemetry' });
      }
    });
  }
};
