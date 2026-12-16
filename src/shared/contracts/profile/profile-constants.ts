import type React from 'react';
import {
  getContrastCssVars,
  isLightColor,
  mixHexColors,
} from '@/shared/utils/display-name-styles';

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
  { id: 'none', label: 'Default (Tanpa Nameplate)', icon: 'tag' },
  { id: 'Cyber Teal', label: 'Cyber Teal', icon: 'zap' },
  { id: 'Pixel Hive', label: 'Pixel Hive', icon: 'ghost' },
  { id: 'Midnight Void', label: 'Midnight Void', icon: 'orbit' },
  { id: 'Golden Honey', label: 'Golden Honey', icon: 'honey' },
  { id: 'Crimson Neon', label: 'Crimson Neon', icon: 'circle' },
];

export interface BuiltinBlenderMediaSet {
  apng: string;
  webp: string;
  png: string;
  webm?: string;
}

const COSMETIC_ASSET_VERSION = '20261216_r38';

function blenderMediaSet(id: string): BuiltinBlenderMediaSet {
  const q = `?v=${COSMETIC_ASSET_VERSION}`;
  return {
    apng: `/shop/blender/${id}.apng${q}`,
    webp: `/shop/blender/${id}.webp${q}`,
    png: `/shop/blender/${id}.png${q}`,
  };
}

