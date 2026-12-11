import type { FastifyPluginAsync } from 'fastify';
import { registerUserIdentityRoutes } from './users.routes.identity';
import { registerUserProfileRoutes } from './users.routes.profile';
import { registerUserSecurityRoutes } from './users.routes.security';

export const usersRoutes: FastifyPluginAsync = async (app) => {
  const prefixes = ['/v1/users', '/api/v1/users'];

  for (const prefix of prefixes) {
    registerUserProfileRoutes(app, prefix);
    registerUserIdentityRoutes(app, prefix);
    registerUserSecurityRoutes(app, prefix);
  }
};
