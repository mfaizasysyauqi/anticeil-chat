import { mergeUserSettings } from '@/features/user-settings/data/datasources/user-settings-merge';
import type { SettingsDraftSnapshot, UserSettings } from '@/features/user-settings/data/datasources/user-settings-types';

export const SETTINGS_STORAGE_KEY = 'anticeil_user_settings';

export const EXTRA_DRAFT_KEYS = {
  colorTheme: 'anticeil_color_theme',
  customThemeConfig: 'anticeil_custom_theme_config',
  appIcon: 'anticeil_app_icon',
  themeMode: 'anticeil_theme',
  locale: 'anticeil_locale',
  timeFormat: 'anticeil_time_format',
  voiceSettings: 'anticeil_voice_settings_v1',
  voiceE2ee: 'anticeil_voice_e2ee_enabled',
} as const;

export function readCachedUserSettings(): UserSettings {
  try {
    const stored = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (stored) {
      return mergeUserSettings(JSON.parse(stored), {});
    }
  } catch {}
  return mergeUserSettings({}, {});
}

export function safeGetStorage(key: string): string | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
  } catch {
    return null;
  }
}

export function safeSetOrRemoveStorage(key: string, value: string | null): void {
  try {
    if (typeof localStorage === 'undefined') return;
    if (value === null) {
      localStorage.removeItem(key);
    } else {
      localStorage.setItem(key, value);
    }
  } catch {}
}

export function captureDraftSnapshot(): SettingsDraftSnapshot {
  return {
    settingsJson: JSON.stringify(readCachedUserSettings()),
    colorTheme: safeGetStorage(EXTRA_DRAFT_KEYS.colorTheme) || 'default_dark',
    customThemeConfig: safeGetStorage(EXTRA_DRAFT_KEYS.customThemeConfig),
    appIcon: safeGetStorage(EXTRA_DRAFT_KEYS.appIcon) || 'default',
    themeMode: safeGetStorage(EXTRA_DRAFT_KEYS.themeMode) || 'dark',
    locale: safeGetStorage(EXTRA_DRAFT_KEYS.locale) || 'id',
    timeFormat: safeGetStorage(EXTRA_DRAFT_KEYS.timeFormat) || 'auto',
    voiceSettings: safeGetStorage(EXTRA_DRAFT_KEYS.voiceSettings),
    voiceE2ee: safeGetStorage(EXTRA_DRAFT_KEYS.voiceE2ee),
  };
}

export function emitUserSettingsUpdated(settings?: UserSettings): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('anticeil_user_settings_updated', {
        detail: settings || readCachedUserSettings(),
      }),
    );
  }
}

export function emitDraftChanged(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('anticeil_settings_draft_changed'));
  }
}