export const BLENDER_COSMETIC_MEDIA: Record<string, BuiltinBlenderMediaSet> = {
  sleepy_kitty: blenderMediaSet('sleepy_kitty'),
  stellar_monocle: blenderMediaSet('stellar_monocle'),
  crimson_kitsune: blenderMediaSet('crimson_kitsune'),
  aurora_tiara: blenderMediaSet('aurora_tiara'),
  froggy_lily: blenderMediaSet('froggy_lily'),
  cherry_breeze: blenderMediaSet('cherry_breeze'),
  jade_bonsai: blenderMediaSet('jade_bonsai'),
  midnight_cat_walk: blenderMediaSet('midnight_cat_walk'),
  koi_serenity: blenderMediaSet('koi_serenity'),
  sunset_torii: blenderMediaSet('sunset_torii'),
  moss_terrarium: blenderMediaSet('moss_terrarium'),
  gilded_botanical_frame: blenderMediaSet('gilded_botanical_frame'),
  obsidian_katana_frame: blenderMediaSet('obsidian_katana_frame'),
  crimson_lantern_frame: blenderMediaSet('crimson_lantern_frame'),
  starlight_curtain: blenderMediaSet('starlight_curtain'),
  golden_petals_fx: blenderMediaSet('golden_petals_fx'),
  jade_fireflies_fx: blenderMediaSet('jade_fireflies_fx'),
  void_horns: blenderMediaSet('void_horns'),
  lava_forge_plate: blenderMediaSet('lava_forge_plate'),
  prism_wave_plate: blenderMediaSet('prism_wave_plate'),
  crystal_seraph_frame: blenderMediaSet('crystal_seraph_frame'),
  amber_stag_frame: blenderMediaSet('amber_stag_frame'),
  cyber_glitch_fx: blenderMediaSet('cyber_glitch_fx'),
  meteor_shower_fx: blenderMediaSet('meteor_shower_fx'),
  witch_hat_deco: blenderMediaSet('witch_hat_deco'),
  neon_arcade_plate: blenderMediaSet('neon_arcade_plate'),
  skeleton_crown_deco: blenderMediaSet('skeleton_crown_deco'),
  skeleton_ribcage_frame: blenderMediaSet('skeleton_ribcage_frame'),
  skeleton_crypt_plate: blenderMediaSet('skeleton_crypt_plate'),
  skeleton_soul_fx: blenderMediaSet('skeleton_soul_fx'),
  skeleton_reaper_bundle: blenderMediaSet('skeleton_reaper_bundle'),
  black_cat_ears_deco: blenderMediaSet('black_cat_ears_deco'),
  black_cat_prowl_frame: blenderMediaSet('black_cat_prowl_frame'),
  black_cat_moon_plate: blenderMediaSet('black_cat_moon_plate'),
  black_cat_paws_fx: blenderMediaSet('black_cat_paws_fx'),
  black_cat_bundle: blenderMediaSet('black_cat_bundle'),
  knight_helm_deco: blenderMediaSet('knight_helm_deco'),
  knight_bastion_frame: blenderMediaSet('knight_bastion_frame'),
  knight_herald_plate: blenderMediaSet('knight_herald_plate'),
  knight_slash_fx: blenderMediaSet('knight_slash_fx'),
  knight_vanguard_bundle: blenderMediaSet('knight_vanguard_bundle'),
  autumn_leaf_crown_deco: blenderMediaSet('autumn_leaf_crown_deco'),
  autumn_wood_frame: blenderMediaSet('autumn_wood_frame'),
  autumn_maple_plate: blenderMediaSet('autumn_maple_plate'),
  autumn_gust_fx: blenderMediaSet('autumn_gust_fx'),
  autumn_harvest_bundle: blenderMediaSet('autumn_harvest_bundle'),
  summer_hibiscus_deco: blenderMediaSet('summer_hibiscus_deco'),
  summer_coast_frame: blenderMediaSet('summer_coast_frame'),
  summer_sunset_plate: blenderMediaSet('summer_sunset_plate'),
  summer_sunburst_fx: blenderMediaSet('summer_sunburst_fx'),
  summer_sunlit_bundle: blenderMediaSet('summer_sunlit_bundle'),
  ghost_boo_deco: blenderMediaSet('ghost_boo_deco'),
  ghost_haunt_frame: blenderMediaSet('ghost_haunt_frame'),
  ghost_boo_plate: blenderMediaSet('ghost_boo_plate'),
  ghost_haunt_fx: blenderMediaSet('ghost_haunt_fx'),
  ghost_phantom_bundle: blenderMediaSet('ghost_phantom_bundle'),
  winter_snowflake_deco: blenderMediaSet('winter_snowflake_deco'),
  winter_glacier_frame: blenderMediaSet('winter_glacier_frame'),
  winter_aurora_plate: blenderMediaSet('winter_aurora_plate'),
  winter_blizzard_fx: blenderMediaSet('winter_blizzard_fx'),
  winter_frost_bundle: blenderMediaSet('winter_frost_bundle'),
  spring_blossom_deco: blenderMediaSet('spring_blossom_deco'),
  spring_vine_frame: blenderMediaSet('spring_vine_frame'),
  spring_meadow_plate: blenderMediaSet('spring_meadow_plate'),
  spring_petal_fx: blenderMediaSet('spring_petal_fx'),
  spring_bloom_bundle: blenderMediaSet('spring_bloom_bundle'),
  king_crown_deco: blenderMediaSet('king_crown_deco'),
  king_throne_frame: blenderMediaSet('king_throne_frame'),
  king_royal_plate: blenderMediaSet('king_royal_plate'),
  king_scepter_fx: blenderMediaSet('king_scepter_fx'),
  king_sovereign_bundle: blenderMediaSet('king_sovereign_bundle'),
  queen_tiara_deco: blenderMediaSet('queen_tiara_deco'),
  queen_regalia_frame: blenderMediaSet('queen_regalia_frame'),
  queen_velvet_plate: blenderMediaSet('queen_velvet_plate'),
  queen_radiance_fx: blenderMediaSet('queen_radiance_fx'),
  queen_empress_bundle: blenderMediaSet('queen_empress_bundle'),
  chess_knight_deco: blenderMediaSet('chess_knight_deco'),
  chess_board_frame: blenderMediaSet('chess_board_frame'),
  chess_checkmate_plate: blenderMediaSet('chess_checkmate_plate'),
  chess_gambit_fx: blenderMediaSet('chess_gambit_fx'),
  chess_grandmaster_bundle: blenderMediaSet('chess_grandmaster_bundle'),
  farmer_hat_deco: blenderMediaSet('farmer_hat_deco'),
  farmer_barn_frame: blenderMediaSet('farmer_barn_frame'),
  farmer_meadow_plate: blenderMediaSet('farmer_meadow_plate'),
  farmer_harvest_fx: blenderMediaSet('farmer_harvest_fx'),
  farmer_harvest_bundle: blenderMediaSet('farmer_harvest_bundle'),
  idn_garuda_deco: blenderMediaSet('idn_garuda_deco'),
  idn_batik_frame: blenderMediaSet('idn_batik_frame'),
  idn_nusantara_plate: blenderMediaSet('idn_nusantara_plate'),
  idn_pusaka_fx: blenderMediaSet('idn_pusaka_fx'),
  idn_nusantara_bundle: blenderMediaSet('idn_nusantara_bundle'),
  jpn_kabuto_deco: blenderMediaSet('jpn_kabuto_deco'),
  jpn_torii_frame: blenderMediaSet('jpn_torii_frame'),
  jpn_origami_plate: blenderMediaSet('jpn_origami_plate'),
  jpn_lantern_fx: blenderMediaSet('jpn_lantern_fx'),
  jpn_shogun_bundle: blenderMediaSet('jpn_shogun_bundle'),
};

