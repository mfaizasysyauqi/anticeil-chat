import { resolveCssVarHex } from '@/shared/utils/color';

export interface DisplayNameStyleConfig {
  fontId: string;
  effectId: 'solid' | 'gradient' | 'neon' | 'toon' | 'pop' | 'gummy' | 'prism';
  color: string;
}

export interface FontOption {
  id: string;
  name: string;
  fontFamily: string;
  sample: string;
  isLimitedTime?: boolean;
}

export const FONT_OPTIONS: FontOption[] = [
  { id: 'sans', name: 'Modern Sans', fontFamily: 'system-ui, sans-serif', sample: 'Gg' },
  { id: 'serif', name: 'Classic Serif', fontFamily: 'Georgia, serif', sample: 'Gg' },
  { id: 'mono', name: 'Terminal Mono', fontFamily: '"Share Tech Mono", monospace', sample: 'Gg' },
  { id: 'gothic', name: 'Blackletter Gothic', fontFamily: '"UnifrakturMaguntia", serif', sample: 'Gg' },
  { id: 'pixel', name: 'Retro 8-Bit', fontFamily: '"Press Start 2P", monospace', sample: 'Gg' },
  { id: 'cursive', name: 'Elegant Script', fontFamily: '"Dancing Script", cursive', sample: 'Gg' },
  { id: 'bubble', name: 'Chubby Bubble', fontFamily: '"Fredoka", cursive', sample: 'Gg' },
  { id: 'cyber', name: 'Cyberpunk', fontFamily: '"Courier New", monospace', sample: 'Gg' },
  { id: 'roman', name: 'Imperial Roman', fontFamily: '"Cinzel", serif', sample: 'Gg' },
  { id: 'arcade', name: 'Arcade Pixel', fontFamily: '"VT323", monospace', sample: 'Gg' },
  { id: 'heavy', name: 'Bold Impact', fontFamily: 'Impact, sans-serif', sample: 'Gg' },
  { id: 'tech', name: 'Futuristic Tube', fontFamily: 'monospace', sample: 'Gg' },
];

export const LIMITED_TIME_FONT: FontOption = {
  id: 'vice_city',
  name: 'Vice City 2026',
  fontFamily: '"Impact", "Share Tech Mono", sans-serif',
  sample: 'ZMSTA',
  isLimitedTime: true,
};

export interface EffectOption {
  id: DisplayNameStyleConfig['effectId'];
  label: string;
}

export const EFFECT_OPTIONS: EffectOption[] = [
  { id: 'solid', label: 'Solid' },
  { id: 'gradient', label: 'Gradient' },
  { id: 'neon', label: 'Neon' },
  { id: 'toon', label: 'Toon' },
  { id: 'pop', label: 'Pop' },
  { id: 'gummy', label: 'Gummy' },
  { id: 'prism', label: 'Prism' },
];

export const COLOR_SWATCHES: string[] = [
  '#5865F2', // Discord Blurple
  '#23a55a', // Emerald Green
  '#00a8fc', // Sky Blue
  '#eb459e', // Magenta Pink
  '#f23f43', // Crimson Red
  '#f26522', // Tangerine Orange
  '#fee75c', // Golden Yellow
  '#ffffff', // Clean White
];

export const DEFAULT_STYLE_CONFIG: DisplayNameStyleConfig = {
  fontId: 'gothic',
  effectId: 'solid',
  color: '#f23f43',
};

export function parseDisplayNameStyle(raw?: string): DisplayNameStyleConfig {
  const defaultColor = resolveCssVarHex('--foreground');
  if (!raw || raw === 'default') {
    return { fontId: 'sans', effectId: 'solid', color: defaultColor };
  }
  if (raw === 'cyber') {
    return { fontId: 'cyber', effectId: 'neon', color: resolveCssVarHex('--accent-cyan') };
  }
  if (raw === 'retro') {
    return { fontId: 'serif', effectId: 'solid', color: resolveCssVarHex('--warning-solid') };
  }
  if (raw === 'gradient') {
    return { fontId: 'sans', effectId: 'gradient', color: resolveCssVarHex('--accent-teal') };
  }
  if (raw === 'mono') {
    return { fontId: 'mono', effectId: 'solid', color: resolveCssVarHex('--success-solid') };
  }
  if (raw.startsWith('{')) {
    try {
      const parsed = JSON.parse(raw);
      return {
        fontId: parsed.fontId || 'sans',
        effectId: parsed.effectId || 'solid',
        color: parsed.color || defaultColor,
      };
    } catch {}
  }
  return { fontId: 'sans', effectId: 'solid', color: defaultColor };
}

