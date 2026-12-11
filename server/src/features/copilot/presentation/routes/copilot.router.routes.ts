import type { FastifyInstance } from 'fastify';
import { ensureCopilotTables } from '../../data/repositories/copilot-db';
import { registerCopilotSessionRoutes } from './copilot.router.sessions';
import { registerCopilotStateRoutes } from './copilot.router.state';
import { registerCopilotTopupRoutes } from './copilot.router.topup';
import { registerCopilotVoicesRoutes } from './copilot.router.voices';

export async function copilotRoutes(app: FastifyInstance): Promise<void> {
  void ensureCopilotTables();

  const registerCopilotPrefix = (prefix: string) => {
    registerCopilotStateRoutes(app, prefix);
    registerCopilotSessionRoutes(app, prefix);
    registerCopilotVoicesRoutes(app, prefix);
    registerCopilotTopupRoutes(app, prefix);
  };

  registerCopilotPrefix('');
  registerCopilotPrefix('/api');
}
