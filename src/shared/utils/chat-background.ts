import type { CSSProperties } from 'react';
import { userSettingsApi } from '@/shared/api/user-settings/user-settings-api';
import type { ChatBackgroundSettings } from '@/shared/contracts/user-settings/user-settings';

export const DEFAULT_CHAT_BACKGROUND_OPACITY = 60;
export const MAX_CHAT_BACKGROUND_OPACITY = 90;

export function readChatBackground(): ChatBackgroundSettings {
  const background = userSettingsApi.getCachedSettings()?.appearance?.chatBackground;

  return {
    imageUrl: background?.imageUrl ?? null,
    overlayOpacity:
      typeof background?.overlayOpacity === 'number'
        ? background.overlayOpacity
        : DEFAULT_CHAT_BACKGROUND_OPACITY,
    positionX: typeof background?.positionX === 'number' ? background.positionX : 50,
    positionY: typeof background?.positionY === 'number' ? background.positionY : 50,
  };
}

export function chatBackgroundStyle(background: ChatBackgroundSettings): CSSProperties | undefined {
  const base = backgroundLayers(background);

  return base ? { ...base, backgroundAttachment: 'fixed' } : undefined;
}

export function previewBackgroundStyle(
  background: ChatBackgroundSettings,
): CSSProperties | undefined {
  const base = backgroundLayers(background);

  return base ? { ...base, backgroundAttachment: 'scroll' } : undefined;
}

function backgroundLayers(background: ChatBackgroundSettings): CSSProperties | undefined {
  const imageUrl = typeof background.imageUrl === 'string' ? background.imageUrl.trim() : '';
  if (!imageUrl) return undefined;

  const opacity = Math.min(
    Math.max(background.overlayOpacity ?? DEFAULT_CHAT_BACKGROUND_OPACITY, 0),
    MAX_CHAT_BACKGROUND_OPACITY,
  );

  const x = clampPercent(background.positionX);
  const y = clampPercent(background.positionY);

  const safeUrl = imageUrl.replace(/"/g, '%22');
  const overlay = `rgba(0, 0, 0, ${(opacity / 100).toFixed(2)})`;

  return {
    backgroundImage: `linear-gradient(${overlay}, ${overlay}), url("${safeUrl}")`,
    backgroundSize: 'cover',
    backgroundPosition: `${x}% ${y}%`,
    backgroundRepeat: 'no-repeat',
  };
}

function clampPercent(value: number | undefined): number {
  if (typeof value !== 'number' || Number.isNaN(value)) return 50;
  return Math.min(Math.max(Math.round(value), 0), 100);
}

export async function compressImageForUpload(file: File): Promise<File> {
  if (!file.type.startsWith('image/') || file.type === 'image/svg+xml' || file.type === 'image/gif') {
    return file;
  }

  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) return file;

  const maxDimension = 1920;
  const scale = Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height));

  if (scale === 1 && file.size <= 2 * 1024 * 1024) {
    bitmap.close();
    return file;
  }

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    bitmap.close();
    return file;
  }

  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', 0.85),
  );

  if (!blob) return file;

  return new File([blob], file.name.replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' });
}
