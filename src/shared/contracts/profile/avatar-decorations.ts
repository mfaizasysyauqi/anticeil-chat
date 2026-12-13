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
    id: 'dew_orbit',
    name: 'Dew Orbit',
    category: 'shop',
    isLockedInShop: true,
    priceDew: 220,
    description: 'Cincin halo embun teal & emas yang mengorbit pelan, tetesnya berdenyut lembut lalu kembali tenang.',
    gradient: 'from-teal-400 to-emerald-500',
    animatedUrl: BLENDER_COSMETIC_MEDIA.dew_orbit.apng,
    webpUrl: BLENDER_COSMETIC_MEDIA.dew_orbit.webp,
    staticFrameSrc: BLENDER_COSMETIC_MEDIA.dew_orbit.png,
  },
  {
    id: 'paper_charm',
    name: 'Paper Charm',
    category: 'shop',
    isLockedInShop: true,
    priceDew: 200,
    description: 'Cincin kertas krem bertabur hati, bintang, dan titik pastel yang bergoyang halus tanpa menutupi avatar.',
    gradient: 'from-rose-300 to-amber-300',
    animatedUrl: BLENDER_COSMETIC_MEDIA.paper_charm.apng,
    webpUrl: BLENDER_COSMETIC_MEDIA.paper_charm.webp,
    staticFrameSrc: BLENDER_COSMETIC_MEDIA.paper_charm.png,
  },
];
