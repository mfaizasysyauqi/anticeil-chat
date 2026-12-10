import bcrypt from 'bcryptjs';
import type { FastifyPluginAsync } from 'fastify';
import {
  dbQuery,
  decodePrincipalFromHeader,
  getPersonalProjectId,
  getReqUserId,
  invalidatePrincipalCache,
  requireAuthUserId,
  sharedMemoryKv,
  signPrincipalToken,
} from '../../infrastructure/db';
import { ensureCoreAuthTables, generateApId } from '../auth/auth.service';
import {
  checkUsernameAvailability,
  getIdentityChangeStatus,
  updateMyDisplayName,
  updateMyUsername,
} from './identity-change.service';

function fallbackUsername(email?: string | null, id?: string): string {
  const prefix = String(email || '')
    .split('@')[0]
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '_')
    .replace(/^_+|_+$/g, '');
  return prefix || `user_${String(id || 'ap').slice(0, 6).toLowerCase()}`;
}

function normalizeUserRow(row: any): any {
  if (!row) return row;
  return {
    ...row,
    username:
      typeof row.username === 'string' && row.username.trim()
        ? row.username.trim()
        : fallbackUsername(row.email, row.id),
  };
}

async function fetchUserById(userId: string): Promise<any | null> {
  try {
    const rows = await dbQuery<any>(
      `SELECT u.id, u.created, u.updated, u.status, u."platformRole", u."platformId", u."externalId",
              ui.email, ui."firstName", ui."lastName", ui."imageUrl", ui.username, ui.verified
       FROM "user" u
       JOIN "user_identity" ui ON u."identityId" = ui.id
       WHERE u.id = $1 OR ui.id = $1
       ORDER BY CASE WHEN u.id = $1 THEN 0 ELSE 1 END
       LIMIT 1`,
      [userId]
    );
    return normalizeUserRow(rows[0] || null);
  } catch (err: any) {
    if (err?.code !== '42703') throw err;
    const rows = await dbQuery<any>(
      `SELECT u.id, u.created, u.updated, u.status, u."platformRole", u."platformId",
              ui.email, ui."firstName", ui."lastName", ui."imageUrl", ui.verified
       FROM "user" u
       JOIN "user_identity" ui ON u."identityId" = ui.id
       WHERE u.id = $1 OR ui.id = $1
       ORDER BY CASE WHEN u.id = $1 THEN 0 ELSE 1 END
       LIMIT 1`,
      [userId]
    );
    return normalizeUserRow(rows[0] || null);
  }
}

async function fetchUsersList(platformId: string | null, limit: number): Promise<any[]> {
  const buildSql = (withUsername: boolean, withPlatformOrder: boolean) => {
    const cols = withUsername
      ? `u.id, u.created, u.updated, u.status, u."platformRole", u."platformId",
         ui.email, ui."firstName", ui."lastName", ui."imageUrl", ui.username`
      : `u.id, u.created, u.updated, u.status, u."platformRole", u."platformId",
         ui.email, ui."firstName", ui."lastName", ui."imageUrl"`;
    const order = withPlatformOrder
      ? 'ORDER BY CASE WHEN u."platformId" = $1 THEN 0 ELSE 1 END, u.created DESC LIMIT $2'
      : 'ORDER BY u.created DESC LIMIT $1';
    return `SELECT ${cols} FROM "user" u JOIN "user_identity" ui ON u."identityId" = ui.id WHERE u.status != 'INACTIVE' ${order}`;
  };

  const params = platformId ? [platformId, limit] : [limit];
  try {
    const rows = await dbQuery<any>(buildSql(true, Boolean(platformId)), params);
    return rows.map(normalizeUserRow);
  } catch (err: any) {
    if (err?.code !== '42703') throw err;
    const rows = await dbQuery<any>(buildSql(false, Boolean(platformId)), params);
    return rows.map(normalizeUserRow);
  }
}

