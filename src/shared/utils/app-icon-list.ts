export interface AppIconDefinition {
  id: string;
  name: string;
  tier: 'free' | 'pollen' | 'nectar' | 'royal';
  badge?: string;
  isLimitedTime?: boolean;
}

export const APP_ICON_LIST: AppIconDefinition[] = [
  { id: 'default', name: 'Default Anticeil', tier: 'free' },

  { id: 'classic_cyan', name: 'Classic Cyan Gradient', tier: 'pollen' },
  { id: 'blurple', name: 'Blurple Heritage', tier: 'pollen' },
  { id: 'monochrome', name: 'Clean Minimalist', tier: 'pollen' },
  { id: 'stealth', name: 'Stealth Obsidian', tier: 'pollen' },
  { id: 'crt', name: 'CRT Retro Glitch', tier: 'pollen' },
  { id: 'manga', name: 'Manga Speed Lines', tier: 'pollen' },
  { id: 'camo', name: 'Tactical Camo', tier: 'pollen' },
  { id: 'sakura', name: 'Sakura Blossom', tier: 'pollen' },
  { id: 'sunset', name: 'Sunset Horizon', tier: 'pollen' },
  { id: 'forest', name: 'Forest Moss', tier: 'pollen' },
  { id: 'noir', name: 'Film Noir', tier: 'pollen' },
  { id: 'paper', name: 'Warm Paper', tier: 'pollen' },

  { id: 'vice_city', name: "Miami Sunset '86", tier: 'nectar', badge: '20D LEFT', isLimitedTime: true },
  { id: 'synthwave', name: '80s Synthwave', tier: 'nectar' },
  { id: 'cyberpunk', name: 'Neon Hazard', tier: 'nectar' },
  { id: 'galaxy', name: 'Galaxy Nebula', tier: 'nectar' },
  { id: 'holo', name: 'Holographic Chrome', tier: 'nectar' },
  { id: 'gamer', name: 'Neon Gamer Headset', tier: 'nectar' },
  { id: 'matrix', name: 'Digital Rain', tier: 'nectar' },
  { id: 'magma', name: 'Molten Magma', tier: 'nectar' },
  { id: 'swirl', name: 'Psychedelic Swirl', tier: 'nectar' },
  { id: 'cotton_candy', name: 'Cotton Candy Dream', tier: 'nectar' },
  { id: 'pirate', name: 'Pirate Deck', tier: 'nectar' },
  { id: 'aurora', name: 'Aurora Borealis', tier: 'nectar' },
  { id: 'neon_rose', name: 'Neon Rose', tier: 'nectar' },
  { id: 'terminal', name: 'Amber Terminal', tier: 'nectar' },
  { id: 'frost', name: 'Arctic Frost', tier: 'nectar' },
  { id: 'lunar', name: 'Lunar Silver', tier: 'nectar' },

  { id: 'gold', name: 'Gold Prestige 👑', tier: 'royal' },
  { id: 'demon', name: 'Crimson Demon 👑', tier: 'royal' },
  { id: 'phantom', name: 'Phantom Violet 👑', tier: 'royal' },
  { id: 'emerald', name: 'Emerald Crown 👑', tier: 'royal' },
];

export function getAppIconConfig(id: string): AppIconDefinition {
  return APP_ICON_LIST.find((item) => item.id === id) || APP_ICON_LIST[0];
}
