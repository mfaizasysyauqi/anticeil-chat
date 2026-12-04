import type React from 'react';
import {
  getContrastCssVars,
  isLightColor,
  mixHexColors,
} from './display-name-styles';

export type UserPresenceStatus = 'online' | 'idle' | 'dnd' | 'offline';
export type UserProfileDialogMode = 'self' | 'peer';
export type ProfileDialogAnchor = 'bottom-left' | 'top-right' | 'center';

export interface OpenUserProfilePopupDetail {
  userId: string;
  member?: any;
  anchor?: ProfileDialogAnchor;
  toggle?: boolean;
  source?: 'dm-header' | 'member-list' | 'chat';
}

export function openUserProfilePopup(detail: OpenUserProfilePopupDetail) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('anticeil:open-user-profile', { detail }));
  }
}

export interface ProfileThemeSurface {
  isCustomGradient: boolean;
  customPrimaryColor: string | null;
  customAccentColor: string | null;
  customCardStyle: React.CSSProperties | undefined;
  isLightBannerText: boolean;
  isLightUpperBody: boolean;
  isLightBioZone: boolean;
  isLightLowerBody: boolean;
}

export function resolveProfileThemeSurface(
  profileTheme?: string | null,
  bannerUrl?: string | null,
  bannerColor?: string | null,
): ProfileThemeSurface {
  const isCustomGradient = Boolean(
    profileTheme?.startsWith('custom:') || profileTheme?.startsWith('linear-gradient'),
  );
  const customColors = profileTheme?.match(/#[0-9a-fA-F]{3,8}/g) || [];
  const customPrimaryColor = customColors[0] || null;
  const customAccentColor = customColors[customColors.length - 1] || customPrimaryColor;

  const sampleGradientLight = (tPos: number): boolean => {
    if (!customPrimaryColor || !customAccentColor) return false;
    return Boolean(isLightColor(mixHexColors(customPrimaryColor, customAccentColor, tPos)));
  };

  const bannerZoneBg =
    isCustomGradient && customPrimaryColor && customAccentColor
      ? bannerUrl
        ? mixHexColors(customPrimaryColor, customAccentColor, 0.2)
        : mixHexColors(
            mixHexColors(customPrimaryColor, customAccentColor, 0.2),
            bannerColor || customPrimaryColor,
            0.2,
          )
      : !bannerUrl && bannerColor
        ? bannerColor
        : null;

  const isLightBannerText = bannerZoneBg ? Boolean(isLightColor(bannerZoneBg)) : false;
  const isLightUpperBody = isCustomGradient ? sampleGradientLight(0.45) : false;
  const isLightBioZone = isCustomGradient ? sampleGradientLight(0.68) : false;
  const isLightLowerBody = isCustomGradient ? sampleGradientLight(0.86) : false;

  const customCardStyle = isCustomGradient
    ? ({
        background: profileTheme?.startsWith('custom:')
          ? `linear-gradient(to bottom, ${profileTheme.replace('custom:', '')})`
          : profileTheme,
        ...getContrastCssVars(isLightUpperBody),
      } as React.CSSProperties)
    : undefined;

  return {
    isCustomGradient,
    customPrimaryColor,
    customAccentColor,
    customCardStyle,
    isLightBannerText,
    isLightUpperBody,
    isLightBioZone,
    isLightLowerBody,
  };
}

export const NAMEPLATE_OPTIONS = [
  { id: 'none', label: 'Default (Tanpa Nameplate)', icon: '🏷️' },
  { id: 'Cyber Teal', label: '⚡ Cyber Teal', icon: '⚡' },
  { id: 'Pixel Hive', label: '👾 Pixel Hive', icon: '👾' },
  { id: 'Midnight Void', label: '🌌 Midnight Void', icon: '🌌' },
  { id: 'Golden Honey', label: '🍯 Golden Honey', icon: '🍯' },
  { id: 'Crimson Neon', label: '🔴 Crimson Neon', icon: '🔴' },
];

export const FRAME_OPTIONS = [
  { id: 'none', label: 'Tanpa Frame' },
  { id: 'teal_ring', label: 'Teal Ring' },
  { id: 'gold_bee', label: 'Gold Bee' },
  { id: 'cyber_matrix', label: 'Cyber Matrix' },
  { id: 'sakura_blossom', label: 'Sakura Blossom' },
  { id: 'dark_void', label: 'Dark Void' },
];

export const EFFECT_OPTIONS = [
  { id: 'none', label: 'Tanpa Efek' },
  { id: 'teal_sparkles', label: 'Teal Sparkles ✨' },
  { id: 'fireflies', label: 'Fireflies 🌟' },
  { id: 'aurora_glow', label: 'Aurora Glow 🌌' },
];

export const THEME_OPTIONS = [
  { id: 'teal', label: 'Teal Mint', gradient: 'from-sidebar-primary/80 to-emerald-600/80' },
  { id: 'charcoal', label: 'Charcoal Dark', gradient: 'from-zinc-700/80 to-zinc-900/80' },
  { id: 'cyber', label: 'Cyber Neon', gradient: 'from-cyan-600/80 to-blue-700/80' },
  { id: 'emerald', label: 'Emerald Forest', gradient: 'from-emerald-600/80 to-teal-800/80' },
  { id: 'purple', label: 'Midnight Purple', gradient: 'from-purple-600/80 to-indigo-800/80' },
  { id: 'amber', label: 'Sunset Amber', gradient: 'from-amber-600/80 to-rose-700/80' },
];

export const AVATAR_DECORATION_OPTIONS = [
  { id: 'none', label: 'Tanpa Dekorasi', icon: '🚫' },
  { id: 'sakura', label: 'Sakura Petals Aura', icon: '🌸' },
  { id: 'cyber_crown', label: 'Cyberpunk Crown', icon: '👑' },
  { id: 'flame_aura', label: 'Inferno Flame Aura', icon: '🔥' },
  { id: 'gold_bee', label: 'Golden Hive Halo', icon: '🍯' },
  { id: 'dark_smoke', label: 'Midnight Dark Smoke', icon: '🌫️' },
  { id: 'angel_wings', label: 'Celestial Wings', icon: '🪽' },
];

export const DISPLAY_NAME_STYLE_OPTIONS = [
  { id: 'default', label: 'Default' },
  { id: 'cyber', label: 'Cyberpunk Neon' },
  { id: 'retro', label: 'Retro Serif' },
  { id: 'gradient', label: 'Teal Gradient' },
  { id: 'mono', label: 'Terminal Mono' },
];

const FRAME_RING_MAP: Record<string, string> = {
  teal_ring: 'ring-4 ring-sidebar-primary ring-offset-2 ring-offset-card',
  gold_bee: 'ring-4 ring-amber-400 ring-offset-2 ring-offset-card',
  cyber_matrix: 'ring-4 ring-cyan-400 ring-offset-2 ring-offset-card animate-pulse',
  sakura_blossom: 'ring-4 ring-pink-400 ring-offset-2 ring-offset-card',
  dark_void: 'ring-4 ring-violet-600 ring-offset-2 ring-offset-card',
};

const FRAME_CARD_BORDER_MAP: Record<string, string> = {
  teal_ring: 'border-2 border-cyan-400/90 shadow-[0_0_24px_rgba(34,211,238,0.4)]',
  gold_bee: 'border-2 border-amber-400/90 shadow-[0_0_24px_rgba(251,191,36,0.35)]',
  cyber_matrix: 'border-2 border-emerald-400/90 shadow-[0_0_24px_rgba(52,211,153,0.35)]',
  sakura_blossom: 'border-2 border-pink-400/90 shadow-[0_0_24px_rgba(244,114,182,0.35)]',
  dark_void: 'border-2 border-violet-500/90 shadow-[0_0_24px_rgba(139,92,246,0.35)]',
};

export const PROFILE_EFFECT_BG_MAP: Record<string, string> = {
  teal_sparkles: 'bg-gradient-to-b from-cyan-500/25 via-teal-500/15 to-indigo-900/35',
  fireflies: 'bg-gradient-to-b from-amber-500/25 via-yellow-500/15 to-orange-950/35',
  aurora_glow: 'bg-gradient-to-b from-purple-500/25 via-pink-500/20 to-emerald-900/35',
};

export function isCosmeticMediaUrl(val?: string | null): boolean {
  if (!val || typeof val !== 'string') return false;
  return (
    val.startsWith('http://') ||
    val.startsWith('https://') ||
    val.startsWith('data:image') ||
    val.startsWith('/')
  );
}

export function resolveCosmeticMediaUrl(
  slot: 'avatarDecoration' | 'nameplate' | 'profileEffect' | 'profileFrame',
  id?: string | null,
  customUrls?: Record<string, string> | null,
): string | null {
  if (isCosmeticMediaUrl(id)) return id!;
  const mapped = customUrls?.[slot];
  return isCosmeticMediaUrl(mapped) ? mapped! : null;
}

export function getProfileFrameClassName(
  frameId?: string | null,
  variant: 'ring' | 'border' = 'ring',
): string {
  if (!frameId || frameId === 'none') return '';
  if (variant === 'border') {
    return FRAME_CARD_BORDER_MAP[frameId] || 'border-2 border-primary/80 shadow-[0_0_20px_hsl(var(--primary)/0.3)]';
  }
  return FRAME_RING_MAP[frameId] || '';
}