export function getBuiltinBlenderMedia(id?: string | null): BuiltinBlenderMediaSet | null {
  if (!id || id === 'none') return null;
  return BLENDER_COSMETIC_MEDIA[id] || null;
}

export const FRAME_OPTIONS = [
  { id: 'none', label: 'Tanpa Frame' },
  { id: 'gilded_botanical_frame', label: 'Botanical Filigree' },
  { id: 'obsidian_katana_frame', label: 'Obsidian Prism' },
  { id: 'crimson_lantern_frame', label: 'Lantern Silk' },
  { id: 'crystal_seraph_frame', label: 'Seraph Wings' },
  { id: 'amber_stag_frame', label: 'Amber Stag' },
  { id: 'skeleton_ribcage_frame', label: 'Ossuary Frame' },
  { id: 'black_cat_prowl_frame', label: 'Midnight Cat Frame' },
  { id: 'knight_bastion_frame', label: 'Bastion Shield Frame' },
  { id: 'autumn_wood_frame', label: 'Amberwood Frame' },
  { id: 'summer_coast_frame', label: 'Coral Wave Frame' },
  { id: 'ghost_haunt_frame', label: 'Ectoplasm Frame' },
  { id: 'winter_glacier_frame', label: 'Glacial Crystal Frame' },
  { id: 'spring_vine_frame', label: 'Verdant Vine Frame' },
  { id: 'king_throne_frame', label: 'Sovereign Gilded Frame' },
  { id: 'queen_regalia_frame', label: 'Empress Filigree Frame' },
  { id: 'chess_board_frame', label: 'Grandmaster Gambit Frame' },
  { id: 'farmer_barn_frame', label: 'Homestead Barn Frame' },
  { id: 'idn_batik_frame', label: 'Nusantara Pusaka Frame' },
  { id: 'jpn_torii_frame', label: 'Crimson Torii Frame' },
];

