import { api } from './api';
import { saveMediaToVault } from './media-vault';

export interface UploadRetentionOptions {
  scope?: 'personal' | 'colony' | 'asset';
  colonyId?: string;
  channelId?: string;
  messageId?: string;
}

export function isAnimatedGifUrl(url?: string | null): boolean {
  if (!url || typeof url !== 'string') return false;
  const clean = url.trim().toLowerCase();
  return clean.startsWith('data:image/gif') || clean.split('?')[0].endsWith('.gif');
}

export interface UploadResult {
  url: string;
  s3Key?: string;
  isRemote: boolean;
  uploadedAt?: string;
  retentionPaused?: boolean;
  expiresAt?: string | null;
}

/**
 * Uploads any File or Blob to Cloudflare R2 via backend S3 bridge.
 * If the backend or R2 is offline/unreachable, gracefully falls back
 * to local Base64 Data URL so the application remains 100% functional offline.
 */
export async function uploadMediaToR2(
  file: File | Blob,
  fallbackFilename?: string,
  retention?: UploadRetentionOptions,
): Promise<UploadResult> {
  const filename = (file instanceof File ? file.name : fallbackFilename) || `file_${Date.now()}`;
  const mimeType = file.type || 'application/octet-stream';

  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = reader.result as string;
      try {
        const res = await api.post<{
          url?: string;
          s3Key?: string;
          uploadedAt?: string;
          retentionPaused?: boolean;
          expiresAt?: string | null;
        }>('/v1/community/upload', {
          filename,
          mimeType,
          base64: dataUrl,
          ...(retention?.scope ? { scope: retention.scope } : {}),
          ...(retention?.colonyId ? { colonyId: retention.colonyId } : {}),
          ...(retention?.channelId ? { channelId: retention.channelId } : {}),
          ...(retention?.messageId ? { messageId: retention.messageId } : {}),
        });

        if (res && res.url) {
          if (retention?.scope === 'personal' || retention?.scope === 'colony') {
            void saveMediaToVault({ s3Key: res.s3Key, url: res.url }, file, mimeType);
          }
          resolve({
            url: res.url,
            s3Key: res.s3Key,
            isRemote: true,
            uploadedAt: res.uploadedAt,
            retentionPaused: res.retentionPaused,
            expiresAt: res.expiresAt,
          });
          return;
        }
      } catch {
        // Backend or R2 unavailable: continue with local fallback
      }

      // Offline fallback
      resolve({ url: dataUrl, isRemote: false });
    };

    reader.onerror = () => {
      resolve({ url: '', isRemote: false });
    };

    reader.readAsDataURL(file);
  });
}
