const DB_NAME = 'anticeil-offline-v1';
const DB_VERSION = 3;
const MESSAGES_STORE = 'messages';
const OUTBOX_STORE = 'outbox';
const META_STORE = 'meta';
const CHANNEL_INDEX = 'channelId';
const SAVED_INDEX = 'savedAt';
const MAX_MESSAGES_PER_CHANNEL = 200;
const MAX_TOTAL_MESSAGES = 6000;
const PRUNE_TARGET = 5000;

interface OfflineMessageRow {
  id: string;
  channelId: string;
  createdAt: string;
  payload: unknown;
  savedAt: number;
}

export interface OutboxMessage<Payload = unknown> {
  id: string;
  channelId: string;
  payload: Payload;
  createdAt: number;
  op?: 'send' | 'edit' | 'delete';
  targetId?: string;
  failed?: boolean;
  error?: string;
}

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB tidak tersedia'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(MESSAGES_STORE)) {
        const store = db.createObjectStore(MESSAGES_STORE, { keyPath: 'id' });
        store.createIndex(CHANNEL_INDEX, 'channelId');
        store.createIndex(SAVED_INDEX, 'savedAt');
      }
      if (!db.objectStoreNames.contains(OUTBOX_STORE)) {
        db.createObjectStore(OUTBOX_STORE, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(META_STORE)) {
        db.createObjectStore(META_STORE, { keyPath: 'key' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  }).catch((error) => {
    dbPromise = null;
    throw error;
  });

  return dbPromise;
}

function readStringField(source: unknown, field: string): string {
  if (typeof source !== 'object' || source === null || !(field in source)) return '';
  const value = (source as Record<string, unknown>)[field];
  return typeof value === 'string' ? value : '';
}

export async function mirrorChannelMessages(channelId: string, messages: unknown[]): Promise<void> {
  if (!channelId || !Array.isArray(messages) || messages.length === 0) return;

  try {
    const db = await openDb();
    const trimmed = messages.slice(-MAX_MESSAGES_PER_CHANNEL);
    const savedAt = Date.now();

    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(MESSAGES_STORE, 'readwrite');
      const store = tx.objectStore(MESSAGES_STORE);

      for (const message of trimmed) {
        const id = readStringField(message, 'id');
        if (!id) continue;

        const row: OfflineMessageRow = {
          id,
          channelId,
          createdAt: readStringField(message, 'createdAt'),
          payload: message,
          savedAt,
        };

        store.put(row);
      }

      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });

    await prune(db);
  } catch {}
}

export async function readCachedChannelMessages<T>(
  channelId: string,
  limit = 100,
): Promise<T[]> {
  if (!channelId) return [];

  try {
    const db = await openDb();

    return await new Promise<T[]>((resolve) => {
      const tx = db.transaction(MESSAGES_STORE, 'readonly');
      const index = tx.objectStore(MESSAGES_STORE).index(CHANNEL_INDEX);
      const request = index.getAll(IDBKeyRange.only(channelId));

      request.onsuccess = () => {
        const rows = (request.result || []) as OfflineMessageRow[];
        rows.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
        resolve(rows.slice(-limit).map((row) => row.payload as T));
      };

      request.onerror = () => resolve([]);
    });
  } catch {
    return [];
  }
}

export async function clearOfflineMessages(): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction([MESSAGES_STORE, OUTBOX_STORE], 'readwrite');
      tx.objectStore(MESSAGES_STORE).clear();
      tx.objectStore(OUTBOX_STORE).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {}
}