export const EFFECT_OPTIONS = [
  { id: 'none', label: 'Tanpa Efek' },
  { id: 'starlight_curtain', label: 'Prism Veil' },
  { id: 'golden_petals_fx', label: 'Autumn Drift' },
  { id: 'jade_fireflies_fx', label: 'Firefly Hollow' },
  { id: 'cyber_glitch_fx', label: 'Cyber Glitch' },
  { id: 'meteor_shower_fx', label: 'Meteor Shower' },
  { id: 'skeleton_soul_fx', label: 'Soul Wisp' },
  { id: 'black_cat_paws_fx', label: 'Phantom Paws' },
  { id: 'knight_slash_fx', label: 'Valor Slash' },
  { id: 'autumn_gust_fx', label: 'Maple Gust' },
  { id: 'summer_sunburst_fx', label: 'Sunburst Splash' },
  { id: 'ghost_haunt_fx', label: 'Phantom Boo!' },
  { id: 'winter_blizzard_fx', label: 'Snowfall Flurry' },
  { id: 'spring_petal_fx', label: 'Petal Breeze' },
  { id: 'king_scepter_fx', label: 'Royal Decree' },
  { id: 'queen_radiance_fx', label: 'Empress Radiance' },
  { id: 'chess_gambit_fx', label: 'Checkmate Gambit' },
  { id: 'farmer_harvest_fx', label: 'Harvest Bounty' },
  { id: 'idn_pusaka_fx', label: 'Nusantara Pusaka' },
  { id: 'jpn_lantern_fx', label: 'Origami & Lanterns' },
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
  { id: 'none', label: 'Tanpa Dekorasi', icon: 'ban' },
  { id: 'sleepy_kitty', label: 'Sleepy Kitty', icon: 'cat' },
  { id: 'stellar_monocle', label: 'Astral Loupe', icon: 'telescope' },
  { id: 'froggy_lily', label: 'Pond Sprout', icon: 'leaf' },
  { id: 'cherry_breeze', label: 'Sakura Twigs', icon: 'flower' },
  { id: 'crimson_kitsune', label: 'Kitsune Mask', icon: 'sparkles' },
  { id: 'jade_bonsai', label: 'Jade Bonsai', icon: 'leaf' },
  { id: 'aurora_tiara', label: 'Frost Tiara', icon: 'sparkles' },
  { id: 'void_horns', label: 'Obsidian Horns', icon: 'sparkles' },
  { id: 'witch_hat_deco', label: 'Mystic Witch Hat', icon: 'sparkles' },
  { id: 'skeleton_crown_deco', label: 'Bone Crown', icon: 'sparkles' },
  { id: 'black_cat_ears_deco', label: 'Velvet Cat Ears', icon: 'cat' },
  { id: 'knight_helm_deco', label: 'Paladin Crest Helm', icon: 'sparkles' },
  { id: 'autumn_leaf_crown_deco', label: 'Maple Crown', icon: 'leaf' },
  { id: 'summer_hibiscus_deco', label: 'Sunlit Hibiscus', icon: 'sparkles' },
  { id: 'ghost_boo_deco', label: 'Floating Boo', icon: 'sparkles' },
  { id: 'winter_snowflake_deco', label: 'Frostfall Crown', icon: 'sparkles' },
  { id: 'spring_blossom_deco', label: 'Sakura Meadow Crown', icon: 'flower' },
  { id: 'king_crown_deco', label: 'Sovereign Imperial Crown', icon: 'crown' },
  { id: 'queen_tiara_deco', label: 'Empress Diadem Tiara', icon: 'crown' },
  { id: 'chess_knight_deco', label: 'Grandmaster Knight Crest', icon: 'sparkles' },
  { id: 'farmer_hat_deco', label: 'Straw Sunhat & Wheat', icon: 'leaf' },
  { id: 'idn_garuda_deco', label: 'Nusantara Siger Crown', icon: 'crown' },
  { id: 'jpn_kabuto_deco', label: 'Shogun Kabuto Crest', icon: 'sparkles' },
];

export const DISPLAY_NAME_STYLE_OPTIONS = [
  { id: 'default', label: 'Default' },
  { id: 'cyber', label: 'Cyberpunk Neon' },
  { id: 'retro', label: 'Retro Serif' },
  { id: 'gradient', label: 'Teal Gradient' },
  { id: 'mono', label: 'Terminal Mono' },
];

