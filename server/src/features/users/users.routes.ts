import bcrypt from 'bcryptjs';
import type { FastifyPluginAsync } from 'fastify';
import { dbQuery, decodePrincipalFromHeader, getReqUserId } from '../../infrastructure/db';
import { ensureCoreAuthTables, generateApId } from '../auth/auth.service';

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
        const user = await fetchUserById(userId);
        if (!user) {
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
          projectId: principal?.projectId || projId || undefined,
        };
      } catch (err: any) {
        req.log.error({ err }, '[Users] Failed to fetch /me');
        return reply.status(500).send({ message: 'Failed to load current user' });
      }
    });

    app.get(prefix, async (req) => {
      const limit = Math.min(200, Math.max(1, Number((req.query as any)?.limit || 100)));
      const principal = decodePrincipalFromHeader(req);
      const platformId = principal?.platform?.id || principal?.platformId || null;

      try {
        await ensureCoreAuthTables();
        const rows = await fetchUsersList(platformId, limit);
        return {
          data: rows,
          next: null,
          previous: null,
        };
      } catch {
        return { data: [], next: null, previous: null };
      }
    });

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
      if (prevPassword && row.password?.startsWith('$2')) {
        const matches = await bcrypt.compare(prevPassword, row.password);
        if (!matches) {
          return reply.status(400).send({ message: 'Password lama tidak sesuai' });
        }
      }

      const hashed = await bcrypt.hash(newPassword, 10);
      await dbQuery('UPDATE "user_identity" SET password = $1, updated = NOW() WHERE id = $2', [
        hashed,
        row.identityId,
      ]);
      return { success: true };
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

      if (password && row.password?.startsWith('$2')) {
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

      await dbQuery('UPDATE "user_identity" SET email = $1, updated = NOW() WHERE id = $2', [
        cleaned,
        row.identityId,
      ]);
      return { email: cleaned, success: true };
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
      return { success: true };
    });

    app.delete(`${prefix}/me`, async (req, reply) => {
      const userId = getReqUserId(req);
      if (!userId || userId === 'default-user') {
        return reply.status(401).send({ message: 'Unauthorized' });
      }
      await dbQuery('UPDATE "user" SET status = $1, updated = NOW() WHERE id = $2', ['INACTIVE', userId]);
      await dbQuery(
        'UPDATE "user_identity" SET "tokenVersion" = $1 WHERE id = (SELECT "identityId" FROM "user" WHERE id = $2)',
        [generateApId(), userId]
      );
      return { success: true };
    });
  }
};
