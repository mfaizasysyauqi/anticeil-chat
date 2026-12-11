import { useCallback, useEffect, useRef, useState } from 'react';

const DB_NAME = 'anticeil_media_vault';
const DB_VERSION = 1;
const STORE_NAME = 'blobs';
const AUTO_DOWNLOAD_MAX_BYTES = 25 * 1024 * 1024; // 25 MB for video/file; images & voice notes always auto-save
const MAX_CONCURRENT_DOWNLOADS = 3;

export interface MediaAttachmentLike {
  type?: string;
  url?: string;
  s3Key?: string;
  name?: string;
  size?: string;
  expired?: boolean;
}

interface VaultMediaRecord {
  key: string;
  blob: Blob;
  mimeType: string;
  size: number;
  savedAt: number;
}

const API_BASE_URL =
  ((typeof import.meta !== 'undefined' && (import.meta as any).env?.VITE_API_URL) as string | undefined) ||
  (typeof window !== 'undefined' ? window.location.origin : '');

const objectUrlCache = new Map<string, string>();
const inFlightDownloads = new Map<string, Promise<{ url: string | null; expired: boolean }>>();
const remoteGoneKeys = new Set<string>();
const vaultSubscribers = new Map<string, Set<() => void>>();

let dbPromise: Promise<IDBDatabase | null> | null = null;
let activeDownloads = 0;
const downloadQueue: Array<() => void> = [];

function notifyVaultKey(key: string): void {
  if (!key) return;
  const subs = vaultSubscribers.get(key);
  if (!subs) return;
  subs.forEach((cb) => {
    try {
      cb();
    } catch {}
  });
}

function subscribeVaultKey(key: string, cb: () => void): () => void {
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
    }
  };
}

function openVaultDb(): Promise<IDBDatabase | null> {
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
          db.createObjectStore(STORE_NAME, { keyPath: 'key' });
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

function safeDecodeURIComponent(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export function getCanonicalMediaKey(input?: string | MediaAttachmentLike | null): string {
  if (!input) return '';
  if (typeof input !== 'string') {
    if (input.s3Key) {
      return safeDecodeURIComponent(String(input.s3Key)).replace(/^\/+/, '');
    }
    return getCanonicalMediaKey(input.url || '');
  }

  const trimmed = input.trim();
  if (!trimmed || trimmed.startsWith('data:') || trimmed.startsWith('blob:')) {
    return '';
  }

  const mediaMarker = '/community/media/';
  const markerIdx = trimmed.indexOf(mediaMarker);
  if (markerIdx >= 0) {
    const rawKey = trimmed
      .slice(markerIdx + mediaMarker.length)
      .split(/[?#]/)[0]
      .replace(/^\/+/, '');
    return safeDecodeURIComponent(rawKey);
  }

  return trimmed;
}

export function isCommunityMediaRef(att?: MediaAttachmentLike | null): boolean {
  if (!att) return false;
  if (att.s3Key) return true;
  return Boolean(att.url && att.url.includes('/community/media/'));
}

export function resolveRemoteMediaUrl(att?: MediaAttachmentLike | null): string {
  if (!att) return '';
  const url = String(att.url || '').trim();
  if (url) {
    if (url.startsWith('data:') || url.startsWith('blob:') || /^https?:\/\//i.test(url)) {
      return url;
    }
    if (url.startsWith('/')) {
      return `${API_BASE_URL}${url}`;
    }
    return `${API_BASE_URL}/${url}`;
  }
  if (att.s3Key) {
    return `${API_BASE_URL}/api/v1/community/media/${encodeURIComponent(att.s3Key)}`;
  }
  return '';
}

export function parseAttachmentBytes(sizeText?: string): number | null {
  if (!sizeText || typeof sizeText !== 'string') return null;
  const match = sizeText.trim().match(/^([\d.,]+)\s*(b|kb|mb|gb)?$/i);
  if (!match) return null;
  const num = Number.parseFloat(match[1].replace(',', '.'));
  if (!Number.isFinite(num)) return null;
  const unit = (match[2] || 'b').toLowerCase();
  if (unit === 'gb') return num * 1024 * 1024 * 1024;
  if (unit === 'mb') return num * 1024 * 1024;
  if (unit === 'kb') return num * 1024;
  return num;
}

const CHAT_MEDIA_TYPES = new Set(['image', 'video', 'audio', 'voice-note', 'file']);

export function shouldAutoDownloadAttachment(att?: MediaAttachmentLike | null): boolean {
  if (!att || att.expired) return false;
  if (att.type && !CHAT_MEDIA_TYPES.has(att.type)) return false;

  const url = String(att.url || '').trim();
  if (url.startsWith('data:') || url.startsWith('blob:')) return false;

  const key = getCanonicalMediaKey(att);
  if (!key || remoteGoneKeys.has(key)) return false;

  // Only auto-download Anticeil community media automatically; external URLs stay direct unless downloaded
  if (!isCommunityMediaRef(att)) return false;

  if (att.type === 'video' || att.type === 'file') {
    const bytes = parseAttachmentBytes(att.size);
    if (bytes !== null && bytes > AUTO_DOWNLOAD_MAX_BYTES) {
      return false;
    }
  }

  return true;
}

function getOrCreateObjectUrl(key: string, blob: Blob): string {
  const existing = objectUrlCache.get(key);
  if (existing) return existing;
  const blobUrl = URL.createObjectURL(blob);
  objectUrlCache.set(key, blobUrl);
  return blobUrl;
}

export async function saveMediaToVault(
  keyOrObj: string | MediaAttachmentLike | null | undefined,
  blob: Blob,
  mimeType?: string,
): Promise<string | null> {
  if (typeof window === 'undefined' || !blob) return null;
  const key = getCanonicalMediaKey(keyOrObj);
  if (!key) return null;

  const blobUrl = getOrCreateObjectUrl(key, blob);
  remoteGoneKeys.delete(key);

  const db = await openVaultDb();
  if (db) {
    try {
      await new Promise<void>((resolve) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        const record: VaultMediaRecord = {
          key,
          blob,
          mimeType: mimeType || blob.type || 'application/octet-stream',
          size: blob.size,
          savedAt: Date.now(),
        };
        store.put(record);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
        tx.onabort = () => resolve();
      });
    } catch {}
  }

  notifyVaultKey(key);
  return blobUrl;
}

export async function getCachedMediaUrl(
  keyOrObj?: string | MediaAttachmentLike | null,
): Promise<string | null> {
  if (typeof window === 'undefined') return null;
  const key = getCanonicalMediaKey(keyOrObj);
  if (!key) return null;

  const cachedUrl = objectUrlCache.get(key);
  if (cachedUrl) return cachedUrl;

  const db = await openVaultDb();
  if (!db) return null;

  try {
    const record = await new Promise<VaultMediaRecord | undefined>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(key);
      req.onsuccess = () => resolve(req.result as VaultMediaRecord | undefined);
      req.onerror = () => resolve(undefined);
    });
    if (record?.blob) {
      return getOrCreateObjectUrl(key, record.blob);
    }
  } catch {}

  return null;
}

function enqueueDownload<T>(task: () => Promise<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const run = () => {
      activeDownloads += 1;
      task()
        .then(resolve, reject)
        .finally(() => {
          activeDownloads = Math.max(0, activeDownloads - 1);
          const next = downloadQueue.shift();
          if (next) next();
        });
    };
    if (activeDownloads < MAX_CONCURRENT_DOWNLOADS) {
      run();
    } else {
      downloadQueue.push(run);
    }
  });
}

