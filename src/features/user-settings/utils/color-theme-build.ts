import {
  hexToHsv,
  hexToRgb,
  hsvToRgb,
  mixHex,
  normalizeHex,
  rgbToHex,
  rgbToHsl,
} from '@/shared/utils/color';
import type { CustomThemePreference } from '@/features/user-settings/data/datasources/user-settings-api';
import {
  CUSTOM_THEME_ID,
  DEFAULT_CUSTOM_THEME_CONFIG,
  MAX_CUSTOM_THEME_COLORS,
  type ColorThemeDefinition,
} from './color-theme-types';

export function sanitizeCustomThemeConfig(
  raw?: Partial<CustomThemePreference> | null,
): CustomThemePreference {
  const appearance: 'dark' | 'light' = raw?.appearance === 'light' ? 'light' : 'dark';
  const rawColors = Array.isArray(raw?.colors) ? raw.colors : DEFAULT_CUSTOM_THEME_CONFIG.colors;
  const colors = rawColors
    .map((c) => normalizeHex(String(c || '')))
    .filter((c): c is string => Boolean(c))
    .slice(0, MAX_CUSTOM_THEME_COLORS);
  const intensityNum = Number(raw?.intensity);
  const intensity = Number.isFinite(intensityNum)
    ? Math.max(0, Math.min(100, Math.round(intensityNum)))
    : DEFAULT_CUSTOM_THEME_CONFIG.intensity;

  return {
    appearance,
    colors: colors.length > 0 ? colors : [...DEFAULT_CUSTOM_THEME_CONFIG.colors],
    intensity,
  };
}

export function buildCustomGradient(colors: string[]): string {
  const list = colors.length > 0 ? colors : DEFAULT_CUSTOM_THEME_CONFIG.colors;
  if (list.length === 1) {
    return `linear-gradient(135deg, ${mixHex(list[0], '#000000', 0.45)} 0%, ${list[0]} 100%)`;
  }
  const stops = list.map((c, idx) => {
    const pct = Math.round((idx / (list.length - 1)) * 100);
    return `${c} ${pct}%`;
  });
  return `linear-gradient(135deg, ${stops.join(', ')})`;
}

function clampHslLightness(hex: string, minL: number, maxL: number): string {
  const [r, g, b] = hexToRgb(hex);
  const [h, s, l] = rgbToHsl(r, g, b);
  return `${h} ${Math.max(s, 22)}% ${Math.max(minL, Math.min(maxL, l))}%`;
}

function darkAnchorFromHex(hex: string, value: number, satCap = 0.85): string {
  const [h, s] = hexToHsv(hex);
  const [r, g, b] = hsvToRgb(h, Math.min(s, satCap), value);
  return rgbToHex(r, g, b);
}