export function serializeDisplayNameStyle(config: DisplayNameStyleConfig): string {
  return JSON.stringify(config);
}

export function parseHexRgb(color?: string | null): [number, number, number] | null {
  if (!color) return null;
  const trimmed = color.trim();
  const hexMatch = trimmed.match(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/);
  if (hexMatch) {
    let hex = hexMatch[1];
    if (hex.length === 3) {
      hex = hex
        .split('')
        .map((c) => c + c)
        .join('');
    }
    return [
      parseInt(hex.slice(0, 2), 16),
      parseInt(hex.slice(2, 4), 16),
      parseInt(hex.slice(4, 6), 16),
    ];
  }
  const rgbMatch = trimmed.match(/^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})/i);
  if (rgbMatch) {
    return [
      Math.min(255, Number(rgbMatch[1])),
      Math.min(255, Number(rgbMatch[2])),
      Math.min(255, Number(rgbMatch[3])),
    ];
  }
  return null;
}

export function getRelativeLuminance([r, g, b]: [number, number, number]): number {
  const toLin = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
}

export function getContrastRatio(
  rgbA: [number, number, number],
  rgbB: [number, number, number],
): number {
  const lumA = getRelativeLuminance(rgbA);
  const lumB = getRelativeLuminance(rgbB);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return (lighter + 0.05) / (darker + 0.05);
}

export function isLightColor(color?: string | null): boolean | null {
  const rgb = parseHexRgb(color);
  if (!rgb) return null;
  const darkInk: [number, number, number] = [17, 18, 20];
  const whiteInk: [number, number, number] = [255, 255, 255];
  return getContrastRatio(rgb, darkInk) > getContrastRatio(rgb, whiteInk);
}

export function mixHexColors(colorA: string, colorB: string, t: number): string {
  const clamped = Math.max(0, Math.min(1, t));
  const a = parseHexRgb(colorA);
  const b = parseHexRgb(colorB);
  if (!a && !b) return resolveCssVarHex('--surface-elevated');
  if (!a) return colorB;
  if (!b) return colorA;
  const r = Math.round(a[0] + (b[0] - a[0]) * clamped);
  const g = Math.round(a[1] + (b[1] - a[1]) * clamped);
  const bl = Math.round(a[2] + (b[2] - a[2]) * clamped);
  return '#' + [r, g, bl].map((x) => x.toString(16).padStart(2, '0')).join('');
}

export function getContrastCssVars(isLight: boolean): React.CSSProperties {
  const fg = isLight ? '#111214' : '#ffffff';
  const mutedFg = isLight ? '#3f3f46' : '#e4e4e7';
  const secondary = isLight ? 'rgba(17, 18, 20, 0.08)' : 'rgba(255, 255, 255, 0.14)';
  const border = isLight ? 'rgba(17, 18, 20, 0.22)' : 'rgba(255, 255, 255, 0.24)';

  return {
    color: fg,
    '--foreground': fg,
    '--color-foreground': fg,
    '--card-foreground': fg,
    '--color-card-foreground': fg,
    '--muted-foreground': mutedFg,
    '--color-muted-foreground': mutedFg,
    '--secondary': secondary,
    '--color-secondary': secondary,
    '--secondary-foreground': fg,
    '--color-secondary-foreground': fg,
    '--border': border,
    '--color-border': border,
  } as React.CSSProperties;
}

export interface DisplayNameContrastOptions {
  isLightBackground?: boolean;
}

