import { api } from '@/core/network/api';
import { saveMediaToVault } from '@/shared/media/media-vault';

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

export function isVideoMediaUrl(url?: string | null): boolean {
  if (!url || typeof url !== 'string') return false;
  const clean = url.trim().toLowerCase();
  if (clean.startsWith('data:video/webm') || clean.startsWith('data:video/mp4')) return true;
  const path = clean.split('?')[0].split('#')[0];
  return path.endsWith('.webm') || path.endsWith('.mp4');
}

function getLowerFileExtension(filename?: string | null): string {
  if (!filename) return '';
  const clean = filename.trim().toLowerCase().split('?')[0].split('#')[0];
  const idx = clean.lastIndexOf('.');
  return idx >= 0 ? clean.slice(idx + 1) : '';
}

export function isAnimatedShopAssetFile(file: File): boolean {
  const ext = getLowerFileExtension(file.name);
  const type = (file.type || '').toLowerCase();
  return (
    type === 'image/apng' ||
    type === 'image/png' ||
    type === 'image/webp' ||
    type === 'image/gif' ||
    type === 'image/svg+xml' ||
    ext === 'apng' ||
    ext === 'png' ||
    ext === 'webp' ||
    ext === 'gif' ||
    ext === 'svg'
  );
}

export function isWebpAssetFile(file: File): boolean {
  const ext = getLowerFileExtension(file.name);
  return file.type?.toLowerCase() === 'image/webp' || ext === 'webp';
}

export function isStaticPngFile(file: File): boolean {
  const ext = getLowerFileExtension(file.name);
  const type = (file.type || '').toLowerCase();
  return type === 'image/png' || ext === 'png';
}

export function isShopVideoFile(file: File): boolean {
  const ext = getLowerFileExtension(file.name);
  const type = (file.type || '').toLowerCase();
  return type === 'video/webm' || type === 'video/mp4' || ext === 'webm' || ext === 'mp4';
}

export function detectShopMediaFormat(
  url?: string | null,
  filename?: string | null,
  role?: 'primary' | 'webp' | 'static' | 'video',
): string | null {
  const target = (filename || url || '').trim().toLowerCase();
  if (!target) return null;
  if (target.startsWith('data:image/apng')) return 'APNG';
  if (target.startsWith('data:image/webp')) return 'WEBP';
  if (target.startsWith('data:video/webm')) return 'WEBM';
  if (target.startsWith('data:video/mp4')) return 'MP4';
  if (target.startsWith('data:image/gif')) return 'GIF';
  if (target.startsWith('data:image/svg+xml')) return 'SVG';
  if (target.startsWith('data:image/png')) return role === 'static' ? 'PNG' : 'APNG';
  const ext = getLowerFileExtension(target);
  if (ext === 'apng') return 'APNG';
  if (ext === 'png') return role === 'static' ? 'PNG' : 'APNG';
  if (ext === 'webp') return 'WEBP';
  if (ext === 'webm') return 'WEBM';
  if (ext === 'mp4') return 'MP4';
  if (ext === 'gif') return 'GIF';
  if (ext === 'svg') return 'SVG';
  return null;
}

export async function extractStaticFrameFile(file: File): Promise<File | null> {
  if (typeof window === 'undefined' || typeof document === 'undefined') return null;
  const ext = getLowerFileExtension(file.name);
  if (ext === 'svg' || file.type === 'image/svg+xml') return null;

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement | null>((resolve) => {
      const el = new Image();
      const timer = window.setTimeout(() => resolve(null), 2000);
      el.onload = () => {
        window.clearTimeout(timer);
        resolve(el);
      };
      el.onerror = () => {
        window.clearTimeout(timer);
        resolve(null);
      };
      el.src = objectUrl;
    });
    if (!img || !img.naturalWidth || !img.naturalHeight) return null;

    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0);

    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((res) => resolve(res), 'image/png');
    });
    if (!blob) return null;

    const baseName = file.name.replace(/\.[^.]+$/, '') || `static_${Date.now()}`;
    return new File([blob], `${baseName}_static.png`, { type: 'image/png' });
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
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
