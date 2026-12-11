import { dbQuery } from '../../../../core/infrastructure/db';

function fallbackUsername(email?: string | null, id?: string): string {
  const prefix = String(email || '')
    .split('@')[0]
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '_')
    .replace(/^_+|_+$/g, '');
  return prefix || `user_${String(id || 'ap').slice(0, 6).toLowerCase()}`;
}

export function normalizeUserRow(row: any): any {
  if (!row) return row;
  return {
    ...row,
    username:
      typeof row.username === 'string' && row.username.trim()
        ? row.username.trim()
        : fallbackUsername(row.email, row.id),
  };
}

export async function fetchUserById(userId: string): Promise<any | null> {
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

export async function fetchUsersList(platformId: string | null, limit: number): Promise<any[]> {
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
