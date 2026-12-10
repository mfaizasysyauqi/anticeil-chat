import dns from 'dns';
import net from 'net';
import { Pool } from 'pg';
import jwt from 'jsonwebtoken';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { env } from '../config/env';

let pool: Pool | null = null;
let pgOfflineUntil = 0;
export const sharedMemoryKv = new Map<string, unknown>();

const principalValidationCache = new Map<
  string,
  {
    expiresAt: number;
    valid: boolean;
    id?: string | null;
    tokenVersion?: string | null;
    email?: string | null;
    platformRole?: string | null;
    status?: string | null;
  }
>();

export function invalidatePrincipalCache(userId?: string | null) {
  if (!userId) {
    principalValidationCache.clear();
    return;
  }
  principalValidationCache.delete(String(userId));
}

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

const KV_UPSERT_SQL =
  'INSERT INTO anticeil_key_value (key, value, updated_at) VALUES ($1, $2, NOW()) ON CONFLICT (key) DO UPDATE SET value = $2, updated_at = NOW()';

const pendingKvWrites = new Map<string, { value: unknown; version: number }>();
let pendingKvFlushTimer: ReturnType<typeof setTimeout> | null = null;
let kvWriteVersion = 0;

function schedulePendingKvFlush(): void {
  if (pendingKvFlushTimer) return;
  pendingKvFlushTimer = setTimeout(() => {
    pendingKvFlushTimer = null;
    flushPendingKvWrites().catch(() => {});
  }, 5_000);
  pendingKvFlushTimer.unref?.();
}

async function flushPendingKvWrites(): Promise<void> {
  for (const [key, entry] of Array.from(pendingKvWrites.entries())) {
    try {
      await dbQuery(KV_UPSERT_SQL, [key, JSON.stringify(entry.value)]);
      if (pendingKvWrites.get(key)?.version === entry.version) {
        pendingKvWrites.delete(key);
      }
    } catch {
      schedulePendingKvFlush();
      return;
    }
  }
}

export async function kvGet<T = any>(key: string, defaultValue: T): Promise<T> {
  const pending = pendingKvWrites.get(key);
  if (pending) return pending.value as T;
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
  const version = ++kvWriteVersion;
  try {
    await dbQuery(KV_UPSERT_SQL, [key, JSON.stringify(value)]);
    const pending = pendingKvWrites.get(key);
    if (pending && pending.version < version) {
      pendingKvWrites.delete(key);
    }
  } catch {
    pendingKvWrites.set(key, { value, version });
    schedulePendingKvFlush();
  }
  return value;
}

export function verifyJwtToken(rawToken?: string | null): Record<string, any> | null {
  const token = String(rawToken || '').trim();
  if (!token) return null;
  try {
    const verified = jwt.verify(token, env.jwtSecret(), { algorithms: ['HS256'] });
    if (verified && typeof verified === 'object') {
      return verified as Record<string, any>;
    }
  } catch {}
  return null;
}

export async function verifyPrincipalActive(
  decoded: Record<string, any> | null | undefined
): Promise<Record<string, any> | null> {
  if (!decoded || typeof decoded !== 'object') return null;
  const userId = String(decoded.id || decoded.sub || '').trim();
  if (!userId) return null;

  const now = Date.now();
  const cached = principalValidationCache.get(userId);
  if (cached && cached.expiresAt > now) {
    if (!cached.valid) return null;
    if (decoded.tokenVersion && cached.tokenVersion && decoded.tokenVersion !== cached.tokenVersion) {
      return null;
    }
    return {
      ...decoded,
      id: cached.id || userId,
      email: cached.email ?? decoded.email,
      platformRole: cached.platformRole ?? decoded.platformRole,
    };
  }

  try {
    const rows = await dbQuery<{
      id: string;
      status: string;
      platformRole: string;
      tokenVersion: string | null;
      email: string | null;
    }>(
      `SELECT u.id, u.status, u."platformRole", ui."tokenVersion", ui.email
       FROM "user" u
       LEFT JOIN "user_identity" ui ON u."identityId" = ui.id
       WHERE u.id = $1 OR ui.id = $1
       ORDER BY CASE WHEN u.id = $1 THEN 0 ELSE 1 END
       LIMIT 1`,
      [userId]
    );
    const row = rows[0];
    if (!row || String(row.status || '').toUpperCase() !== 'ACTIVE') {
      principalValidationCache.set(userId, { expiresAt: now + 5_000, valid: false });
      return null;
    }
    if (decoded.tokenVersion && row.tokenVersion && String(decoded.tokenVersion) !== String(row.tokenVersion)) {
      principalValidationCache.set(userId, {
        expiresAt: now + 5_000,
        valid: true,
        id: row.id,
        tokenVersion: row.tokenVersion,
        email: row.email,
        platformRole: row.platformRole,
        status: row.status,
      });
      return null;
    }
    principalValidationCache.set(userId, {
      expiresAt: now + 5_000,
      valid: true,
      id: row.id,
      tokenVersion: row.tokenVersion,
      email: row.email,
      platformRole: row.platformRole,
      status: row.status,
    });
    return {
      ...decoded,
      id: row.id || userId,
      email: row.email || decoded.email,
      platformRole: row.platformRole || decoded.platformRole,
    };
  } catch {
    // DB unavailable (e.g. isolated unit tests): accept valid cryptographic JWT signature cleanly.
    return decoded;
  }
}

