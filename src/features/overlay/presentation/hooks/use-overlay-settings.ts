import { useState, useEffect, useCallback } from 'react';
import {
  DEFAULT_USER_SETTINGS,
  userSettingsApi,
  type OverlaySettings,
  type SystemSettings,
  type UserSettings,
} from '@/features/user-settings/data/datasources/user-settings-api';

export function useOverlaySettings(enabled = true) {
  const [settings, setSettings] = useState<UserSettings>(() =>
    userSettingsApi.getCachedSettings(),
  );

  useEffect(() => {
    if (!enabled) return;
    let active = true;

    void userSettingsApi.getSettings().then((loaded) => {
      if (active && loaded) {
        setSettings(loaded);
      }
    });

    const handleUpdated = (e: Event) => {
      if (!active) return;
      const detail = (e as CustomEvent<UserSettings | undefined>).detail;
      if (detail?.overlay) {
        setSettings(detail);
      } else {
        setSettings(userSettingsApi.getCachedSettings());
      }
    };

    window.addEventListener('anticeil_user_settings_updated', handleUpdated);
    return () => {
      active = false;
      window.removeEventListener('anticeil_user_settings_updated', handleUpdated);
    };
  }, [enabled]);

  const updateOverlay = useCallback((patch: Partial<OverlaySettings>) => {
    setSettings((prev) => {
      const nextOverlay: OverlaySettings = {
        ...DEFAULT_USER_SETTINGS.overlay,
        ...prev.overlay,
        ...patch,
      };
      void userSettingsApi.updateSettings({ overlay: nextOverlay });
      return {
        ...prev,
        overlay: nextOverlay,
      };
    });
  }, []);

  return {
    overlay: settings.overlay || DEFAULT_USER_SETTINGS.overlay,
    customKeybinds: (settings.system?.customKeybinds ||
      DEFAULT_USER_SETTINGS.system.customKeybinds) as SystemSettings['customKeybinds'],
    updateOverlay,
  };
}
