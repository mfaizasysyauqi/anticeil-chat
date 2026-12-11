import type { FastifyInstance } from 'fastify';
import { registerMessageEditRoutes } from './community-extras.messages.edit';
import { registerMessagePollRoutes } from './community-extras.messages.poll';
import { registerMessageReportRoutes } from './community-extras.messages.report';
import { registerMessageWebhookRoutes } from './community-extras.messages.webhooks';

export function registerMessageRoutes(app: FastifyInstance) {
  registerMessageEditRoutes(app);
  registerMessageReportRoutes(app);
  registerMessagePollRoutes(app);
  registerMessageWebhookRoutes(app);
}
