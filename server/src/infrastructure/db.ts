import { Pool } from 'pg';
import jwt from 'jsonwebtoken';
import type { FastifyRequest } from 'fastify';
import { env } from '../config/env';

let pool: Pool | null = null;
let pgOfflineUntil = 0;
export const sharedMemoryKv = new Map<string, unknown>();

export function getPool(): Pool {
  if (!pool) {
    pool = env.postgres.connectionString
      ? new Pool({ connectionString: env.postgres.connectionString, connectionTimeoutMillis: 3000 })
      : new Pool({
          host: env.postgres.host,
          port: env.postgres.port,
          database: env.postgres.database,
          user: env.postgres.user,
          password: env.postgres.password,
          connectionTimeoutMillis: 3000,
        });
  }
  return pool;
}

export async function dbQuery<T = any>(sql: string, params: any[] = []): Promise<T[]> {
  if (Date.now() < pgOfflineUntil) {
    throw new Error('Postgres temporarily unreachable');
  }
  try {
    const res = await getPool().query(sql, params);
    return (res.rows || []) as T[];
  } catch (err: any) {
    const code = String(err?.code || '');
    if (code === 'ENOTFOUND' || code === 'ECONNREFUSED' || code === 'EAI_AGAIN' || code === 'ENETUNREACH') {
      pgOfflineUntil = Date.now() + 30_000;
    }
    throw err;
  }
}

export function getDbAdapter() {
  return {
    query: dbQuery,
  };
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
  return sharedMemoryKv.has(key) ? (sharedMemoryKv.get(key) as T) : defaultValue;
}

export async function kvSet<T = any>(key: string, value: T): Promise<T> {
  sharedMemoryKv.set(key, value);
  try {
    await dbQuery(
      'INSERT INTO anticeil_key_value (key, value, updated_at) VALUES ($1, $2, NOW()) ON CONFLICT (key) DO UPDATE SET value = $2, updated_at = NOW()',
      [key, JSON.stringify(value)]
    );
  } catch {}
  return value;
}

export function decodePrincipalFromHeader(req: FastifyRequest): Record<string, any> | null {
  const anyReq = req as any;
  if (anyReq.principal && typeof anyReq.principal === 'object') {
    return anyReq.principal;
  }
  const auth = req.headers?.authorization;
  if (!auth || !auth.startsWith('Bearer ')) return null;
  const rawToken = auth.slice(7).trim();
  if (!rawToken) return null;

  try {
    const verified = jwt.verify(rawToken, env.jwtSecret(), { algorithms: ['HS256'] });
    if (verified && typeof verified === 'object') {
      anyReq.principal = verified;
      return verified as Record<string, any>;
    }
  } catch {}

  try {
    const decoded = jwt.decode(rawToken);
    if (decoded && typeof decoded === 'object') {
      return decoded as Record<string, any>;
    }
  } catch {}
  return null;
}

export function signPrincipalToken(
  payload: Record<string, unknown>,
  expiresInSeconds = 7 * 24 * 3600
): string {
  return jwt.sign(payload, env.jwtSecret(), {
    algorithm: 'HS256',
    keyid: '1',
    issuer: 'activepieces',
    expiresIn: expiresInSeconds,
  });
}

export function getReqUserId(req: FastifyRequest): string {
  const principal = decodePrincipalFromHeader(req);
  if (principal?.id || principal?.sub) {
    return String(principal.id || principal.sub);
  }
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
