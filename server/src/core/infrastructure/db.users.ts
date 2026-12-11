import { dbQuery } from './db.pool';

export async function getPersonalProjectId(platformId?: string | null): Promise<string | null> {
  const clean = String(platformId || '').trim();
  if (!clean) return null;
  try {
    const rows = await dbQuery<{ id: string }>(
      'SELECT id FROM "project" WHERE "platformId" = $1 AND deleted IS NULL ORDER BY created ASC LIMIT 1',
      [clean]
    );
    return rows[0]?.id || null;
  } catch {
    return null;
  }
}

export async function getDbUserProfile(userId: string): Promise<{ name?: string; email?: string } | null> {
  if (!userId || userId === 'me' || userId === 'default-user') return null;
  try {
    const rows = await dbQuery<any>(
      `SELECT ui."firstName", ui."lastName", ui.email
       FROM "user" u
       LEFT JOIN "user_identity" ui ON u."identityId" = ui.id
       WHERE u.id = $1 OR ui.id = $1 OR LOWER(ui.email) = LOWER($1)
       LIMIT 1`,
      [userId]
    );
    const r = rows[0];
    if (!r) return null;
    const name = `${r.firstName || ''} ${r.lastName || ''}`.trim();
    return {
      name: name || undefined,
      email: r.email || undefined,
    };
  } catch {
    return null;
  }
}
