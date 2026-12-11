import { useCallback, useEffect, useRef, useState } from 'react';
import { objectUrlCache, remoteGoneKeys, subscribeVaultKey } from './media-vault-core';
import {
  getCanonicalMediaKey,
  isCommunityMediaRef,
  resolveRemoteMediaUrl,
  shouldAutoDownloadAttachment,
  type MediaAttachmentLike,
} from './media-vault-keys';
import { downloadAndCacheMedia } from './media-vault-download';
import { getCachedMediaUrl } from './media-vault-store';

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
