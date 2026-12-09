import type { FastifyPluginAsync } from 'fastify';
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { setupCommunityApi } = require('./community.engine');

export const communityRoutes: FastifyPluginAsync = async (app) => {
  await setupCommunityApi(app);
};
