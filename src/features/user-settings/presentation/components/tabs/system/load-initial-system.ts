import { SystemSettings, DEFAULT_SYSTEM_SETTINGS } from '@/features/user-settings/data/datasources/user-settings-api';

export function loadInitialSystem(): SystemSettings {
  try {
    const raw = localStorage.getItem('anticeil_user_settings');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed.system) {
        return {
          ...DEFAULT_SYSTEM_SETTINGS,
          ...parsed.system,
          customKeybinds: parsed.system.customKeybinds || DEFAULT_SYSTEM_SETTINGS.customKeybinds,
        };
      }
    }
  } catch {}
  return DEFAULT_SYSTEM_SETTINGS;
}
