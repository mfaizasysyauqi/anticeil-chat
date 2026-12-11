export interface AppIconDefinition {
  id: string;
  name: string;
  tier: 'free' | 'pollen' | 'nectar' | 'royal';
  badge?: string;
  isLimitedTime?: boolean;
}

export const APP_ICON_LIST: AppIconDefinition[] = [
  { id: 'default', name: 'Default Anticeil', tier: 'free' },

  { id: 'classic', name: 'Classic Cyan', tier: 'pollen' },
  { id: 'blurple', name: 'Blurple Heritage', tier: 'pollen' },
  { id: 'monochrome', name: 'Clean Minimalist', tier: 'pollen' },
  { id: 'stealth', name: 'Stealth Obsidian', tier: 'pollen' },
  { id: 'crt', name: 'CRT Retro Glitch', tier: 'pollen' },
  { id: 'manga', name: 'Manga Speed Lines', tier: 'pollen' },
  { id: 'camo', name: 'Tactical Camo', tier: 'pollen' },
  { id: 'sakura', name: 'Sakura Blossom', tier: 'pollen' },

  { id: 'vice_city', name: 'Vice City 2026', tier: 'nectar', badge: '20D LEFT', isLimitedTime: true },
  { id: 'synthwave', name: '80s Synthwave', tier: 'nectar' },
  { id: 'cyberpunk', name: 'Cyberpunk 2077', tier: 'nectar' },
  { id: 'galaxy', name: 'Galaxy Nebula', tier: 'nectar' },
  { id: 'holo', name: 'Holographic Chrome', tier: 'nectar' },
  { id: 'gamer', name: 'Neon Gamer Headset', tier: 'nectar' },
  { id: 'matrix', name: 'Matrix Digital Rain', tier: 'nectar' },
  { id: 'magma', name: 'Molten Magma', tier: 'nectar' },
  { id: 'swirl', name: 'Psychedelic Swirl', tier: 'nectar' },
  { id: 'pride', name: 'Rainbow Pride', tier: 'nectar' },
  { id: 'cotton_candy', name: 'Cotton Candy Dream', tier: 'nectar' },
  { id: 'pirate', name: 'Pirate Deck', tier: 'nectar' },

  { id: 'gold', name: 'Gold Prestige 👑', tier: 'royal' },
  { id: 'demon', name: 'Crimson Demon 👑', tier: 'royal' },
];

export function getAppIconConfig(id: string): AppIconDefinition {
  return APP_ICON_LIST.find((item) => item.id === id) || APP_ICON_LIST[0];
}