export async function downloadAndCacheMedia(
  att?: MediaAttachmentLike | null,
): Promise<{ url: string | null; expired: boolean }> {
  if (!att) return { url: null, expired: false };

  const key = getCanonicalMediaKey(att);
  if (!key) {
    const rawUrl = String(att.url || '');
    return {
      url: rawUrl || null,
      expired: Boolean(att.expired),
    };
  }

  // WhatsApp-style invariant: local vault ALWAYS wins even if server marked expired
  const localUrl = await getCachedMediaUrl(key);
  if (localUrl) {
    return { url: localUrl, expired: false };
  }

  if (att.expired || remoteGoneKeys.has(key)) {
    return { url: null, expired: true };
  }

  const pending = inFlightDownloads.get(key);
  if (pending) return pending;

  const promise = enqueueDownload(async () => {
    const remoteUrl = resolveRemoteMediaUrl(att);
    if (!remoteUrl) {
      return { url: null, expired: Boolean(att.expired) };
    }

    try {
      const headers: Record<string, string> = {};
      if (isCommunityMediaRef(att)) {
        const token =
          typeof localStorage !== 'undefined'
            ? localStorage.getItem('token') || localStorage.getItem('ap_token') || ''
            : '';
        if (token) {
          headers.Authorization = `Bearer ${token}`;
        }
      }

      const res = await fetch(remoteUrl, { headers });
      if (res.status === 404 || res.status === 410) {
        remoteGoneKeys.add(key);
        notifyVaultKey(key);
        return { url: null, expired: true };
      }
      if (!res.ok) {
        return { url: null, expired: false };
      }

      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('text/html')) {
        remoteGoneKeys.add(key);
        notifyVaultKey(key);
        return { url: null, expired: true };
      }

      const blob = await res.blob();
      if (!blob || blob.size === 0) {
        return { url: null, expired: false };
      }

      const savedUrl = await saveMediaToVault(key, blob, blob.type || contentType);
      return { url: savedUrl, expired: false };
    } catch {
      return { url: null, expired: false };
    } finally {
      inFlightDownloads.delete(key);
    }
  });

  inFlightDownloads.set(key, promise);
  return promise;
}

