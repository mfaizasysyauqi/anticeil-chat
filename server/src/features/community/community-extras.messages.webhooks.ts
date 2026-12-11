import type { FastifyInstance } from 'fastify';
import { registerDual } from './community-extras.shared';
import { assertColonyModerationPermission, getModerationRuntimeContext } from './moderation.service';
import { regenerateWebhookToken, updateColonyWebhook } from './integrations.service';

export function registerMessageWebhookRoutes(app: FastifyInstance): void {
  for (const whBase of ['/v1/colonies', '/v1/colony/colonies', '/v1/hubs', '/v1/colony/hubs']) {
    registerDual(app, 'put', `${whBase}/:colonyId/webhooks/:webhookId`, async (req, reply) => {
      const { colonyId, webhookId } = req.params as { colonyId: string; webhookId: string };
      const modCtx = await getModerationRuntimeContext(app);
      const perm = await assertColonyModerationPermission(req, modCtx, colonyId, 'manage_colony');
      if (!perm.ok) {
        return reply.status(perm.status).send({ error: perm.error, message: perm.message });
      }
      const body = (req.body as any) || {};
      const actorName = (req as any).principal?.name || 'Admin';
      const updated = await updateColonyWebhook({
        colonyId,
        webhookId,
        updates: {
          name: body.name,
          channelId: body.channelId,
          avatarUrl: body.avatarUrl,
          enabled: body.enabled,
        },
        actorName,
      });
      if (!updated) {
        return reply.status(404).send({ error: 'Webhook tidak ditemukan.' });
      }
      return updated;
    });

    registerDual(app, 'post', `${whBase}/:colonyId/webhooks/:webhookId/regenerate-token`, async (req, reply) => {
      const { colonyId, webhookId } = req.params as { colonyId: string; webhookId: string };
      const modCtx = await getModerationRuntimeContext(app);
      const perm = await assertColonyModerationPermission(req, modCtx, colonyId, 'manage_colony');
      if (!perm.ok) {
        return reply.status(perm.status).send({ error: perm.error, message: perm.message });
      }
      const actorName = (req as any).principal?.name || 'Admin';
      const updated = await regenerateWebhookToken({ colonyId, webhookId, actorName });
      if (!updated) {
        return reply.status(404).send({ error: 'Webhook tidak ditemukan.' });
      }
      return updated;
    });
  }
}
