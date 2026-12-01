import { Pool } from 'pg';
import type { FastifyRequest } from 'fastify';
import { env } from '../config/env';

let pool: Pool | null = null;
const memoryKv = new Map<string, unknown>();

export function getPool(): Pool {
  if (!pool) {
    pool = env.postgres.connectionString
      ? new Pool({ connectionString: env.postgres.connectionString })
      : new Pool({
          host: env.postgres.host,
          port: env.postgres.port,
          database: env.postgres.database,
          user: env.postgres.user,
          password: env.postgres.password,
        });
  }
  return pool;
}

export async function dbQuery<T = any>(sql: string, params: any[] = []): Promise<T[]> {
  const res = await getPool().query(sql, params);
  return (res.rows || []) as T[];
}

export async function kvGet<T = any>(key: string, defaultValue: T): Promise<T> {
  try {
    const rows = await dbQuery<{ value: any }>(
      'SELECT value FROM anticeil_key_value WHERE key = $1 LIMIT 1',
      [key]
    );
    if (rows[0]?.value !== undefined && rows[0]?.value !== null) {
      return (typeof rows[0].value === 'string' ? JSON.parse(rows[0].value) : rows[0].value) as T;
    }
  } catch {}
  return memoryKv.has(key) ? (memoryKv.get(key) as T) : defaultValue;
}

export async function kvSet<T = any>(key: string, value: T): Promise<T> {
  memoryKv.set(key, value);
  try {
    await dbQuery(
      'INSERT INTO anticeil_key_value (key, value, updated_at) VALUES ($1, $2, NOW()) ON CONFLICT (key) DO UPDATE SET value = $2, updated_at = NOW()',
      [key, JSON.stringify(value)]
    );
  } catch {}
  return value;
}

export function getReqUserId(req: FastifyRequest): string {
  const anyReq = req as any;
  if (anyReq.principal?.id) return String(anyReq.principal.id);
  try {
    const auth = req.headers?.authorization;
    if (auth && auth.startsWith('Bearer ')) {
      const parts = auth.substring(7).split('.');
      if (parts.length === 3) {
        const payload = JSON.parse(Buffer.from(parts[1], 'base64').toString('utf8'));
        if (payload && (payload.id || payload.sub)) {
          return String(payload.id || payload.sub);
        }
      }
    }
  } catch {}
  const headerId = req.headers?.['x-user-id'];
  if (headerId) return String(headerId);
  return 'default-user';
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
