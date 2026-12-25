import React, { createContext, useContext, useEffect, useState, useMemo } from 'react';
import { getSavedColorTheme, applyColorTheme } from '@/core/theme/color/color-theme-definitions';

export type ThemeMode = 'midnight' | 'darker' | 'dark' | 'light' | 'system';

export interface ThemeContextType {
  theme: ThemeMode;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
}

const THEME_STORAGE_KEY = 'anticeil_theme';

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY) as ThemeMode;
      if (saved === 'midnight' || saved === 'darker' || saved === 'dark' || saved === 'light' || saved === 'system') {
        return saved;
      }
    } catch {}
    return 'dark'; // Default to Dark Mode (AMOLED Pure Black)
  });

  const setTheme = (newTheme: ThemeMode) => {
    setThemeState(newTheme);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, newTheme);
    } catch {}
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('anticeil_settings_draft_changed'));
    }
  };

  const toggleTheme = () => {
    setTheme(theme === 'dark' ? 'midnight' : theme === 'midnight' ? 'light' : 'dark');
  };

  useEffect(() => {
    const applyResolvedTheme = () => {
      const root = document.documentElement;
      root.classList.remove('theme-midnight', 'theme-darker', 'theme-dark', 'theme-light', 'dark', 'light');

      const effectiveTheme: Exclude<ThemeMode, 'system'> =
        theme === 'system'
          ? (typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
          : theme;

      if (effectiveTheme === 'light') {
        root.classList.add('light', 'theme-light');
        root.style.setProperty('--color-scheme', 'light');
        root.style.setProperty('--background', '#ffffff');
        root.style.setProperty('--foreground', '#18181b');
        root.style.setProperty('--card', '#ffffff');
        root.style.setProperty('--card-foreground', '#18181b');
        root.style.setProperty('--surface-elevated', '#f8fafc');
        root.style.setProperty('--popover', '#ffffff');
        root.style.setProperty('--popover-foreground', '#18181b');
        root.style.setProperty('--sidebar-background', '#ffffff');
        root.style.setProperty('--sidebar-foreground', '#18181b');
        root.style.setProperty('--sidebar-border', '#cbd5e1');
        root.style.setProperty('--sidebar-accent', '#f4f4f5');
        root.style.setProperty('--sidebar-accent-foreground', '#18181b');
        root.style.setProperty('--sidebar-ring', 'hsl(var(--primary))');
        root.style.setProperty('--border', '#cbd5e1');
        root.style.setProperty('--muted', '#f4f4f5');
        root.style.setProperty('--muted-foreground', '#475569');
        root.style.setProperty('--accent', '#f4f4f5');
        root.style.setProperty('--accent-foreground', '#18181b');
        root.style.setProperty('--input', '#f4f4f5');
        root.style.setProperty('--input-border', '#7b8794');
        // Anticeil Secondary: Subtle Neutral Slate
        root.style.setProperty('--secondary', '#f1f5f9');
        root.style.setProperty('--secondary-foreground', '#0f172a');
        // Anticeil Primary: Electric Azure Blue (#026fe4) from Anticeil Gradient Logo
        root.style.setProperty('--primary', '211 98% 45%');
        root.style.setProperty('--primary-foreground', '0 0% 100%');
        root.style.setProperty('--sidebar-primary', '211 98% 45%');
        root.style.setProperty('--sidebar-primary-foreground', '0 0% 100%');
        root.style.setProperty('--primary-100', '211 98% 92%');
        root.style.setProperty('--primary-300', '211 98% 60%');
        root.style.setProperty('--ring', 'hsl(var(--primary))');
        root.style.setProperty('--backdrop', 'rgba(15, 23, 42, 0.55)');
        root.style.setProperty('--scrollbar-thumb', 'rgba(71, 85, 105, 0.35)');
        root.style.setProperty('--scrollbar-thumb-hover', 'rgba(71, 85, 105, 0.65)');
        root.style.setProperty('--scrollbar-thumb-active', 'rgba(71, 85, 105, 0.85)');
      } else if (effectiveTheme === 'midnight') {
        // Ash / Classic Discord Grey (#313338 / #2b2d31)
        root.classList.add('dark', 'theme-midnight');
        root.style.setProperty('--color-scheme', 'dark');
        root.style.setProperty('--background', '#313338');
        root.style.setProperty('--foreground', '#dbdee1');
        root.style.setProperty('--card', '#2b2d31');
        root.style.setProperty('--card-foreground', '#f2f3f5');
        root.style.setProperty('--surface-elevated', '#383a40');
        root.style.setProperty('--popover', '#313338');
        root.style.setProperty('--popover-foreground', '#dbdee1');
        root.style.setProperty('--sidebar-background', '#2b2d31');
        root.style.setProperty('--sidebar-foreground', '#dbdee1');
        root.style.setProperty('--sidebar-border', 'rgba(255, 255, 255, 0.14)');
        root.style.setProperty('--sidebar-accent', '#35373c');
        root.style.setProperty('--sidebar-accent-foreground', '#ffffff');
        root.style.setProperty('--sidebar-ring', 'hsl(var(--primary))');
        root.style.setProperty('--border', 'rgba(255, 255, 255, 0.16)');
        root.style.setProperty('--muted', '#383a40');
        root.style.setProperty('--muted-foreground', '#949ba4');
        root.style.setProperty('--accent', '#35373c');
        root.style.setProperty('--accent-foreground', '#ffffff');
        root.style.setProperty('--input', '#383a40');
        root.style.setProperty('--input-border', '#6b7280');
        root.style.setProperty('--secondary', '#2b2d31');
        root.style.setProperty('--secondary-foreground', '#f2f3f5');
        root.style.setProperty('--primary', '211 98% 46.5%');
        root.style.setProperty('--primary-foreground', '0 0% 100%');
        root.style.setProperty('--sidebar-primary', '211 98% 46.5%');
        root.style.setProperty('--sidebar-primary-foreground', '0 0% 100%');
        root.style.setProperty('--primary-100', '211 98% 20%');
        root.style.setProperty('--primary-300', '211 98% 65%');
        root.style.setProperty('--ring', 'hsl(var(--primary))');
        root.style.setProperty('--backdrop', 'rgba(0, 0, 0, 0.72)');
        root.style.setProperty('--scrollbar-thumb', 'rgba(148, 155, 164, 0.35)');
        root.style.setProperty('--scrollbar-thumb-hover', 'rgba(148, 155, 164, 0.7)');
        root.style.setProperty('--scrollbar-thumb-active', 'rgba(148, 155, 164, 0.9)');
      } else if (effectiveTheme === 'darker') {
        // Darker Slate (#18191c / #1e1f22)
        root.classList.add('dark', 'theme-darker');
        root.style.setProperty('--color-scheme', 'dark');
        root.style.setProperty('--background', '#18191c');
        root.style.setProperty('--foreground', '#e4e4e7');
        root.style.setProperty('--card', '#1e1f22');
        root.style.setProperty('--card-foreground', '#f4f4f5');
        root.style.setProperty('--surface-elevated', '#232428');
        root.style.setProperty('--popover', '#18191c');
        root.style.setProperty('--popover-foreground', '#e4e4e7');
        root.style.setProperty('--sidebar-background', '#141518');
        root.style.setProperty('--sidebar-foreground', '#e4e4e7');
        root.style.setProperty('--sidebar-border', 'rgba(255, 255, 255, 0.12)');
        root.style.setProperty('--sidebar-accent', '#232428');
        root.style.setProperty('--sidebar-accent-foreground', '#ffffff');
        root.style.setProperty('--sidebar-ring', 'hsl(var(--primary))');
        root.style.setProperty('--border', 'rgba(255, 255, 255, 0.14)');
        root.style.setProperty('--muted', '#232428');
        root.style.setProperty('--muted-foreground', '#a1a1aa');
        root.style.setProperty('--accent', '#26272b');
        root.style.setProperty('--accent-foreground', '#ffffff');
        root.style.setProperty('--input', '#232428');
        root.style.setProperty('--input-border', '#6b7280');
        root.style.setProperty('--secondary', '#1e1f22');
        root.style.setProperty('--secondary-foreground', '#f4f4f5');
        root.style.setProperty('--primary', '211 98% 46.5%');
        root.style.setProperty('--primary-foreground', '0 0% 100%');
        root.style.setProperty('--sidebar-primary', '211 98% 46.5%');
        root.style.setProperty('--sidebar-primary-foreground', '0 0% 100%');
        root.style.setProperty('--primary-100', '211 98% 20%');
        root.style.setProperty('--primary-300', '211 98% 65%');
        root.style.setProperty('--ring', 'hsl(var(--primary))');
        root.style.setProperty('--backdrop', 'rgba(0, 0, 0, 0.76)');
        root.style.setProperty('--scrollbar-thumb', 'rgba(161, 161, 170, 0.35)');
        root.style.setProperty('--scrollbar-thumb-hover', 'rgba(161, 161, 170, 0.7)');
        root.style.setProperty('--scrollbar-thumb-active', 'rgba(161, 161, 170, 0.9)');
      } else {
        // Dark / Onyx Mode: Zinc-950 canvas with zinc-900 surfaces
        root.classList.add('dark', 'theme-dark');
        root.style.setProperty('--color-scheme', 'dark');
        root.style.setProperty('--background', '#09090b');
        root.style.setProperty('--foreground', '#f4f4f5');
        root.style.setProperty('--card', '#18181b');
        root.style.setProperty('--card-foreground', '#f4f4f5');
        root.style.setProperty('--surface-elevated', '#121215');
        root.style.setProperty('--popover', '#18181b');
        root.style.setProperty('--popover-foreground', '#f4f4f5');
        root.style.setProperty('--sidebar-background', '#09090b');
        root.style.setProperty('--sidebar-foreground', '#f4f4f5');
        root.style.setProperty('--sidebar-border', '#27272a');
        root.style.setProperty('--sidebar-accent', '#121215');
        root.style.setProperty('--sidebar-accent-foreground', '#ffffff');
        root.style.setProperty('--sidebar-ring', 'hsl(var(--primary))');
        root.style.setProperty('--border', '#27272a');
        root.style.setProperty('--muted', '#111214');
        root.style.setProperty('--muted-foreground', '#a1a1aa');
        root.style.setProperty('--accent', '#27272a');
        root.style.setProperty('--accent-foreground', '#ffffff');
        root.style.setProperty('--input', '#111214');
        root.style.setProperty('--input-border', '#6b7280');
        root.style.setProperty('--secondary', '#27272a');
        root.style.setProperty('--secondary-foreground', '#f4f4f5');
        root.style.setProperty('--primary', '211 98% 46.5%');
        root.style.setProperty('--primary-foreground', '0 0% 100%');
        root.style.setProperty('--sidebar-primary', '211 98% 46.5%');
        root.style.setProperty('--sidebar-primary-foreground', '0 0% 100%');
        root.style.setProperty('--primary-100', '211 98% 20%');
        root.style.setProperty('--primary-300', '211 98% 65%');
        root.style.setProperty('--ring', 'hsl(var(--primary))');
        root.style.setProperty('--backdrop', 'rgba(0, 0, 0, 0.8)');
        root.style.setProperty('--scrollbar-thumb', 'rgba(148, 155, 164, 0.35)');
        root.style.setProperty('--scrollbar-thumb-hover', 'rgba(148, 155, 164, 0.72)');
        root.style.setProperty('--scrollbar-thumb-active', 'rgba(148, 155, 164, 0.9)');
      }

      // Apply saved custom Color Theme if active
      const savedColor = getSavedColorTheme();
      if (savedColor && savedColor !== 'default_dark') {
        applyColorTheme(savedColor, false);
      }
    };

    applyResolvedTheme();

    window.addEventListener('anticeil_theme_refresh', applyResolvedTheme);
    if (theme === 'system' && typeof window !== 'undefined') {
      const mql = window.matchMedia('(prefers-color-scheme: dark)');
      mql.addEventListener('change', applyResolvedTheme);
      return () => {
        window.removeEventListener('anticeil_theme_refresh', applyResolvedTheme);
        mql.removeEventListener('change', applyResolvedTheme);
      };
    }
    return () => {
      window.removeEventListener('anticeil_theme_refresh', applyResolvedTheme);
    };
  }, [theme]);

  const value = useMemo(() => ({ theme, setTheme, toggleTheme }), [theme]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
}

if (import.meta.hot) {
  import.meta.hot.invalidate();
}
