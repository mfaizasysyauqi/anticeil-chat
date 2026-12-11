import bcrypt from 'bcryptjs';
import type { FastifyInstance } from 'fastify';
import {
  dbQuery,
  getPersonalProjectId,
  getReqUserId,
  invalidatePrincipalCache,
  signPrincipalToken,
} from '../../../../core/infrastructure/db';
import { generateApId } from '../../../auth/data/repositories/auth.service';

export function registerUserSecurityRoutes(app: FastifyInstance, prefix: string): void {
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