export const usersRoutes: FastifyPluginAsync = async (app) => {
  const prefixes = ['/v1/users', '/api/v1/users'];

  for (const prefix of prefixes) {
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

    app.post(`${prefix}/me/password`, async (req, reply) => {
      const userId = getReqUserId(req);
      if (!userId || userId === 'default-user') {
        return reply.status(401).send({ message: 'Unauthorized' });
      }
      const { oldPassword, currentPassword, newPassword } = ((req as any).body || {}) as Record<string, string>;
      if (!newPassword || newPassword.length < 6) {
        return reply.status(400).send({ message: 'Password baru minimal harus 6 karakter' });
      }

      const rows = await dbQuery<any>(
        `SELECT ui.id AS "identityId", ui.password
         FROM "user" u
         JOIN "user_identity" ui ON u."identityId" = ui.id
         WHERE u.id = $1 LIMIT 1`,
        [userId]
      );
      const row = rows[0];
      if (!row) {
        return reply.status(404).send({ message: 'User tidak ditemukan' });
      }

      const prevPassword = oldPassword || currentPassword;
      if (row.password?.startsWith('$2')) {
        if (!prevPassword) {
          return reply.status(400).send({ message: 'Konfirmasi password lama wajib diisi' });
        }
        const matches = await bcrypt.compare(prevPassword, row.password);
        if (!matches) {
          return reply.status(400).send({ message: 'Password lama tidak sesuai' });
        }
      }

      const hashed = await bcrypt.hash(newPassword, 10);
      const newTokenVersion = generateApId();
      await dbQuery('UPDATE "user_identity" SET password = $1, "tokenVersion" = $2, updated = NOW() WHERE id = $3', [
        hashed,
        newTokenVersion,
        row.identityId,
      ]);
      invalidatePrincipalCache(userId);
      const userRows = await dbQuery<{ platformId: string | null }>(
        'SELECT "platformId" FROM "user" WHERE id = $1 LIMIT 1',
        [userId]
      );
      const projectId = await getPersonalProjectId(userRows[0]?.platformId);
      const freshToken = signPrincipalToken({
        id: userId,
        type: 'USER',
        platform: { id: userRows[0]?.platformId || undefined },
        projectId: projectId || undefined,
        tokenVersion: newTokenVersion,
      });
      return { success: true, token: freshToken };
    });

    const updateEmailHandler = async (req: any, reply: any) => {
      const userId = getReqUserId(req);
      if (!userId || userId === 'default-user') {
        return reply.status(401).send({ message: 'Unauthorized' });
      }
      const { email, password } = (req.body || {}) as { email?: string; password?: string };
      const cleaned = (email || '').toLowerCase().trim();
      if (!cleaned || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
        return reply.status(400).send({ message: 'Format email tidak valid' });
      }

      const rows = await dbQuery<any>(
        `SELECT ui.id AS "identityId", ui.password
         FROM "user" u
         JOIN "user_identity" ui ON u."identityId" = ui.id
         WHERE u.id = $1 LIMIT 1`,
        [userId]
      );
      const row = rows[0];
      if (!row) {
        return reply.status(404).send({ message: 'User tidak ditemukan' });
      }

      if (row.password?.startsWith('$2')) {
        if (!password) {
          return reply.status(400).send({ message: 'Konfirmasi password wajib diisi untuk mengubah email' });
        }
        const matches = await bcrypt.compare(password, row.password);
        if (!matches) {
          return reply.status(400).send({ message: 'Konfirmasi password salah' });
        }
      }

      const dup = await dbQuery<{ id: string }>(
        'SELECT id FROM "user_identity" WHERE LOWER(email) = LOWER($1) AND id != $2 LIMIT 1',
        [cleaned, row.identityId]
      );
      if (dup.length > 0) {
        return reply.status(409).send({ message: 'Email sudah digunakan akun lain' });
      }

      const newTokenVersion = generateApId();
      await dbQuery('UPDATE "user_identity" SET email = $1, "tokenVersion" = $2, updated = NOW() WHERE id = $3', [
        cleaned,
        newTokenVersion,
        row.identityId,
      ]);
      invalidatePrincipalCache(userId);
      const userRows = await dbQuery<{ platformId: string | null }>(
        'SELECT "platformId" FROM "user" WHERE id = $1 LIMIT 1',
        [userId]
      );
      const projectId = await getPersonalProjectId(userRows[0]?.platformId);
      const freshToken = signPrincipalToken({
        id: userId,
        type: 'USER',
        platform: { id: userRows[0]?.platformId || undefined },
        projectId: projectId || undefined,
        tokenVersion: newTokenVersion,
      });
      return { email: cleaned, success: true, token: freshToken };
    };

    app.patch(`${prefix}/me/email`, updateEmailHandler);
    app.post(`${prefix}/me/email`, updateEmailHandler);

    app.post(`${prefix}/me/disable`, async (req, reply) => {
      const userId = getReqUserId(req);
      if (!userId || userId === 'default-user') {
        return reply.status(401).send({ message: 'Unauthorized' });
      }
      await dbQuery('UPDATE "user" SET status = $1, updated = NOW() WHERE id = $2', ['INACTIVE', userId]);
      await dbQuery(
        'UPDATE "user_identity" SET "tokenVersion" = $1 WHERE id = (SELECT "identityId" FROM "user" WHERE id = $2)',
        [generateApId(), userId]
      );
      invalidatePrincipalCache(userId);
      return { success: true };
    });

    app.delete(`${prefix}/me`, async (req, reply) => {
      const userId = getReqUserId(req);
      if (!userId || userId === 'default-user') {
        return reply.status(401).send({ message: 'Unauthorized' });
      }
      const { password } = ((req as any).body || {}) as { password?: string };
      try {
        const rows = await dbQuery<any>(
          `SELECT ui.id AS "identityId", ui.password
           FROM "user" u
           JOIN "user_identity" ui ON u."identityId" = ui.id
           WHERE u.id = $1 LIMIT 1`,
          [userId]
        );
        const row = rows?.[0];
        if (!row) {
          return reply.status(404).send({ message: 'User tidak ditemukan' });
        }
        if (row.password?.startsWith('$2')) {
          if (!password) {
            return reply.status(400).send({ message: 'Konfirmasi password wajib diisi untuk menghapus akun' });
          }
          const matches = await bcrypt.compare(password, row.password);
          if (!matches) {
            return reply.status(400).send({ message: 'Konfirmasi password salah' });
          }
        }
        await dbQuery('UPDATE "user" SET status = $1, updated = NOW() WHERE id = $2', ['INACTIVE', userId]);
        await dbQuery(
          'UPDATE "user_identity" SET "tokenVersion" = $1 WHERE id = (SELECT "identityId" FROM "user" WHERE id = $2)',
          [generateApId(), userId]
        );
        invalidatePrincipalCache(userId);
        return { success: true };
      } catch (err) {
        req.log.error({ err }, '[Users] Failed to delete account');
        return reply.status(500).send({ message: 'Gagal memproses penghapusan akun' });
      }
    });
  }
};