export async function enqueueOutboxMessage({
  channelId,
  payload,
  op = 'send',
  targetId,
}: {
  channelId: string;
  payload: unknown;
  op?: 'send' | 'edit' | 'delete';
  targetId?: string;
}): Promise<string | null> {
  if (!channelId && !targetId) return null;

  try {
    const db = await openDb();
    const id = `outbox_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const row: OutboxMessage = { id, channelId, payload, createdAt: Date.now(), op, targetId };

    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(OUTBOX_STORE, 'readwrite');
      tx.objectStore(OUTBOX_STORE).put(row);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });

    return id;
  } catch {
    return null;
  }
}

export async function listOutboxMessages<Payload = unknown>(): Promise<OutboxMessage<Payload>[]> {
  try {
    const db = await openDb();

    return await new Promise<OutboxMessage<Payload>[]>((resolve) => {
      const tx = db.transaction(OUTBOX_STORE, 'readonly');
      const request = tx.objectStore(OUTBOX_STORE).getAll();

      request.onsuccess = () => {
        const rows = (request.result || []) as OutboxMessage<Payload>[];
        rows.sort((a, b) => a.createdAt - b.createdAt);
        resolve(rows);
      };

      request.onerror = () => resolve([]);
    });
  } catch {
    return [];
  }
}

export async function deleteOutboxMessage(id: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(OUTBOX_STORE, 'readwrite');
      tx.objectStore(OUTBOX_STORE).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {}
}

export async function updateOutboxMessage(
  id: string,
  patch: Pick<OutboxMessage, 'failed'> & { error?: string },
): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(OUTBOX_STORE, 'readwrite');
      const store = tx.objectStore(OUTBOX_STORE);
      const request = store.get(id);

      request.onsuccess = () => {
        const row = request.result as OutboxMessage | undefined;
        if (row) store.put({ ...row, ...patch });
      };

      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {}
}

export async function deleteOfflineMessage(id: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(MESSAGES_STORE, 'readwrite');
      tx.objectStore(MESSAGES_STORE).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {}
}

export async function reconcileChannelMessages(
  channelId: string,
  serverMessages: unknown[],
): Promise<void> {
  if (!channelId || !Array.isArray(serverMessages) || serverMessages.length === 0) return;

  try {
    const db = await openDb();
    const existing = await readChannelRows(db, channelId);

    const serverIds = new Set<string>();
    const createdAtValues: string[] = [];

    for (const message of serverMessages) {
      const id = readStringField(message, 'id');
      if (!id) continue;
      serverIds.add(id);
      const createdAt = readStringField(message, 'createdAt');
      if (createdAt) createdAtValues.push(createdAt);
    }

    createdAtValues.sort();
    const windowStart = createdAtValues[0] || '';

    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(MESSAGES_STORE, 'readwrite');
      const store = tx.objectStore(MESSAGES_STORE);
      const savedAt = Date.now();

      for (const message of serverMessages) {
        const id = readStringField(message, 'id');
        if (!id) continue;

        store.put({
          id,
          channelId,
          createdAt: readStringField(message, 'createdAt'),
          payload: message,
          savedAt,
        } satisfies OfflineMessageRow);
      }

      for (const row of existing) {
        if (serverIds.has(row.id)) continue;
        if (windowStart !== '' && row.createdAt < windowStart) continue;
        store.delete(row.id);
      }

      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } catch {}
}

export async function setChannelSyncedAt(channelId: string, value: number): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(META_STORE, 'readwrite');
      tx.objectStore(META_STORE).put({ key: `syncedAt:${channelId}`, value });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {}
}

export async function getChannelSyncedAt(channelId: string): Promise<number | null> {
  try {
    const db = await openDb();

    return await new Promise<number | null>((resolve) => {
      const tx = db.transaction(META_STORE, 'readonly');
      const request = tx.objectStore(META_STORE).get(`syncedAt:${channelId}`);

      request.onsuccess = () => {
        const row = request.result as { value?: unknown } | undefined;
        resolve(typeof row?.value === 'number' ? row.value : null);
      };

      request.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

function readChannelRows(db: IDBDatabase, channelId: string): Promise<OfflineMessageRow[]> {
  return new Promise((resolve) => {
    const tx = db.transaction(MESSAGES_STORE, 'readonly');
    const index = tx.objectStore(MESSAGES_STORE).index(CHANNEL_INDEX);
    const request = index.getAll(IDBKeyRange.only(channelId));

    request.onsuccess = () => resolve((request.result || []) as OfflineMessageRow[]);
    request.onerror = () => resolve([]);
  });
}

async function prune(db: IDBDatabase): Promise<void> {
  const total = await new Promise<number>((resolve) => {
    const tx = db.transaction(MESSAGES_STORE, 'readonly');
    const request = tx.objectStore(MESSAGES_STORE).count();
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => resolve(0);
  });

  if (total <= MAX_TOTAL_MESSAGES) return;

  let toDelete = total - PRUNE_TARGET;

  await new Promise<void>((resolve) => {
    const tx = db.transaction(MESSAGES_STORE, 'readwrite');
    const index = tx.objectStore(MESSAGES_STORE).index(SAVED_INDEX);
    const request = index.openCursor();

    request.onsuccess = () => {
      const cursor = request.result;

      if (!cursor || toDelete <= 0) {
        resolve();
        return;
      }

      cursor.delete();
      toDelete -= 1;
      cursor.continue();
    };

    request.onerror = () => resolve();
  });
}