export function buildCustomColorThemeDefinition(
  input: CustomThemePreference,
): ColorThemeDefinition {
  const config = sanitizeCustomThemeConfig(input);
  const { appearance, colors, intensity } = config;
  const weight = intensity / 100;

  const firstStop = colors[0];
  const midStop = colors[Math.min(1, colors.length - 1)];
  const lastStop = colors[colors.length - 1];
  const isLight = appearance === 'light';

  const [ar, ag, ab] = hexToRgb(lastStop);
  const [pr, pg, pb] = hexToRgb(firstStop);
  const primaryBrightness = (pr * 299 + pg * 587 + pb * 114) / 1000;
  const primaryFg = primaryBrightness > 165 ? '0 0% 0%' : '0 0% 100%';
  const [ph, ps] = rgbToHsl(pr, pg, pb);
  const primaryToken = clampHslLightness(firstStop, isLight ? 36 : 46, isLight ? 54 : 68);

  if (isLight) {
    const background = mixHex('#ffffff', midStop, 0.04 + weight * 0.16);
    const sidebarBg = mixHex('#f8fafc', firstStop, 0.05 + weight * 0.22);
    const card = mixHex('#ffffff', lastStop, 0.02 + weight * 0.09);
    const muted = mixHex('#f1f5f9', midStop, 0.06 + weight * 0.18);
    const sidebarAccent = mixHex('#e2e8f0', firstStop, 0.08 + weight * 0.24);
    const accent = mixHex('#e2e8f0', lastStop, 0.08 + weight * 0.22);
    const secondary = mixHex('#f1f5f9', firstStop, 0.06 + weight * 0.16);
    const borderHex = mixHex('#cbd5e1', lastStop, 0.1 + weight * 0.35);
    const [br, bg, bb] = hexToRgb(borderHex);

    return {
      id: CUSTOM_THEME_ID,
      name: 'Custom Theme',
      tier: 'nectar',
      gradient: buildCustomGradient(colors),
      isLight: true,
      cssVars: {
        '--background': background,
        '--foreground': mixHex('#0f172a', firstStop, weight * 0.15),
        '--card': card,
        '--card-foreground': '#0f172a',
        '--popover': card,
        '--popover-foreground': '#0f172a',
        '--sidebar-background': sidebarBg,
        '--sidebar-foreground': mixHex('#1e293b', firstStop, weight * 0.2),
        '--sidebar-border': `rgba(${br}, ${bg}, ${bb}, 0.65)`,
        '--sidebar-accent': sidebarAccent,
        '--border': `rgba(${br}, ${bg}, ${bb}, 0.75)`,
        '--muted': muted,
        '--muted-foreground': mixHex('#475569', firstStop, weight * 0.25),
        '--accent': accent,
        '--accent-foreground': '#0f172a',
        '--input': muted,
        '--secondary': secondary,
        '--secondary-foreground': '#0f172a',
        '--primary': primaryToken,
        '--primary-foreground': primaryFg,
        '--sidebar-primary': primaryToken,
        '--sidebar-primary-foreground': primaryFg,
        '--primary-100': `${ph} ${Math.max(ps, 20)}% 90%`,
        '--primary-300': `${ph} ${Math.max(ps, 20)}% 62%`,
        '--ring': `rgba(${pr}, ${pg}, ${pb}, 0.45)`,
      },
    };
  }

  const background = mixHex('#06070a', darkAnchorFromHex(midStop, 0.14 + weight * 0.14), weight);
  const sidebarBg = mixHex('#000000', darkAnchorFromHex(firstStop, 0.1 + weight * 0.12), weight);
  const card = mixHex('#0c0d11', darkAnchorFromHex(midStop, 0.18 + weight * 0.15), weight);
  const muted = mixHex('#121318', darkAnchorFromHex(lastStop, 0.22 + weight * 0.15), weight);
  const sidebarAccent = mixHex('#14151b', darkAnchorFromHex(firstStop, 0.22 + weight * 0.16), weight);
  const accent = mixHex('#1a1b22', darkAnchorFromHex(lastStop, 0.28 + weight * 0.22, 0.9), weight);
  const secondary = mixHex('#181920', darkAnchorFromHex(firstStop, 0.2 + weight * 0.14), weight);
  const borderAlpha = (0.16 + weight * 0.2).toFixed(2);
  const sidebarAlpha = (0.14 + weight * 0.2).toFixed(2);
  const ringAlpha = (0.38 + weight * 0.25).toFixed(2);

  return {
    id: CUSTOM_THEME_ID,
    name: 'Custom Theme',
    tier: 'nectar',
    gradient: buildCustomGradient(colors),
    isLight: false,
    cssVars: {
      '--background': background,
      '--foreground': mixHex('#f4f4f5', lastStop, weight * 0.14),
      '--card': card,
      '--card-foreground': '#ffffff',
      '--popover': background,
      '--popover-foreground': '#f4f4f5',
      '--sidebar-background': sidebarBg,
      '--sidebar-foreground': mixHex('#e4e4e7', firstStop, weight * 0.18),
      '--sidebar-border': `rgba(${pr}, ${pg}, ${pb}, ${sidebarAlpha})`,
      '--sidebar-accent': sidebarAccent,
      '--border': `rgba(${ar}, ${ag}, ${ab}, ${borderAlpha})`,
      '--muted': muted,
      '--muted-foreground': mixHex('#a1a1aa', lastStop, weight * 0.35),
      '--accent': accent,
      '--accent-foreground': '#ffffff',
      '--input': muted,
      '--secondary': secondary,
      '--secondary-foreground': '#f4f4f5',
      '--primary': primaryToken,
      '--primary-foreground': primaryFg,
      '--sidebar-primary': primaryToken,
      '--sidebar-primary-foreground': primaryFg,
      '--primary-100': `${ph} ${Math.max(ps, 20)}% 20%`,
      '--primary-300': `${ph} ${Math.max(ps, 20)}% 65%`,
      '--ring': `rgba(${pr}, ${pg}, ${pb}, ${ringAlpha})`,
    },
  };
}

export function generateHarmoniousStopHex(baseHex: string): string {
  const [h, s, v] = hexToHsv(baseHex);
  const nextHue = (h + 52) % 360;
  const [r, g, b] = hsvToRgb(nextHue, Math.max(0.55, s), Math.max(0.7, v));
  return rgbToHex(r, g, b);
}

export function generateRandomCustomTheme(): CustomThemePreference {
  const count = Math.random() > 0.45 ? (Math.random() > 0.5 ? 3 : 2) : 1;
  const baseHue = Math.floor(Math.random() * 360);
  const colors: string[] = [];
  for (let i = 0; i < count; i++) {
    const h = (baseHue + i * (45 + Math.floor(Math.random() * 55))) % 360;
    const s = 0.58 + Math.random() * 0.35;
    const v = 0.72 + Math.random() * 0.25;
    const [r, g, b] = hsvToRgb(h, s, v);
    colors.push(rgbToHex(r, g, b));
  }
  return {
    appearance: Math.random() > 0.2 ? 'dark' : 'light',
    colors,
    intensity: 50 + Math.floor(Math.random() * 45),
  };
}
