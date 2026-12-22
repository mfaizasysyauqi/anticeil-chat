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
  };
}

export function chatBackgroundStyle(background: ChatBackgroundSettings): CSSProperties | undefined {
  const imageUrl = typeof background.imageUrl === 'string' ? background.imageUrl.trim() : '';
  if (!imageUrl) return undefined;

  const opacity = Math.min(
    Math.max(background.overlayOpacity ?? DEFAULT_CHAT_BACKGROUND_OPACITY, 0),
    MAX_CHAT_BACKGROUND_OPACITY,
  );

  const safeUrl = imageUrl.replace(/"/g, '%22');
  const overlay = `rgba(0, 0, 0, ${(opacity / 100).toFixed(2)})`;

  return {
    backgroundImage: `linear-gradient(${overlay}, ${overlay}), url("${safeUrl}")`,
    backgroundSize: 'cover',
    backgroundPosition: 'center',
    backgroundAttachment: 'local',
  };
}
