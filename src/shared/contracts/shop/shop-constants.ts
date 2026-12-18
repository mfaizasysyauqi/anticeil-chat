import React from 'react';
import { ANT_APPS } from '@/shared/contracts/ant-apps/ant-apps-registry';
import type { AntAppDefinition } from '@/shared/contracts/voice/voice-ant-apps';
import type { ContentIconName } from '@/shared/contracts/icons/content-icon';

// Discord-style 1:1 Filter Definitions
export const SHOP_BUNDLE_CHILDREN: Record<string, readonly string[]> = {
  skeleton_reaper_bundle: [
    'skeleton_crown_deco',
    'skeleton_ribcage_frame',
    'skeleton_crypt_plate',
    'skeleton_soul_fx',
  ],
  black_cat_bundle: [
    'black_cat_ears_deco',
    'black_cat_prowl_frame',
    'black_cat_moon_plate',
    'black_cat_paws_fx',
  ],
  knight_vanguard_bundle: [
    'knight_helm_deco',
    'knight_bastion_frame',
    'knight_herald_plate',
    'knight_slash_fx',
  ],
  autumn_harvest_bundle: [
    'autumn_leaf_crown_deco',
    'autumn_wood_frame',
    'autumn_maple_plate',
    'autumn_gust_fx',
  ],
  summer_sunlit_bundle: [
    'summer_hibiscus_deco',
    'summer_coast_frame',
    'summer_sunset_plate',
    'summer_sunburst_fx',
  ],
  ghost_phantom_bundle: [
    'ghost_boo_deco',
    'ghost_haunt_frame',
    'ghost_boo_plate',
    'ghost_haunt_fx',
  ],
  winter_frost_bundle: [
    'winter_snowflake_deco',
    'winter_glacier_frame',
    'winter_aurora_plate',
    'winter_blizzard_fx',
  ],
  spring_bloom_bundle: [
    'spring_blossom_deco',
    'spring_vine_frame',
    'spring_meadow_plate',
    'spring_petal_fx',
  ],
  king_sovereign_bundle: [
    'king_crown_deco',
    'king_throne_frame',
    'king_royal_plate',
    'king_scepter_fx',
  ],
  queen_empress_bundle: [
    'queen_tiara_deco',
    'queen_regalia_frame',
    'queen_velvet_plate',
    'queen_radiance_fx',
  ],
  chess_grandmaster_bundle: [
    'chess_knight_deco',
    'chess_board_frame',
    'chess_checkmate_plate',
    'chess_gambit_fx',
  ],
  farmer_harvest_bundle: [
    'farmer_hat_deco',
    'farmer_barn_frame',
    'farmer_meadow_plate',
    'farmer_harvest_fx',
  ],
  idn_nusantara_bundle: [
    'idn_garuda_deco',
    'idn_batik_frame',
    'idn_nusantara_plate',
    'idn_pusaka_fx',
  ],
  jpn_shogun_bundle: [
    'jpn_kabuto_deco',
    'jpn_torii_frame',
    'jpn_origami_plate',
    'jpn_lantern_fx',
  ],
  capybara_bundle: [
    'capybara_ear_deco',
    'capybara_pool_frame',
    'capybara_river_plate',
    'capybara_splash_fx',
  ],
};

export const ITEM_TYPE_OPTIONS = [
  { id: 'avatar_decoration', label: 'Avatar Decorations' },
  { id: 'nameplate', label: 'Nameplates' },
  { id: 'profile_banner', label: 'Animated Banners' },
  { id: 'animated_avatar', label: 'Animated Avatars' },
  { id: 'profile_effect', label: 'Profile Effects' },
  { id: 'profile_frame', label: 'Profile Frames' },
  { id: 'bundle', label: 'Bundles' },
];

export const SHOP_FILTER_EXCLUDED_ITEM_TYPE_IDS = ['profile_banner', 'animated_avatar'] as const;

export const SHOP_FILTER_ITEM_TYPES = ITEM_TYPE_OPTIONS.filter(
  (opt) => !(SHOP_FILTER_EXCLUDED_ITEM_TYPE_IDS as readonly string[]).includes(opt.id),
);

export const SHOP_ITEM_SLOT_BY_CATEGORY: Record<string, string> = {
  avatar_decoration: 'avatarDecoration',
  profile_effect: 'profileEffect',
  profile_frame: 'profileFrame',
  nameplate: 'nameplate',
  profile_banner: 'bannerUrl',
  animated_avatar: 'avatarUrl',
  bundle: 'bundle',
};

export const COLOR_OPTIONS = [
  { id: 'purple', label: 'Purple', hex: '#8b5cf6', keywords: ['purple', 'violet', 'magenta', 'indigo', 'ungu'] },
  { id: 'blue', label: 'Blue', hex: '#3b82f6', keywords: ['blue', 'cyan', 'azure', 'biru', 'sian', 'neon', 'aurora'] },
  { id: 'green', label: 'Green', hex: '#22c55e', keywords: ['green', 'emerald', 'mint', 'hijau', 'zamrud', 'forest'] },
  { id: 'brown', label: 'Brown', hex: '#92400e', keywords: ['brown', 'amber', 'bronze', 'cokelat', 'wood'] },
  { id: 'yellow', label: 'Yellow', hex: '#eab308', keywords: ['yellow', 'gold', 'kuning', 'emas', 'sun', 'starlight'] },
  { id: 'orange', label: 'Orange', hex: '#f97316', keywords: ['orange', 'sunset', 'oranye', 'fire', 'api'] },
  { id: 'red', label: 'Red', hex: '#ef4444', keywords: ['red', 'crimson', 'ruby', 'merah', 'blood', 'rose'] },
  { id: 'pink', label: 'Pink', hex: '#ec4899', keywords: ['pink', 'sakura', 'merah muda', 'blush', 'cozy'] },
  { id: 'white', label: 'White', hex: '#f8fafc', keywords: ['white', 'putih', 'silver', 'pearl', 'clear', 'light'] },
  { id: 'dark', label: 'Dark / Black', hex: '#18181b', keywords: ['dark', 'black', 'obsidian', 'void', 'gelap', 'hitam', 'shadow', 'matrix', 'cyber'] },
];