export function autoDownloadChannelMedia(
  messages: Array<{ attachments?: MediaAttachmentLike[] }> | null | undefined,
): void {
  if (!messages || messages.length === 0 || typeof window === 'undefined') return;
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const attachments = messages[i]?.attachments;
    if (!attachments || attachments.length === 0) continue;
    for (const att of attachments) {
      if (!shouldAutoDownloadAttachment(att)) continue;
      const key = getCanonicalMediaKey(att);
      if (!key || objectUrlCache.has(key) || remoteGoneKeys.has(key)) continue;
      void downloadAndCacheMedia(att);
    }
  }
}

export function markMediaKeyExpired(keyOrObj?: string | MediaAttachmentLike | null): void {
  const key = getCanonicalMediaKey(keyOrObj);
  if (!key) return;
  remoteGoneKeys.add(key);
  notifyVaultKey(key);
}

export interface UseCachedMediaResult {
  displayUrl: string;
  isLocalCached: boolean;
  isExpired: boolean;
  isDownloading: boolean;
  downloadNow: () => Promise<string | null>;
}

export function useCachedMedia(att?: MediaAttachmentLike | null): UseCachedMediaResult {
  const key = getCanonicalMediaKey(att);
  const rawUrl = String(att?.url || '').trim();
  const isInlineLocal = rawUrl.startsWith('data:') || rawUrl.startsWith('blob:');
  const syncCachedUrl = key ? objectUrlCache.get(key) || '' : '';

  const [localUrl, setLocalUrl] = useState<string>(syncCachedUrl);
  const [remoteExpired, setRemoteExpired] = useState<boolean>(() =>
    Boolean(att?.expired || (key && remoteGoneKeys.has(key))),
  );
  const [isDownloading, setIsDownloading] = useState<boolean>(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!att) {
      setLocalUrl('');
      setRemoteExpired(false);
      return;
    }

    if (isInlineLocal) {
      setLocalUrl(rawUrl);
      setRemoteExpired(false);
      return;
    }

    if (!key) {
      setLocalUrl('');
      setRemoteExpired(Boolean(att.expired));
      return;
    }

    const memHit = objectUrlCache.get(key) || '';
    if (memHit) {
      setLocalUrl(memHit);
      setRemoteExpired(false);
    } else {
      setLocalUrl('');
      setRemoteExpired(Boolean(att.expired || remoteGoneKeys.has(key)));
    }

    const syncFromVault = async () => {
      const cached = await getCachedMediaUrl(key);
      if (!mountedRef.current) return;
      if (cached) {
        setLocalUrl(cached);
        setRemoteExpired(false);
        return;
      }

      if (att.expired || remoteGoneKeys.has(key)) {
        setRemoteExpired(true);
        return;
      }

      if (shouldAutoDownloadAttachment(att)) {
        setIsDownloading(true);
        const res = await downloadAndCacheMedia(att);
        if (!mountedRef.current) return;
        setIsDownloading(false);
        if (res.url) {
          setLocalUrl(res.url);
          setRemoteExpired(false);
        } else if (res.expired) {
          setRemoteExpired(true);
        }
      }
    };

    void syncFromVault();

    const unsubscribe = subscribeVaultKey(key, () => {
      const updatedUrl = objectUrlCache.get(key) || '';
      if (!mountedRef.current) return;
      if (updatedUrl) {
        setLocalUrl(updatedUrl);
        setRemoteExpired(false);
      } else if (remoteGoneKeys.has(key)) {
        setRemoteExpired(true);
      }
    });

    return unsubscribe;
  }, [key, rawUrl, isInlineLocal, att?.expired, att?.type, att?.size]);

  const downloadNow = useCallback(async (): Promise<string | null> => {
    if (!att) return null;
    if (localUrl) return localUrl;
    if (isInlineLocal) return rawUrl;
    setIsDownloading(true);
    const res = await downloadAndCacheMedia(att);
    if (mountedRef.current) {
      setIsDownloading(false);
      if (res.url) {
        setLocalUrl(res.url);
        setRemoteExpired(false);
      } else if (res.expired) {
        setRemoteExpired(true);
      }
    }
    return res.url;
  }, [att, localUrl, isInlineLocal, rawUrl]);

  const hasLocal = Boolean(localUrl || isInlineLocal);
  const resolvedRemote = isCommunityMediaRef(att)
    ? shouldAutoDownloadAttachment(att)
      ? ''
      : resolveRemoteMediaUrl(att)
    : resolveRemoteMediaUrl(att);
  const displayUrl = localUrl || (isInlineLocal ? rawUrl : !remoteExpired ? resolvedRemote : '');
  const isExpired = !hasLocal && Boolean(att?.expired || remoteExpired);

  return {
    displayUrl,
    isLocalCached: hasLocal,
    isExpired,
    isDownloading,
    downloadNow,
  };
}
