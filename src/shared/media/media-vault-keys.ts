import { remoteGoneKeys, safeDecodeURIComponent } from './media-vault-core';

const AUTO_DOWNLOAD_MAX_BYTES = 25 * 1024 * 1024;
const CHAT_MEDIA_TYPES = new Set(['image', 'video', 'audio', 'voice-note', 'file']);

const API_BASE_URL =
  ((typeof import.meta !== 'undefined' && (import.meta as any).env?.VITE_API_URL) as string | undefined) ||
  (typeof window !== 'undefined' ? window.location.origin : '');

export interface MediaAttachmentLike {
  type?: string;
  url?: string;
  s3Key?: string;
  name?: string;
  size?: string;
  expired?: boolean;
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

export function withMediaThumbnail(url: string, size: number): string {
  if (!url || !url.includes('/community/media/')) return url;
  if (/[?&]thumb=/.test(url)) return url;
  const dimension = Math.max(16, Math.min(1024, Math.round(size)));
  return `${url}${url.includes('?') ? '&' : '?'}thumb=${dimension}`;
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

export function shouldAutoDownloadAttachment(att?: MediaAttachmentLike | null): boolean {
  if (!att || att.expired) return false;
  if (att.type && !CHAT_MEDIA_TYPES.has(att.type)) return false;

  const url = String(att.url || '').trim();
  if (url.startsWith('data:') || url.startsWith('blob:')) return false;

  const key = getCanonicalMediaKey(att);
  if (!key || remoteGoneKeys.has(key)) return false;

  if (!isCommunityMediaRef(att)) return false;

  if (att.type === 'video' || att.type === 'file') {
    const bytes = parseAttachmentBytes(att.size);
    if (bytes !== null && bytes > AUTO_DOWNLOAD_MAX_BYTES) {
      return false;
    }
  }

  return true;
}