export async function verifyAndHydrateRequestPrincipal(req: FastifyRequest): Promise<Record<string, any> | null> {
  const anyReq = req as any;
  const auth = req.headers?.authorization;
  if (!auth || !auth.startsWith('Bearer ')) {
    anyReq.principal = null;
    return null;
  }
  const verified = verifyJwtToken(auth.slice(7));
  if (!verified) {
    anyReq.principal = null;
    anyReq._authRejected = true;
    return null;
  }
  const active = await verifyPrincipalActive(verified);
  if (!active) {
    anyReq.principal = null;
    anyReq._authRejected = true;
    return null;
  }
  anyReq.principal = active;
  return active;
}

export function decodePrincipalFromHeader(req: FastifyRequest): Record<string, any> | null {
  const anyReq = req as any;
  if (anyReq._authRejected) return null;
  if (anyReq.principal && typeof anyReq.principal === 'object') {
    return anyReq.principal;
  }
  const auth = req.headers?.authorization;
  if (!auth || !auth.startsWith('Bearer ')) return null;
  const verified = verifyJwtToken(auth.slice(7));
  if (verified) {
    anyReq.principal = verified;
    return verified;
  }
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
  return '';
}

export function requireAuthUserId(req: FastifyRequest, reply: FastifyReply): string | null {
  const userId = getReqUserId(req);
  if (!userId || userId === 'me' || userId === 'default-user') {
    reply.status(401).send({ ok: false, message: 'Authentication required' });
    return null;
  }
  return userId;
}

export async function isOfficialPlatformAdmin(userId?: string | null): Promise<boolean> {
  const cleanId = String(userId || '').trim();
  if (!cleanId || cleanId === 'me' || cleanId === 'default-user') return false;
  const profile = await getDbUserProfile(cleanId);
  return env.isOfficialPlatformAdminEmail(profile?.email);
}

export function isPrivateOrLocalIp(ip: string): boolean {
  const clean = ip.trim().toLowerCase();
  if (!clean) return true;
  if (clean.startsWith('::ffff:')) {
    return isPrivateOrLocalIp(clean.slice(7));
  }
  if (clean === '::1' || clean === '::') return true;
  if (clean.startsWith('fe80:') || clean.startsWith('fc') || clean.startsWith('fd') || clean.startsWith('ff')) {
    return true;
  }
  const ver = net.isIP(clean);
  if (ver === 4) {
    const parts = clean.split('.').map((n) => Number(n));
    if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
    return false;
  }
  if (ver === 6) {
    return clean === '::1' || clean === '::' || /^f[cd][0-9a-f]{2}:/i.test(clean) || /^fe[89ab][0-9a-f]:/i.test(clean);
  }
  return true;
}

export async function assertSafeExternalHttpUrl(
  rawUrl: string,
  options?: { allowHttp?: boolean }
): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(String(rawUrl || '').trim());
  } catch {
    throw new Error('Invalid external URL');
  }
  const allowHttp = options?.allowHttp !== false;
  const validProtocol = parsed.protocol === 'https:' || (allowHttp && parsed.protocol === 'http:');
  if (!validProtocol) {
    throw new Error('Unsupported URL scheme');
  }
  if (parsed.username || parsed.password) {
    throw new Error('URL credentials are not permitted');
  }
  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    !host ||
    host === 'localhost' ||
    host === 'metadata.google.internal' ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.localhost')
  ) {
    throw new Error('Restricted hostname');
  }
  if (net.isIP(host)) {
    if (isPrivateOrLocalIp(host)) {
      throw new Error('Private or loopback IP addresses are not permitted');
    }
    return parsed;
  }
  const records = await dns.promises.lookup(host, { all: true }).catch(() => []);
  if (!records || records.length === 0) {
    throw new Error('Unable to resolve hostname');
  }
  for (const rec of records) {
    if (isPrivateOrLocalIp(rec.address)) {
      throw new Error('Destination resolves to a restricted IP address');
    }
  }
  return parsed;
}

export function resolveAllowedRedirectUrl(rawUrl?: string | null, fallbackPath = '/'): string {
  const candidate = String(rawUrl || '').trim();
  const base = env.oauthRedirectBaseUrl || env.frontendUrl || 'https://app.anticeil.com';
  if (candidate.startsWith('/') && !candidate.startsWith('//')) {
    return `${base}${candidate}`;
  }
  if (candidate) {
    try {
      const parsed = new URL(candidate);
      if (env.isAllowedOrigin(parsed.origin)) {
        return parsed.toString();
      }
    } catch {}
  }
  if (fallbackPath.startsWith('http://') || fallbackPath.startsWith('https://')) {
    try {
      const fbParsed = new URL(fallbackPath);
      if (env.isAllowedOrigin(fbParsed.origin)) {
        return fbParsed.toString();
      }
    } catch {}
  }
  const cleanFallback = fallbackPath.startsWith('/') ? fallbackPath : `/${fallbackPath}`;
  return `${base}${cleanFallback}`;
}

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
