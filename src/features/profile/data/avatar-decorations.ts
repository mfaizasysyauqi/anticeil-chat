import { BLENDER_COSMETIC_MEDIA } from './profile-constants';

export interface AvatarDecorationItem {
  id: string;
  name: string;
  category: 'nectar' | 'shop';
  isExclusiveToNectar?: boolean;
  isLockedInShop?: boolean;
  description?: string;
  gradient: string;
  animatedUrl?: string;
  webpUrl?: string;
  staticFrameSrc?: string;
}

export const AVATAR_DECORATIONS_LIST: AvatarDecorationItem[] = [
  {
    id: 'chrono_visor_3d',
    name: 'Chrono Cyber Visor',
    category: 'nectar',
    isExclusiveToNectar: true,
    description: 'Headband titanium 3D & arc telemetri cyan holografik render Blender.',
    gradient: 'from-cyan-500 to-blue-600',
    animatedUrl: BLENDER_COSMETIC_MEDIA.chrono_visor_3d.apng,
    webpUrl: BLENDER_COSMETIC_MEDIA.chrono_visor_3d.webp,
    staticFrameSrc: BLENDER_COSMETIC_MEDIA.chrono_visor_3d.png,
  },
  {
    id: 'celestial_halo_3d',
    name: 'Seraphic Gold Halo',
    category: 'nectar',
    isExclusiveToNectar: true,
    description: 'Cincin halo emas bertumpuk dengan bilah sayap kristal bergerak 3D.',
    gradient: 'from-amber-400 to-yellow-500',
    animatedUrl: BLENDER_COSMETIC_MEDIA.celestial_halo_3d.apng,
    webpUrl: BLENDER_COSMETIC_MEDIA.celestial_halo_3d.webp,
    staticFrameSrc: BLENDER_COSMETIC_MEDIA.celestial_halo_3d.png,
  },
  {
    id: 'plasma_vortex_3d',
    name: 'Plasma Vortex Ring',
    category: 'shop',
    isLockedInShop: true,
    description: 'Pusaran cincin plasma ganda cyan-violet berputar di sekeliling avatar.',
    gradient: 'from-cyan-400 to-indigo-600',
    animatedUrl: BLENDER_COSMETIC_MEDIA.plasma_vortex_3d.apng,
    webpUrl: BLENDER_COSMETIC_MEDIA.plasma_vortex_3d.webp,
    staticFrameSrc: BLENDER_COSMETIC_MEDIA.plasma_vortex_3d.png,
  },
  {
    id: 'sakura_prism_3d',
    name: 'Sakura Crystal Orbit',
    category: 'shop',
    isLockedInShop: true,
    description: 'Kelopak sakura rose-gold 3D & kristal kuarsa mengorbit lembut.',
    gradient: 'from-pink-400 to-rose-500',
    animatedUrl: BLENDER_COSMETIC_MEDIA.sakura_prism_3d.apng,
    webpUrl: BLENDER_COSMETIC_MEDIA.sakura_prism_3d.webp,
    staticFrameSrc: BLENDER_COSMETIC_MEDIA.sakura_prism_3d.png,
  },
];
