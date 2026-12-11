import type { CustomThemePreference } from '@/features/user-settings/data/datasources/user-settings-api';
import { buildCustomColorThemeDefinition, sanitizeCustomThemeConfig } from './color-theme-build';
import {
  getColorThemeConfig,
  getSavedColorTheme,
  getSavedCustomColorTheme,
  saveCustomColorTheme,
  STORAGE_SAVED_THEME_KEY,
} from './color-theme-storage';
import { CUSTOM_THEME_ID, type ColorThemeDefinition } from './color-theme-types';

function applyThemeDefinitionToRoot(theme: ColorThemeDefinition, isPreview: boolean): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const isLight = Boolean(theme.isLight);

  Object.entries(theme.cssVars).forEach(([key, val]) => {
    root.style.setProperty(key, val);
  });

  // Synchronize derived tokens so preset themes & custom themes stay 100% consistent
  const primary = theme.cssVars['--primary'] || '211 98% 48%';
  const primaryFg = theme.cssVars['--primary-foreground'] || '0 0% 100%';
  const primaryHue = primary.split(/\s+/)[0] || '211';
  if (!theme.cssVars['--sidebar-primary']) {
    root.style.setProperty('--sidebar-primary', primary);
  }
  if (!theme.cssVars['--sidebar-primary-foreground']) {
    root.style.setProperty('--sidebar-primary-foreground', primaryFg);
  }
  if (!theme.cssVars['--primary-100']) {
    root.style.setProperty('--primary-100', `${primaryHue} 80% ${isLight ? '90%' : '20%'}`);
  }
  if (!theme.cssVars['--primary-300']) {
    root.style.setProperty('--primary-300', `${primaryHue} 80% 65%`);
  }
  if (!theme.cssVars['--sidebar-accent-foreground']) {
    root.style.setProperty('--sidebar-accent-foreground', theme.cssVars['--foreground'] || '#f4f4f5');
  }
  if (!theme.cssVars['--sidebar-ring']) {
    root.style.setProperty('--sidebar-ring', theme.cssVars['--ring'] || 'rgba(2, 111, 228, 0.45)');
  }
  if (!theme.cssVars['--surface-elevated']) {
    root.style.setProperty('--surface-elevated', theme.cssVars['--muted'] || theme.cssVars['--card'] || '#121215');
  }
  root.style.setProperty('--color-scheme', isLight ? 'light' : 'dark');
  root.style.setProperty('--backdrop', isLight ? 'rgba(15, 23, 42, 0.55)' : 'rgba(0, 0, 0, 0.78)');

  root.classList.remove('light', 'dark');
  root.classList.add(isLight ? 'light' : 'dark');

  root.setAttribute('data-color-theme', theme.id);

  if (!isPreview) {
    try {
      localStorage.setItem(STORAGE_SAVED_THEME_KEY, theme.id);
    } catch {}
  }

  window.dispatchEvent(
    new CustomEvent('anticeil_color_theme_applied', {
      detail: { themeId: theme.id, isPreview },
    }),
  );
}

export function applyCustomColorTheme(
  config: CustomThemePreference,
  isPreview: boolean = false,
): CustomThemePreference {
  const clean = sanitizeCustomThemeConfig(config);
  const definition = buildCustomColorThemeDefinition(clean);
  if (!isPreview) {
    saveCustomColorTheme(clean);
  }
  applyThemeDefinitionToRoot(definition, isPreview);
  return clean;
}

export function applyColorTheme(themeId: string, isPreview: boolean = false): void {
  if (themeId === 'default_dark' || themeId === 'midnight_grey') {
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-color-theme', 'default_dark');
    }
    if (!isPreview) {
      try {
        localStorage.setItem(STORAGE_SAVED_THEME_KEY, 'default_dark');
      } catch {}
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('anticeil_theme_refresh'));
      window.dispatchEvent(
        new CustomEvent('anticeil_color_theme_applied', {
          detail: { themeId: 'default_dark', isPreview },
        }),
      );
    }
    return;
  }
  if (themeId === CUSTOM_THEME_ID) {
    applyCustomColorTheme(getSavedCustomColorTheme(), isPreview);
    return;
  }
  applyThemeDefinitionToRoot(getColorThemeConfig(themeId), isPreview);
}

export function revertColorTheme(): void {
  const saved = getSavedColorTheme();
  if (saved === 'default_dark' && typeof window !== 'undefined') {
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-color-theme', 'default_dark');
    }
    window.dispatchEvent(new CustomEvent('anticeil_theme_refresh'));
    window.dispatchEvent(
      new CustomEvent('anticeil_color_theme_applied', {
        detail: { themeId: 'default_dark', isPreview: false },
      }),
    );
    return;
  }
  applyColorTheme(saved, false);
}
