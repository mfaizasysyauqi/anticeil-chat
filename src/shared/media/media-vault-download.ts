import { getAuthToken } from '@/core/network/auth-token';
import { notifyVaultKey, objectUrlCache, remoteGoneKeys } from './media-vault-core';
import {
  getCanonicalMediaKey,
  isCommunityMediaRef,
  resolveRemoteMediaUrl,
  shouldAutoDownloadAttachment,
  type MediaAttachmentLike,
} from './media-vault-keys';
import { getCachedMediaUrl, saveMediaToVault } from './media-vault-store';

const MAX_CONCURRENT_DOWNLOADS = 3;

let activeDownloads = 0;
const downloadQueue: Array<() => void> = [];
const inFlightDownloads = new Map<string, Promise<{ url: string | null; expired: boolean }>>();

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
            ? getAuthToken() || ''
            : '';
        if (token) {
          headers.Authorization = `Bearer ${token}`;
        }
      }

      const res = await fetch(remoteUrl, { headers, credentials: 'include' });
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
