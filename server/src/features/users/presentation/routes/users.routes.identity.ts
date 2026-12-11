import type { FastifyInstance } from 'fastify';
import { getReqUserId } from '../../../../core/infrastructure/db';
import {
  checkUsernameAvailability,
  updateMyDisplayName,
  updateMyUsername,
} from '../../data/repositories/identity-change.service';

export function registerUserIdentityRoutes(app: FastifyInstance, prefix: string): void {
  app.get(`${prefix}/username-availability`, async (req, reply) => {
    const userId = getReqUserId(req);
    const caller = userId && userId !== 'default-user' ? userId : undefined;
    const usernameParam = String((req.query as any)?.username || '');
    return checkUsernameAvailability(usernameParam, caller);
  });

  const updateUsernameHandler = async (req: any, reply: any) => {
    const userId = getReqUserId(req);
    if (!userId || userId === 'default-user') {
      return reply.status(401).send({ message: 'Unauthorized' });
    }
    const body = (req.body || {}) as { username?: string };
    const res = await updateMyUsername(userId, body.username || '');
    if (!res.ok) {
      return reply.status(res.status).send({
        error: res.error,
        message: res.message,
        cooldownEndsAt: res.cooldownEndsAt || null,
      });
    }
    return {
      success: true,
      unchanged: Boolean(res.unchanged),
      reverted: Boolean(res.reverted),
      ...res.status,
    };
  };

  app.patch(`${prefix}/me/username`, updateUsernameHandler);
  app.post(`${prefix}/me/username`, updateUsernameHandler);

  const updateDisplayNameHandler = async (req: any, reply: any) => {
    const userId = getReqUserId(req);
    if (!userId || userId === 'default-user') {
      return reply.status(401).send({ message: 'Unauthorized' });
    }
    const body = (req.body || {}) as { displayName?: string; name?: string; firstName?: string; lastName?: string };
    const combined =
      body.displayName ??
      body.name ??
      [body.firstName, body.lastName].filter(Boolean).join(' ').trim();
    const res = await updateMyDisplayName(userId, combined || '');
    if (!res.ok) {
      return reply.status(res.status).send({
        error: res.error,
        message: res.message,
        cooldownEndsAt: res.cooldownEndsAt || null,
      });
    }
    return {
      success: true,
      unchanged: Boolean(res.unchanged),
      reverted: Boolean(res.reverted),
      ...res.status,
    };
  };

  app.patch(`${prefix}/me/display-name`, updateDisplayNameHandler);
  app.post(`${prefix}/me/display-name`, updateDisplayNameHandler);
}
