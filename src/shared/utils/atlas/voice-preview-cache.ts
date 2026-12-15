const DB_NAME = 'anticeil_atlas_voice_previews';
const DB_VERSION = 1;
const STORE_NAME = 'previews';
const CACHE_VERSION = 'v1';

const memory = new Map<string, string>();

let dbPromise: Promise<IDBDatabase | null> | null = null;

function openDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve) => {
    try {
      const request = window.indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
      request.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });

  return dbPromise;
}

function buildKey(voiceId: string, lang: string): string {
  return `${CACHE_VERSION}:${voiceId}:${lang}`;
}

async function read(voiceId: string, lang: string): Promise<string | null> {
  const key = buildKey(voiceId, lang);
  const cached = memory.get(key);
  if (cached) return cached;

  const db = await openDb();
  if (!db) return null;

  return new Promise((resolve) => {
    try {
      const request = db.transaction(STORE_NAME, 'readonly').objectStore(STORE_NAME).get(key);
      request.onsuccess = () => {
        const value = typeof request.result === 'string' ? request.result : null;
        if (value) memory.set(key, value);
        resolve(value);
      };
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function write(voiceId: string, lang: string, dataUrl: string): Promise<void> {
  const key = buildKey(voiceId, lang);
  memory.set(key, dataUrl);

  const db = await openDb();
  if (!db) return;

  try {
    db.transaction(STORE_NAME, 'readwrite').objectStore(STORE_NAME).put(dataUrl, key);
  } catch {}
}

export const voicePreviewCache = {
  key: buildKey,
  read,
  write,
};