export function getDisplayNameInlineStyles(
  config: DisplayNameStyleConfig,
  options?: DisplayNameContrastOptions,
): React.CSSProperties {
  const font =
    config.fontId === 'vice_city'
      ? LIMITED_TIME_FONT
      : FONT_OPTIONS.find((f) => f.id === config.fontId) || FONT_OPTIONS[0];

  let resolvedColor = config.color;
  if (options?.isLightBackground !== undefined) {
    const surfaceRgb: [number, number, number] = options.isLightBackground
      ? [255, 255, 255]
      : [17, 18, 20];
    const colorRgb = parseHexRgb(config.color);
    if (colorRgb && getContrastRatio(colorRgb, surfaceRgb) < 3.0) {
      resolvedColor = options.isLightBackground ? '#111214' : '#ffffff';
    }
  }

  const base: React.CSSProperties = {
    fontFamily: font.fontFamily,
    color: resolvedColor,
  };

  const isLightBg = Boolean(options?.isLightBackground);

  switch (config.effectId) {
    case 'gradient': {
      const gradEnd = isLightBg ? '#111214' : '#ffffff';
      const gradStart =
        isLightBg && resolvedColor === '#111214' ? '#111214' : resolvedColor;
      const gradEndResolved =
        isLightBg && gradStart === '#111214' ? '#52525b' : gradEnd;
      return {
        ...base,
        backgroundImage: `linear-gradient(135deg, ${gradStart}, ${gradEndResolved})`,
        WebkitBackgroundClip: 'text',
        WebkitTextFillColor: 'transparent',
      };
    }
    case 'neon':
      return {
        ...base,
        textShadow: isLightBg
          ? `0 0 6px rgba(0,0,0,0.18), 0 0 12px ${resolvedColor}44`
          : `0 0 6px ${resolvedColor}, 0 0 14px ${resolvedColor}, 0 0 24px rgba(255,255,255,0.6)`,
      };
    case 'toon':
      return {
        ...base,
        textShadow: isLightBg
          ? `-1px -1px 0 rgba(255,255,255,0.9), 1px -1px 0 rgba(255,255,255,0.9), -1px 1px 0 rgba(255,255,255,0.9), 1px 1px 0 rgba(255,255,255,0.9), 0 2px 0 rgba(0,0,0,0.22)`
          : `-1px -1px 0 #000, 1px -1px 0 #000, -1px 1px 0 #000, 1px 1px 0 #000, 0 3px 0 #000`,
      };
    case 'pop':
      return {
        ...base,
        textShadow: isLightBg
          ? `2px 2px 0px rgba(0,0,0,0.22)`
          : `2px 2px 0px #000, 4px 4px 0px rgba(0,0,0,0.4)`,
      };
    case 'gummy':
      return {
        ...base,
        textShadow: isLightBg
          ? `0 1px 0 rgba(255,255,255,0.9), 0 2px 4px rgba(0,0,0,0.22)`
          : `0 1px 0 rgba(255,255,255,0.7), 0 -1px 0 rgba(0,0,0,0.5), 0 3px 6px rgba(0,0,0,0.6)`,
      };
    case 'prism':
      return {
        ...base,
        textShadow: isLightBg
          ? `-1.5px 0 #0284c7, 1.5px 0 #db2777`
          : `-2px 0 #00ffff, 2px 0 #ff00ff, 0 0 8px rgba(255,255,255,0.7)`,
      };
    case 'solid':
    default:
      return {
        ...base,
        textShadow: isLightBg ? 'none' : '0 1px 2px rgba(0,0,0,0.5)',
      };
  }
}

export function resolveDisplayNameInlineStyles(
  raw?: string | null,
  options?: DisplayNameContrastOptions,
): React.CSSProperties {
  if (!raw || raw === 'default') return {};
  return getDisplayNameInlineStyles(parseDisplayNameStyle(raw), options);
}

// Lightweight reactive cache so saved Display Name Styles update everywhere immediately
const displayNameStyleCache = new Map<string, string>();
const displayNameStyleListeners = new Set<() => void>();

export function setUserDisplayNameStyle(userId?: string | null, style?: string | null) {
  if (!userId || !style) return;
  if (displayNameStyleCache.get(userId) === style) return;
  displayNameStyleCache.set(userId, style);
  displayNameStyleListeners.forEach((cb) => cb());
}

export function getUserDisplayNameStyle(userId?: string | null): string | undefined {
  if (!userId) return undefined;
  return displayNameStyleCache.get(userId);
}

export function subscribeDisplayNameStyle(listener: () => void): () => void {
  displayNameStyleListeners.add(listener);
  return () => {
    displayNameStyleListeners.delete(listener);
  };
}

let displayNameStylesLoad: Promise<void> | null = null;

export function ensureDisplayNameStylesLoaded(): Promise<void> {
  if (!displayNameStylesLoad) {
    displayNameStylesLoad = import('@/core/network/api')
      .then(({ api }) => api.get<{ styles?: Record<string, string> }>('/v1/users/display-name-styles'))
      .then((res) => {
        for (const [userId, style] of Object.entries(res?.styles || {})) {
          setUserDisplayNameStyle(userId, style);
        }
      })
      .catch(() => undefined);
  }
  return displayNameStylesLoad;
}
