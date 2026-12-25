import { useEffect, useState } from 'react';
import { userSettingsApi } from '@/shared/api/user-settings/user-settings-api';
import { readChatBackground } from '@/shared/utils/chat-background';
import type { ChatBackgroundSettings } from '@/shared/contracts/user-settings/user-settings';

export function useChatBackground(): ChatBackgroundSettings {
  const [background, setBackground] = useState(readChatBackground);
  const [preview, setPreview] = useState<ChatBackgroundSettings | null>(null);

  useEffect(() => {
    const update = () => setBackground(readChatBackground());
    const onPreview = (event: Event) => {
      const detail = (event as CustomEvent<ChatBackgroundSettings | null>).detail;
      setPreview(detail ?? null);
    };

    window.addEventListener('anticeil_user_settings_updated', update);
    window.addEventListener('anticeil_chat_background_preview', onPreview);
    userSettingsApi
      .getSettings()
      .then(update)
      .catch(() => {});

    return () => {
      window.removeEventListener('anticeil_user_settings_updated', update);
      window.removeEventListener('anticeil_chat_background_preview', onPreview);
    };
  }, []);

  return preview ?? background;
}
