import type { CustomThemePreference } from '@/features/user-settings/data/datasources/user-settings-api';
import { buildCustomColorThemeDefinition, sanitizeCustomThemeConfig } from './color-theme-build';
import { COLOR_THEME_LIST } from './color-theme-list';
import {
  CUSTOM_THEME_ID,
  DEFAULT_CUSTOM_THEME_CONFIG,
  type ColorThemeDefinition,
} from './color-theme-types';

export const STORAGE_SAVED_THEME_KEY = 'anticeil_color_theme';
const STORAGE_CUSTOM_THEME_KEY = 'anticeil_custom_theme_config';
const STORAGE_FAVORITE_THEMES_KEY = 'anticeil_favorite_themes';

export function getSavedCustomColorTheme(): CustomThemePreference {
  if (typeof window === 'undefined') return { ...DEFAULT_CUSTOM_THEME_CONFIG };
  try {
    const raw = localStorage.getItem(STORAGE_CUSTOM_THEME_KEY);
    if (raw) {
      return sanitizeCustomThemeConfig(JSON.parse(raw));
    }
  } catch {}
  return { ...DEFAULT_CUSTOM_THEME_CONFIG };
}

export function saveCustomColorTheme(config: CustomThemePreference): CustomThemePreference {
  const clean = sanitizeCustomThemeConfig(config);
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(STORAGE_CUSTOM_THEME_KEY, JSON.stringify(clean));
    } catch {}
  }
  return clean;
}

export function getFavoriteThemes(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_FAVORITE_THEMES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
    }
  } catch {}
  return [];
}

export function toggleFavoriteTheme(id: string): boolean {
  const current = new Set(getFavoriteThemes());
  const nextFav = !current.has(id);
  if (nextFav) current.add(id);
  else current.delete(id);
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(STORAGE_FAVORITE_THEMES_KEY, JSON.stringify([...current]));
    } catch {}
  }
  return nextFav;
}

export function getColorThemeConfig(id: string): ColorThemeDefinition {
  if (id === CUSTOM_THEME_ID) {
    return buildCustomColorThemeDefinition(getSavedCustomColorTheme());
  }
  return COLOR_THEME_LIST.find((t) => t.id === id) || COLOR_THEME_LIST[0];
}

export function getSavedColorTheme(): string {
  if (typeof window === 'undefined') return 'default_dark';
  try {
    const saved = localStorage.getItem(STORAGE_SAVED_THEME_KEY);
    if (saved === CUSTOM_THEME_ID) return CUSTOM_THEME_ID;
    if (saved && COLOR_THEME_LIST.some((t) => t.id === saved)) {
      return saved;
    }
  } catch {}
  return 'default_dark';
}
