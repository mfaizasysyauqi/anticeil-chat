import { Pool } from 'pg';
import { env } from '../config/env';

let pool: Pool | null = null;
let pgOfflineUntil = 0;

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
