import type { FastifyPluginAsync } from 'fastify';
import { registerAccountRoutes } from './community-extras.account.routes';
import { registerAiAtlasRoutes } from './community-extras.ai-atlas.routes';
import { registerCommandRoutes } from './community-extras.commands.routes';
import { registerFollowedChannelsRoutes } from './community-extras.followed-channels.routes';
import { registerGiftBillingRoutes } from './community-extras.gift-billing.routes';
import { registerInviteRoutes } from './community-extras.invites.routes';
import { registerMessageRoutes } from './community-extras.messages.routes';
import { registerShopActivityRoutes } from './community-extras.shop-games.routes';
import { registerThreadsStageRoutes } from './community-extras.threads-stage.routes';
import { registerWidgetRoutes } from './community-extras.widget.routes';
import { registerWorkspaceRoutes } from './community-extras.workspace.routes';

export const communityExtrasRoutes: FastifyPluginAsync = async (app) => {
  registerInviteRoutes(app);
  registerMessageRoutes(app);
  registerThreadsStageRoutes(app);
  registerShopActivityRoutes(app);
  registerFollowedChannelsRoutes(app);
  registerWidgetRoutes(app);
  registerAccountRoutes(app);
  registerWorkspaceRoutes(app);
  registerCommandRoutes(app);
  registerAiAtlasRoutes(app);
  registerGiftBillingRoutes(app);
};