export const THEME_OPTIONS: readonly { id: string; label: string; icon: ContentIconName; keywords: string[] }[] = [
  { id: 'anime', label: 'Anime', icon: 'flower', keywords: ['anime', 'sakura', 'zen', 'manga', 'miyabi', 'kawaii'] },
  { id: 'gaming', label: 'Gaming', icon: 'gamepad', keywords: ['gaming', 'game', 'arcade', 'pixel', 'retro', '8bit'] },
  { id: 'cute_cozy', label: 'Cute & Cozy', icon: 'coffee', keywords: ['cute', 'cozy', 'sweet', 'warm', 'pastel'] },
  { id: 'sci_fi', label: 'Sci-Fi', icon: 'orbit', keywords: ['sci-fi', 'cyber', 'void', 'matrix', 'neon', 'core', 'future'] },
  { id: 'food_drinks', label: 'Food & Drinks', icon: 'utensils', keywords: ['food', 'drink', 'tea', 'boba', 'coffee'] },
  { id: 'fantasy', label: 'Fantasy', icon: 'wand', keywords: ['fantasy', 'magic', 'celestial', 'crown', 'astral', 'myth'] },
  { id: 'animals_pets', label: 'Animals & Pets', icon: 'paw', keywords: ['animal', 'pet', 'cat', 'dog', 'fox', 'bunny', 'bear'] },
  { id: 'nature', label: 'Nature', icon: 'leaf', keywords: ['nature', 'forest', 'aurora', 'borealis', 'sakura', 'leaf', 'alam'] },
  { id: 'movies_tv', label: 'Movies & TV', icon: 'clapperboard', keywords: ['movie', 'tv', 'cinema', 'show', 'film'] },
  { id: 'dark_moody', label: 'Dark & Moody', icon: 'flower', keywords: ['dark', 'moody', 'void', 'obsidian', 'night', 'shadow', 'gothic'] },
];

export interface AppShopEntry {
  id: string;
  name: string;
  icon: React.ElementType;
  iconColor?: string;
  logoUrl?: string;
  tag: string;
  tagColor: string;
  iconBg: string;
  query: string;
}

const CATEGORY_TAG_META: Record<string, { tag: string; tagColor: string }> = {
  game: { tag: 'Game', tagColor: 'bg-warning/15 text-warning-text border-warning/25' },
  entertainment: { tag: 'Hiburan', tagColor: 'bg-destructive/15 text-destructive-text border-destructive/25' },
  productivity: { tag: 'Produktivitas', tagColor: 'bg-info/15 text-info-text border-info/25' },
  dev: { tag: 'Dev', tagColor: 'bg-accent-purple/15 text-accent-purple-text border-accent-purple/25' },
};

const APP_TAG_OVERRIDES: Record<string, { tag: string; tagColor: string; iconBg?: string; query?: string }> = {
  'watch-together': {
    tag: 'Video',
    tagColor: 'bg-destructive/15 text-destructive-text border-destructive/25',
    iconBg: 'bg-destructive/10 border-destructive/20 text-brand-youtube',
    query: 'watch',
  },
  whiteboard: {
    tag: 'Board',
    tagColor: 'bg-info/15 text-info-text border-info/25',
    iconBg: 'bg-info/10 border-info/20 text-info-text',
    query: 'whiteboard',
  },
  chess: {
    tag: 'Game',
    tagColor: 'bg-warning/15 text-warning-text border-warning/25',
    iconBg: 'bg-warning/10 border-warning/20 text-warning-text',
  },
  screenshare: {
    tag: 'Utilitas',
    tagColor: 'bg-accent-purple/15 text-accent-purple-text border-accent-purple/25',
    iconBg: 'bg-accent-purple/10 border-accent-purple/20 text-accent-purple-text',
  },
  'anticeil-flow': {
    tag: 'Official',
    tagColor: 'bg-primary/15 text-primary border-primary/25',
    iconBg: 'bg-primary/10 border-primary/20 text-primary',
    query: 'flow',
  },
};

export function mapAppsToShopItems(apps: AntAppDefinition[]): AppShopEntry[] {
  return apps.map((app) => {
    const override = APP_TAG_OVERRIDES[app.id];
    const catMeta = CATEGORY_TAG_META[app.category] || CATEGORY_TAG_META.productivity;
    const badgeTag = app.badge === 'AI' ? 'AI' : override?.tag || catMeta.tag;
    const badgeColor =
      app.badge === 'AI'
        ? 'bg-success/15 text-success-text border-success/25'
        : override?.tagColor || catMeta.tagColor;

    return {
      id: app.id,
      name: app.title,
      icon: app.icon,
      iconColor: app.iconColor,
      logoUrl: app.logoUrl,
      tag: badgeTag,
      tagColor: badgeColor,
      iconBg: override?.iconBg || `${app.iconBg || 'bg-card'} ${app.iconColor || 'text-primary'} border-border/60`,
      query: override?.query || app.title.toLowerCase(),
    };
  });
}

// Automatically derived from ANT_APPS (synced with Applications directory)
export const APP_SHOPS_ITEMS: AppShopEntry[] = mapAppsToShopItems([...ANT_APPS]);
