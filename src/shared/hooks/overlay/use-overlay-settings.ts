import { useCallback, useEffect, useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  DEFAULT_USER_SETTINGS,
  userSettingsApi,
  type OverlaySettings,
  type SystemSettings,
  type UserSettings,
} from '@/shared/api/user-settings/user-settings-api';
import { SETTINGS_STORAGE_KEY } from '@/shared/api/user-settings/user-settings-storage';

const OVERLAY_PERSIST_DELAY_MS = 350;
const SETTINGS_KEY = ['user-settings'] as const;

export function useOverlaySettings(enabled = true) {
  const queryClient = useQueryClient();
  const pendingPatchRef = useRef<Partial<OverlaySettings>>({});
  const persistTimerRef = useRef<number | null>(null);

  const query = useQuery({
    queryKey: SETTINGS_KEY,
    queryFn: () => userSettingsApi.getSettings(),
    enabled,
  });

  const persistMutation = useMutation({
    mutationFn: (patch: Partial<OverlaySettings>) => {
      const current = userSettingsApi.getCachedSettings();
      return userSettingsApi.updateSettings({
        overlay: {
          ...DEFAULT_USER_SETTINGS.overlay,
          ...current.overlay,
          ...patch,
        },
      });
    },
  });

  useEffect(() => {
    if (!enabled) return;

    const handleUpdated = (e: Event) => {
      const detail = (e as CustomEvent<UserSettings | undefined>).detail;
      queryClient.setQueryData(
        SETTINGS_KEY,
        detail?.overlay ? detail : userSettingsApi.getCachedSettings(),
      );
    };

    const handleStorage = (event: StorageEvent) => {
      if (event.key !== SETTINGS_STORAGE_KEY) return;
      queryClient.setQueryData(SETTINGS_KEY, userSettingsApi.getCachedSettings());
    };

    window.addEventListener('anticeil_user_settings_updated', handleUpdated);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener('anticeil_user_settings_updated', handleUpdated);
      window.removeEventListener('storage', handleStorage);
    };
  }, [enabled, queryClient]);

  const updateOverlay = useCallback(
    (patch: Partial<OverlaySettings>) => {
      queryClient.setQueryData<UserSettings>(SETTINGS_KEY, (prev) => {
        const base = prev ?? userSettingsApi.getCachedSettings();
        return {
          ...base,
          overlay: {
            ...DEFAULT_USER_SETTINGS.overlay,
            ...base.overlay,
            ...patch,
          },
        };
      });

      pendingPatchRef.current = { ...pendingPatchRef.current, ...patch };
      if (persistTimerRef.current !== null) {
        window.clearTimeout(persistTimerRef.current);
      }

      persistTimerRef.current = window.setTimeout(() => {
        persistTimerRef.current = null;
        const pending = pendingPatchRef.current;
        pendingPatchRef.current = {};
        void persistMutation.mutateAsync(pending).catch(() => {});
      }, OVERLAY_PERSIST_DELAY_MS);
    },
    [queryClient, persistMutation],
  );

  const settings = query.data ?? userSettingsApi.getCachedSettings();

  return {
    overlay: settings.overlay || DEFAULT_USER_SETTINGS.overlay,
    customKeybinds: (settings.system?.customKeybinds ||
      DEFAULT_USER_SETTINGS.system.customKeybinds) as SystemSettings['customKeybinds'],
    updateOverlay,
  };
}
