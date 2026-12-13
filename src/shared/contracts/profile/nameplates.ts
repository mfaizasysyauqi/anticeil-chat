import { BLENDER_COSMETIC_MEDIA } from '@/shared/contracts/profile/profile-constants';

export interface NameplateItem {
  id: string;
  name: string;
  category: 'shop' | 'nectar';
  isLockedInShop?: boolean;
  isExclusiveToNectar?: boolean;
  description: string;
  backgroundClass: string;
  animatedUrl?: string;
  webpUrl?: string;
  staticFrameSrc?: string;
}

export const NAMEPLATES_LIST: NameplateItem[] = [
  {
    id: 'midnight_cat_walk',
    name: 'Midnight Alleys',
    category: 'shop',
    isLockedInShop: true,
    description: 'Jejak kaki kucing melintas singkat lalu menyisakan siluet kucing di bulan sabit.',
    backgroundClass: 'bg-[#0f131f] border-slate-500/40',
    animatedUrl: BLENDER_COSMETIC_MEDIA.midnight_cat_walk.apng,
    webpUrl: BLENDER_COSMETIC_MEDIA.midnight_cat_walk.webp,
    staticFrameSrc: BLENDER_COSMETIC_MEDIA.midnight_cat_walk.png,
  },
  {
    id: 'koi_serenity',
    name: 'Zen Koi Pond',
    category: 'shop',
    isLockedInShop: true,
    description: 'Ikan koi meluncur singkat dengan riak air halus sebelum kembali tenang.',
    backgroundClass: 'bg-[#0c1926] border-amber-500/40',
    animatedUrl: BLENDER_COSMETIC_MEDIA.koi_serenity.apng,
    webpUrl: BLENDER_COSMETIC_MEDIA.koi_serenity.webp,
    staticFrameSrc: BLENDER_COSMETIC_MEDIA.koi_serenity.png,
  },
  {
    id: 'cyber_hud_strip',
    name: 'Telemetry Rail',
    category: 'shop',
    isLockedInShop: true,
    description: 'Garis pemindai cyan melintas singkat lalu menyisakan aksen titanium minimalis.',
    backgroundClass: 'bg-[#12141b] border-cyan-500/40',
    animatedUrl: BLENDER_COSMETIC_MEDIA.cyber_hud_strip.apng,
    webpUrl: BLENDER_COSMETIC_MEDIA.cyber_hud_strip.webp,
    staticFrameSrc: BLENDER_COSMETIC_MEDIA.cyber_hud_strip.png,
  },
  {
    id: 'dewlight_plate',
    name: 'Dewlight Plate',
    category: 'shop',
    isLockedInShop: true,
    description: 'Pelat kaca tipis dengan kilau embun yang menyapu lembut di balik namamu.',
    backgroundClass: 'bg-[#0b1622] border-teal-400/40',
    animatedUrl: BLENDER_COSMETIC_MEDIA.dewlight_plate.apng,
    webpUrl: BLENDER_COSMETIC_MEDIA.dewlight_plate.webp,
    staticFrameSrc: BLENDER_COSMETIC_MEDIA.dewlight_plate.png,
  },
];
