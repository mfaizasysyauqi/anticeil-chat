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

export interface BuiltinBlenderMediaSet {
  apng: string;
  webp: string;
  png: string;
  webm: string;
}

function blenderMediaSet(id: string): BuiltinBlenderMediaSet {
  return {
    apng: `/shop/blender/${id}.apng`,
    webp: `/shop/blender/${id}.webp`,
    png: `/shop/blender/${id}.png`,
    webm: `/shop/blender/${id}.webm`,
  };
}

export const BLENDER_COSMETIC_MEDIA: Record<string, BuiltinBlenderMediaSet> = {
  chrono_visor_3d: blenderMediaSet('chrono_visor_3d'),
  celestial_halo_3d: blenderMediaSet('celestial_halo_3d'),
  plasma_vortex_3d: blenderMediaSet('plasma_vortex_3d'),
  sakura_prism_3d: blenderMediaSet('sakura_prism_3d'),
  azure_circuit_plate: blenderMediaSet('azure_circuit_plate'),
  nebula_crystal_plate: blenderMediaSet('nebula_crystal_plate'),
  hive_prism_plate: blenderMediaSet('hive_prism_plate'),
  gold_bee: blenderMediaSet('gold_bee'),
  obsidian_cyber_frame: blenderMediaSet('obsidian_cyber_frame'),
  azure_shards_fx: blenderMediaSet('azure_shards_fx'),
  solar_fireflies_fx: blenderMediaSet('solar_fireflies_fx'),
  dew_apprentice_badge: blenderMediaSet('dew_apprentice_badge'),
};

export function getBuiltinBlenderMedia(id?: string | null): BuiltinBlenderMediaSet | null {
  if (!id || id === 'none') return null;
  return BLENDER_COSMETIC_MEDIA[id] || null;
}

export const FRAME_OPTIONS = [
  { id: 'none', label: 'Tanpa Frame' },
  { id: 'gold_bee', label: 'Golden Hive Frame' },
  { id: 'obsidian_cyber_frame', label: 'Obsidian Volt Frame' },
];

export const EFFECT_OPTIONS = [
  { id: 'none', label: 'Tanpa Efek' },
  { id: 'azure_shards_fx', label: 'Azure Shards Rain' },
  { id: 'solar_fireflies_fx', label: 'Solar Fireflies Swarm' },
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
  { id: 'chrono_visor_3d', label: 'Chrono Cyber Visor', icon: '🕶️' },
  { id: 'celestial_halo_3d', label: 'Seraphic Gold Halo', icon: '👑' },
  { id: 'plasma_vortex_3d', label: 'Plasma Vortex Ring', icon: '⚡' },
  { id: 'sakura_prism_3d', label: 'Sakura Crystal Orbit', icon: '🌸' },
];

export const DISPLAY_NAME_STYLE_OPTIONS = [
  { id: 'default', label: 'Default' },
  { id: 'cyber', label: 'Cyberpunk Neon' },
  { id: 'retro', label: 'Retro Serif' },
  { id: 'gradient', label: 'Teal Gradient' },
  { id: 'mono', label: 'Terminal Mono' },
];

const FRAME_RING_MAP: Record<string, string> = {
  gold_bee: 'ring-4 ring-amber-400 ring-offset-2 ring-offset-card',
  obsidian_cyber_frame: 'ring-4 ring-cyan-400 ring-offset-2 ring-offset-card',
};

const FRAME_CARD_BORDER_MAP: Record<string, string> = {
  gold_bee: 'border-2 border-amber-400/90 shadow-[0_0_24px_rgba(251,191,36,0.35)]',
  obsidian_cyber_frame: 'border-2 border-cyan-400/90 shadow-[0_0_24px_rgba(34,211,238,0.4)]',
};

export const PROFILE_EFFECT_BG_MAP: Record<string, string> = {
  azure_shards_fx: 'bg-gradient-to-b from-cyan-500/15 via-transparent to-indigo-900/25',
  solar_fireflies_fx: 'bg-gradient-to-b from-amber-500/15 via-transparent to-orange-950/25',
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
  if (isCosmeticMediaUrl(mapped)) return mapped!;
  const builtin = getBuiltinBlenderMedia(id);
  return builtin ? builtin.apng : null;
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
