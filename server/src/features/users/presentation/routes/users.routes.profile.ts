import type { FastifyInstance } from 'fastify';
import {
  dbQuery,
  decodePrincipalFromHeader,
  getReqUserId,
  requireAuthUserId,
  sharedMemoryKv,
} from '../../../../core/infrastructure/db';
import { ensureCoreAuthTables } from '../../../auth/data/repositories/auth.service';
import { getIdentityChangeStatus } from '../../data/repositories/identity-change.service';
import { fetchUserById, fetchUsersList } from './users.routes.data';

export function registerUserProfileRoutes(app: FastifyInstance, prefix: string): void {
  app.get(`${prefix}/me`, async (req, reply) => {
    const principal = decodePrincipalFromHeader(req);
    const userId = principal?.id || getReqUserId(req);
    if (!userId || userId === 'default-user') {
      return reply.status(401).send({ message: 'Unauthorized' });
    }

    try {
      await ensureCoreAuthTables();
      let user: any = null;
      try {
        user = await fetchUserById(userId);
      } catch {}
      const identityStatus = await getIdentityChangeStatus(userId);
      if (!user) {
        if (principal?.id) {
          return {
            id: userId,
            email: principal.email || null,
            name: identityStatus.displayName,
            ...identityStatus,
          };
        }
        return reply.status(404).send({ message: 'User not found' });
      }

      let projId: string | undefined;
      if (user.platformId) {
        try {
          const projRows = await dbQuery<{ id: string }>(
            'SELECT id FROM "project" WHERE "platformId" = $1 AND deleted IS NULL ORDER BY created ASC LIMIT 1',
            [user.platformId]
          );
          projId = projRows[0]?.id;
        } catch {}
      }

      return {
        ...user,
        ...identityStatus,
        projectId: principal?.projectId || projId || undefined,
      };
    } catch (err: any) {
      req.log.error({ err }, '[Users] Failed to fetch /me');
      return reply.status(500).send({ message: 'Failed to load current user' });
    }
  });

  app.get(prefix, async (req, reply) => {
    const callerId = requireAuthUserId(req, reply);
    if (!callerId) return;
    const limit = Math.min(200, Math.max(1, Number((req.query as any)?.limit || 100)));
    const principal = decodePrincipalFromHeader(req);
    const platformId = principal?.platform?.id || principal?.platformId || null;

    try {
      await ensureCoreAuthTables();
      const rows = await fetchUsersList(platformId, limit);
      if (rows.length > 0) {
        const sanitized = rows.map((row: any) => {
          if (row?.id === callerId) return row;
          const { email: _omittedEmail, ...rest } = row || {};
          return rest;
        });
        return {
          data: sanitized,
          next: null,
          previous: null,
        };
      }
    } catch {}

    const kvUsers: any[] = [];
    for (const [key, val] of sharedMemoryKv.entries()) {
      if (!key.startsWith('user_profile_kv_')) continue;
      const uid = key.replace('user_profile_kv_', '');
      const prof = (val && typeof val === 'object' ? val : {}) as any;
      const idMeta = (sharedMemoryKv.get(`identity_meta_kv_${uid}`) || {}) as any;
      const displayName = idMeta.displayName || prof.displayName || prof.name || uid;
      const [firstName, ...rest] = String(displayName).split(' ');
      kvUsers.push({
        id: uid,
        status: prof.accountStatus || 'ACTIVE',
        firstName: firstName || uid,
        lastName: rest.join(' '),
        username: idMeta.username || prof.username || uid,
        imageUrl: prof.avatarUrl || null,
        ...(uid === callerId ? { email: prof.email || '' } : {}),
      });
      if (kvUsers.length >= limit) break;
    }
    return { data: kvUsers, next: null, previous: null };
  });
}