const FRAME_RING_MAP: Record<string, string> = {
  gilded_botanical_frame: 'ring-2 ring-amber-400/80 ring-offset-2 ring-offset-card',
  obsidian_katana_frame: 'ring-2 ring-cyan-400/75 ring-offset-2 ring-offset-card',
  crimson_lantern_frame: 'ring-2 ring-rose-500/80 ring-offset-2 ring-offset-card',
  crystal_seraph_frame: 'ring-2 ring-sky-300/80 ring-offset-2 ring-offset-card',
  amber_stag_frame: 'ring-2 ring-amber-500/80 ring-offset-2 ring-offset-card',
  skeleton_ribcage_frame: 'ring-2 ring-teal-300/80 ring-offset-2 ring-offset-card',
  black_cat_prowl_frame: 'ring-2 ring-amber-400/80 ring-offset-2 ring-offset-card',
  knight_bastion_frame: 'ring-2 ring-sky-400/80 ring-offset-2 ring-offset-card',
  autumn_wood_frame: 'ring-2 ring-orange-400/80 ring-offset-2 ring-offset-card',
  summer_coast_frame: 'ring-2 ring-cyan-400/80 ring-offset-2 ring-offset-card',
  ghost_haunt_frame: 'ring-2 ring-teal-400/80 ring-offset-2 ring-offset-card',
  winter_glacier_frame: 'ring-2 ring-sky-400/80 ring-offset-2 ring-offset-card',
  spring_vine_frame: 'ring-2 ring-emerald-400/80 ring-offset-2 ring-offset-card',
  king_throne_frame: 'ring-2 ring-amber-400/85 ring-offset-2 ring-offset-card',
  queen_regalia_frame: 'ring-2 ring-fuchsia-400/85 ring-offset-2 ring-offset-card',
  chess_board_frame: 'ring-2 ring-amber-400/85 ring-offset-2 ring-offset-card',
  farmer_barn_frame: 'ring-2 ring-amber-500/80 ring-offset-2 ring-offset-card',
  idn_batik_frame: 'ring-2 ring-red-500/80 ring-offset-2 ring-offset-card',
  jpn_torii_frame: 'ring-2 ring-rose-500/80 ring-offset-2 ring-offset-card',
};

const FRAME_CARD_BORDER_MAP: Record<string, string> = {
  gilded_botanical_frame: 'border border-amber-400/60 shadow-[0_0_20px_rgba(251,191,36,0.25)]',
  obsidian_katana_frame: 'border border-cyan-400/55 shadow-[0_0_18px_rgba(34,211,238,0.20)]',
  crimson_lantern_frame: 'border border-rose-500/65 shadow-[0_0_20px_rgba(244,63,94,0.24)]',
  crystal_seraph_frame: 'border border-sky-300/65 shadow-[0_0_20px_rgba(125,211,252,0.25)]',
  amber_stag_frame: 'border border-amber-500/65 shadow-[0_0_20px_rgba(245,158,11,0.25)]',
  skeleton_ribcage_frame: 'border border-teal-300/65 shadow-[0_0_20px_rgba(94,234,212,0.24)]',
  black_cat_prowl_frame: 'border border-amber-400/65 shadow-[0_0_20px_rgba(251,191,36,0.24)]',
  knight_bastion_frame: 'border border-sky-400/65 shadow-[0_0_20px_rgba(56,189,248,0.24)]',
  autumn_wood_frame: 'border border-orange-400/65 shadow-[0_0_20px_rgba(251,146,60,0.24)]',
  summer_coast_frame: 'border border-cyan-400/65 shadow-[0_0_20px_rgba(34,211,238,0.24)]',
  ghost_haunt_frame: 'border border-teal-400/65 shadow-[0_0_20px_rgba(45,212,191,0.24)]',
  winter_glacier_frame: 'border border-sky-400/65 shadow-[0_0_20px_rgba(56,189,248,0.24)]',
  spring_vine_frame: 'border border-emerald-400/65 shadow-[0_0_20px_rgba(52,211,153,0.24)]',
  king_throne_frame: 'border border-amber-400/70 shadow-[0_0_22px_rgba(251,191,36,0.28)]',
  queen_regalia_frame: 'border border-fuchsia-400/70 shadow-[0_0_22px_rgba(232,121,249,0.28)]',
  chess_board_frame: 'border border-amber-400/70 shadow-[0_0_22px_rgba(251,191,36,0.28)]',
  farmer_barn_frame: 'border border-amber-500/70 shadow-[0_0_22px_rgba(245,158,11,0.26)]',
  idn_batik_frame: 'border border-red-500/70 shadow-[0_0_22px_rgba(239,68,68,0.26)]',
  jpn_torii_frame: 'border border-rose-500/70 shadow-[0_0_22px_rgba(244,63,94,0.26)]',
};

