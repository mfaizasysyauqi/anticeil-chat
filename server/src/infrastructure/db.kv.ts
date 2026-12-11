import { dbQuery } from './db.pool';

export const sharedMemoryKv = new Map<string, unknown>();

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
