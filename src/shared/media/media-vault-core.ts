const DB_NAME = 'anticeil_media_vault';
const DB_VERSION = 1;
export const VAULT_STORE_NAME = 'blobs';

export interface VaultMediaRecord {
  key: string;
  blob: Blob;
  mimeType: string;
  size: number;
  savedAt: number;
}

export const objectUrlCache = new Map<string, string>();
export const remoteGoneKeys = new Set<string>();
const vaultSubscribers = new Map<string, Set<() => void>>();
const objectUrlSizes = new Map<string, number>();
const MAX_CACHED_URLS = 128;
const MAX_CACHED_BYTES = 64 * 1024 * 1024;
let cachedBytes = 0;

// Keep URLs alive while a mounted consumer is subscribed to their key.
function trimObjectUrlCache(protectedKey?: string): void {
  for (const [key, url] of objectUrlCache) {
    if (objectUrlCache.size <= MAX_CACHED_URLS && cachedBytes <= MAX_CACHED_BYTES) break;
    if (key === protectedKey || vaultSubscribers.has(key)) continue;
    URL.revokeObjectURL(url);
    objectUrlCache.delete(key);
    cachedBytes -= objectUrlSizes.get(key) ?? 0;
    objectUrlSizes.delete(key);
  }
}

let dbPromise: Promise<IDBDatabase | null> | null = null;

export function notifyVaultKey(key: string): void {
  if (!key) return;
  const subs = vaultSubscribers.get(key);
  if (!subs) return;
  subs.forEach((cb) => {
    try {
      cb();
    } catch {}
  });
}

export function subscribeVaultKey(key: string, cb: () => void): () => void {
  if (!key) return () => {};
  let set = vaultSubscribers.get(key);
  if (!set) {
    set = new Set();
    vaultSubscribers.set(key, set);
  }
  set.add(cb);
  return () => {
    const current = vaultSubscribers.get(key);
    if (!current) return;
    current.delete(cb);
    if (current.size === 0) {
      vaultSubscribers.delete(key);
      trimObjectUrlCache();
    }
  };
}

export function openVaultDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve) => {
    try {
      const request = window.indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(VAULT_STORE_NAME)) {
          db.createObjectStore(VAULT_STORE_NAME, { keyPath: 'key' });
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

export function safeDecodeURIComponent(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export function getOrCreateObjectUrl(key: string, blob: Blob): string {
  const existing = objectUrlCache.get(key);
  if (existing) {
    objectUrlCache.delete(key);
    objectUrlCache.set(key, existing);
    return existing;
  }
  const blobUrl = URL.createObjectURL(blob);
  objectUrlCache.set(key, blobUrl);
  objectUrlSizes.set(key, blob.size);
  cachedBytes += blob.size;
  trimObjectUrlCache(key);
  return blobUrl;
}
