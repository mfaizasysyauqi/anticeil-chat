import { BLENDER_COSMETIC_MEDIA } from '@/shared/contracts/profile/profile-constants';

export interface AvatarDecorationItem {
  id: string;
  name: string;
  category: 'nectar' | 'shop';
  isExclusiveToNectar?: boolean;
  isLockedInShop?: boolean;
  paidOnly?: boolean;
  priceDew: number;
  description?: string;
  gradient: string;
  animatedUrl?: string;
  webpUrl?: string;
  staticFrameSrc?: string;
}

export const AVATAR_DECORATIONS_LIST: AvatarDecorationItem[] = [
  {
    id: 'sleepy_kitty',
    name: 'Sleepy Kitty',
    category: 'nectar',
    isExclusiveToNectar: true,
    paidOnly: true,
    priceDew: 200,
    description: 'Kucing tidur mungil menguap sebentar lalu menyisakan kuping & ekor tenang.',
    gradient: 'from-slate-500 to-indigo-500',
    animatedUrl: BLENDER_COSMETIC_MEDIA.sleepy_kitty.apng,
    webpUrl: BLENDER_COSMETIC_MEDIA.sleepy_kitty.webp,
    staticFrameSrc: BLENDER_COSMETIC_MEDIA.sleepy_kitty.png,
  },
  {
    id: 'stellar_monocle',
    name: 'Astral Loupe',
    category: 'nectar',
    isExclusiveToNectar: true,
    paidOnly: true,
    priceDew: 260,
    description: 'Busur astrolabe emas & bintang kutub berbinar sejenak di sisi avatar.',
    gradient: 'from-amber-400 to-yellow-500',
    animatedUrl: BLENDER_COSMETIC_MEDIA.stellar_monocle.apng,
    webpUrl: BLENDER_COSMETIC_MEDIA.stellar_monocle.webp,
    staticFrameSrc: BLENDER_COSMETIC_MEDIA.stellar_monocle.png,
  },
  {
    id: 'froggy_lily',
    name: 'Pond Sprout',
    category: 'shop',
    isLockedInShop: true,
    priceDew: 180,
    description: 'Daun teratai keramik dengan tetes embun menetes lembut lalu kembali tenang.',
    gradient: 'from-emerald-400 to-teal-500',
    animatedUrl: BLENDER_COSMETIC_MEDIA.froggy_lily.apng,
    webpUrl: BLENDER_COSMETIC_MEDIA.froggy_lily.webp,
    staticFrameSrc: BLENDER_COSMETIC_MEDIA.froggy_lily.png,
  },
  {
    id: 'cherry_breeze',
    name: 'Sakura Twigs',
    category: 'shop',
    isLockedInShop: true,
    priceDew: 180,
    description: 'Ranting sakura porselen melepaskan kelopak singkat sebelum kembali sunyi.',
    gradient: 'from-pink-400 to-rose-500',
    animatedUrl: BLENDER_COSMETIC_MEDIA.cherry_breeze.apng,
    webpUrl: BLENDER_COSMETIC_MEDIA.cherry_breeze.webp,
    staticFrameSrc: BLENDER_COSMETIC_MEDIA.cherry_breeze.png,
  },
  {
    id: 'crimson_kitsune',
    name: 'Kitsune Mask',
    category: 'nectar',
    isExclusiveToNectar: true,
    paidOnly: true,
    priceDew: 220,
    description: 'Telinga kitsune porselen dengan lonceng emas berayun sejenak & bara roh lembut.',
    gradient: 'from-rose-500 to-amber-500',
    animatedUrl: BLENDER_COSMETIC_MEDIA.crimson_kitsune.apng,
    webpUrl: BLENDER_COSMETIC_MEDIA.crimson_kitsune.webp,
    staticFrameSrc: BLENDER_COSMETIC_MEDIA.crimson_kitsune.png,
  },
  {
    id: 'aurora_tiara',
    name: 'Frost Tiara',
    category: 'nectar',
    isExclusiveToNectar: true,
    paidOnly: true,
    priceDew: 240,
    description: 'Mahkota kristal es perak dengan kilau prisma bintang singkat di puncak avatar.',
    gradient: 'from-sky-400 to-indigo-500',
    animatedUrl: BLENDER_COSMETIC_MEDIA.aurora_tiara.apng,
    webpUrl: BLENDER_COSMETIC_MEDIA.aurora_tiara.webp,
    staticFrameSrc: BLENDER_COSMETIC_MEDIA.aurora_tiara.png,
  },
  {
    id: 'jade_bonsai',
    name: 'Jade Bonsai',
    category: 'shop',
    isLockedInShop: true,
    priceDew: 180,
    description: 'Dahan bonsai giok keramik melepaskan helai daun singkat lalu kembali tenang.',
    gradient: 'from-emerald-500 to-teal-600',
    animatedUrl: BLENDER_COSMETIC_MEDIA.jade_bonsai.apng,
    webpUrl: BLENDER_COSMETIC_MEDIA.jade_bonsai.webp,
    staticFrameSrc: BLENDER_COSMETIC_MEDIA.jade_bonsai.png,
  },
  {
    id: 'solar_crown',
    name: 'Solar Crown',
    category: 'nectar',
    isExclusiveToNectar: true,
    paidOnly: true,
    priceDew: 220,
    description: 'Mahkota surya emas berbingkai obsidian tebal dengan pijar permata kuning yang memancar sesaat.',
    gradient: 'from-amber-400 to-orange-600',
    animatedUrl: BLENDER_COSMETIC_MEDIA.solar_crown.apng,
    webpUrl: BLENDER_COSMETIC_MEDIA.solar_crown.webp,
    staticFrameSrc: BLENDER_COSMETIC_MEDIA.solar_crown.png,
  },
  {
    id: 'void_horns',
    name: 'Obsidian Horns',
    category: 'shop',
    isLockedInShop: true,
    priceDew: 190,
    description: 'Tanduk obsidian tebal beraksen kristal ungu neon yang menyala singkat lalu kembali hening.',
    gradient: 'from-purple-500 to-fuchsia-600',
    animatedUrl: BLENDER_COSMETIC_MEDIA.void_horns.apng,
    webpUrl: BLENDER_COSMETIC_MEDIA.void_horns.webp,
    staticFrameSrc: BLENDER_COSMETIC_MEDIA.void_horns.png,
  },
  {
    id: 'gravebone_skull_crown',
    name: 'Gravebone Crown',
    category: 'shop',
    isLockedInShop: true,
    priceDew: 220,
    description: 'Mahkota tengkorak gading dengan tulang silang & permata jiwa teal yang berayun lembut di puncak avatar.',
    gradient: 'from-stone-400 to-teal-600',
    animatedUrl: BLENDER_COSMETIC_MEDIA.gravebone_skull_crown.apng,
    webpUrl: BLENDER_COSMETIC_MEDIA.gravebone_skull_crown.webp,
    staticFrameSrc: BLENDER_COSMETIC_MEDIA.gravebone_skull_crown.png,
  },
];