export const PROFILE_EFFECT_BG_MAP: Record<string, string> = {
  starlight_curtain: 'bg-gradient-to-b from-sky-500/10 via-transparent to-indigo-900/15',
  golden_petals_fx: 'bg-gradient-to-b from-amber-500/10 via-transparent to-orange-950/15',
  jade_fireflies_fx: 'bg-gradient-to-b from-emerald-500/10 via-transparent to-teal-950/15',
  cyber_glitch_fx: 'bg-gradient-to-b from-fuchsia-500/12 via-transparent to-cyan-900/15',
  meteor_shower_fx: 'bg-gradient-to-b from-amber-400/12 via-transparent to-sky-900/18',
  skeleton_soul_fx: 'bg-gradient-to-b from-teal-400/12 via-transparent to-slate-900/20',
  black_cat_paws_fx: 'bg-gradient-to-b from-amber-500/10 via-transparent to-zinc-950/20',
  knight_slash_fx: 'bg-gradient-to-b from-sky-500/12 via-transparent to-amber-500/12',
  autumn_gust_fx: 'bg-gradient-to-b from-orange-500/12 via-transparent to-amber-900/18',
  summer_sunburst_fx: 'bg-gradient-to-b from-cyan-400/12 via-transparent to-amber-500/14',
  ghost_haunt_fx: 'bg-gradient-to-b from-teal-400/12 via-transparent to-purple-900/18',
  winter_blizzard_fx: 'bg-gradient-to-b from-sky-400/12 via-transparent to-cyan-900/18',
  spring_petal_fx: 'bg-gradient-to-b from-pink-400/12 via-transparent to-emerald-900/18',
  king_scepter_fx: 'bg-gradient-to-b from-amber-400/12 via-transparent to-rose-950/20',
  queen_radiance_fx: 'bg-gradient-to-b from-fuchsia-400/12 via-transparent to-purple-950/20',
  chess_gambit_fx: 'bg-gradient-to-b from-amber-400/10 via-transparent to-slate-950/22',
  farmer_harvest_fx: 'bg-gradient-to-b from-amber-400/12 via-transparent to-lime-950/20',
  idn_pusaka_fx: 'bg-gradient-to-b from-red-500/12 via-transparent to-amber-950/20',
  jpn_lantern_fx: 'bg-gradient-to-b from-rose-500/12 via-transparent to-orange-950/20',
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
  const builtin = getBuiltinBlenderMedia(id);
  if (builtin) return builtin.apng;
  const mapped = customUrls?.[slot];
  if (isCosmeticMediaUrl(mapped)) return mapped!;
  return null;
}

/**
 * True when a cosmetic renders media that is not one of its bundled Blender exports
 * (for example a database-uploaded still or animation). Only then can the resting
 * still and the animated file disagree, so only then is it worth capturing frame 0.
 */
export function hasCustomCosmeticMedia(
  builtin: BuiltinBlenderMediaSet | null | undefined,
  urls: { imageUrl?: string | null; webpUrl?: string | null; staticUrl?: string | null },
): boolean {
  const { imageUrl, webpUrl, staticUrl } = urls;
  return Boolean(
    (imageUrl && imageUrl !== builtin?.apng) ||
      (webpUrl && webpUrl !== builtin?.webp) ||
      (staticUrl && staticUrl !== builtin?.png),
  );
}

export type FrameShape = 'circle' | 'squircle' | 'rounded-square';

export function getProfileFrameClassName(
  frameId?: string | null,
  variant: 'ring' | 'border' = 'ring',
  shape?: FrameShape
): string {
  if (!frameId || frameId === 'none') return '';
  
  const baseStyle = variant === 'border'
    ? FRAME_CARD_BORDER_MAP[frameId] || 'border-2 border-primary/80 shadow-[0_0_20px_hsl(var(--primary)/0.3)]'
    : FRAME_RING_MAP[frameId] || '';
  
  // Apply shape-specific border radius overrides
  if (variant === 'border' && shape) {
    const shapeRadiusMap: Record<FrameShape, string> = {
      'circle': 'rounded-full',
      'squircle': 'rounded-xl',
      'rounded-square': 'rounded-xl',
    };
    const shapeRadius = shapeRadiusMap[shape];
    if (shapeRadius) {
      // Replace any existing rounded-* classes with the shape-specific one
      return baseStyle.replace(/rounded-(full|xl|2xl|lg|md|sm|\[.*?\])/g, '').trim() + ' ' + shapeRadius;
    }
  }
  
  return baseStyle;
}
