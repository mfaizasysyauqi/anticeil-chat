import {
  VAULT_STORE_NAME,
  getOrCreateObjectUrl,
  notifyVaultKey,
  objectUrlCache,
  openVaultDb,
  remoteGoneKeys,
  type VaultMediaRecord,
} from './media-vault-core';
import { getCanonicalMediaKey, type MediaAttachmentLike } from './media-vault-keys';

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
        const tx = db.transaction(VAULT_STORE_NAME, 'readwrite');
        const store = tx.objectStore(VAULT_STORE_NAME);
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
      const tx = db.transaction(VAULT_STORE_NAME, 'readonly');
      const req = tx.objectStore(VAULT_STORE_NAME).get(key);
      req.onsuccess = () => resolve(req.result as VaultMediaRecord | undefined);
      req.onerror = () => resolve(undefined);
    });
    if (record?.blob) {
      return getOrCreateObjectUrl(key, record.blob);
    }
  } catch {}

  return null;
}
