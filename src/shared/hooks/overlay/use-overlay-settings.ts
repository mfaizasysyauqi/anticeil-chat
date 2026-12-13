import { useState, useEffect, useCallback, useRef } from 'react';
import {
  DEFAULT_USER_SETTINGS,
  userSettingsApi,
  type OverlaySettings,
  type SystemSettings,
  type UserSettings,
} from '@/shared/api/user-settings/user-settings-api';
import { SETTINGS_STORAGE_KEY } from '@/shared/api/user-settings/user-settings-storage';

const OVERLAY_PERSIST_DELAY_MS = 350;

export function useOverlaySettings(enabled = true) {
  const [settings, setSettings] = useState<UserSettings>(() =>
    userSettingsApi.getCachedSettings(),
  );
  const pendingPatchRef = useRef<Partial<OverlaySettings>>({});
  const persistTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let active = true;

    userSettingsApi
      .getSettings()
      .then((loaded) => {
        if (active && loaded) {
          setSettings(loaded);
        }
      })
      .catch(() => {});

    const handleUpdated = (e: Event) => {
      if (!active) return;
      const detail = (e as CustomEvent<UserSettings | undefined>).detail;
      if (detail?.overlay) {
        setSettings(detail);
      } else {
        setSettings(userSettingsApi.getCachedSettings());
      }
    };

    const handleStorage = (event: StorageEvent) => {
      if (!active || event.key !== SETTINGS_STORAGE_KEY) return;
      setSettings(userSettingsApi.getCachedSettings());
    };

    window.addEventListener('anticeil_user_settings_updated', handleUpdated);
    window.addEventListener('storage', handleStorage);
    return () => {
      active = false;
      window.removeEventListener('anticeil_user_settings_updated', handleUpdated);
      window.removeEventListener('storage', handleStorage);
    };
  }, [enabled]);

  const updateOverlay = useCallback((patch: Partial<OverlaySettings>) => {
    setSettings((prev) => ({
      ...prev,
      overlay: {
        ...DEFAULT_USER_SETTINGS.overlay,
        ...prev.overlay,
        ...patch,
      },
    }));
    pendingPatchRef.current = { ...pendingPatchRef.current, ...patch };
    if (persistTimerRef.current !== null) {
      window.clearTimeout(persistTimerRef.current);
    }
    persistTimerRef.current = window.setTimeout(() => {
      persistTimerRef.current = null;
      const pending = pendingPatchRef.current;
      pendingPatchRef.current = {};
      const current = userSettingsApi.getCachedSettings();
      userSettingsApi
        .updateSettings({
          overlay: {
            ...DEFAULT_USER_SETTINGS.overlay,
            ...current.overlay,
            ...pending,
          },
        })
        .catch(() => {});
    }, OVERLAY_PERSIST_DELAY_MS);
  }, []);

  return {
    overlay: settings.overlay || DEFAULT_USER_SETTINGS.overlay,
    customKeybinds: (settings.system?.customKeybinds ||
      DEFAULT_USER_SETTINGS.system.customKeybinds) as SystemSettings['customKeybinds'],
    updateOverlay,
  };
}
