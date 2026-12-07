import { BLENDER_COSMETIC_MEDIA } from './profile-constants';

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
    id: 'azure_circuit_plate',
    name: 'Azure Matrix Plate',
    category: 'shop',
    isLockedInShop: true,
    description: 'Plat titanium gelap 3D dengan inti oktahedron Azure & jejak sirkuit.',
    backgroundClass: 'bg-[#05121d] border-sky-500/40',
    animatedUrl: BLENDER_COSMETIC_MEDIA.azure_circuit_plate.apng,
    webpUrl: BLENDER_COSMETIC_MEDIA.azure_circuit_plate.webp,
    staticFrameSrc: BLENDER_COSMETIC_MEDIA.azure_circuit_plate.png,
  },
  {
    id: 'nebula_crystal_plate',
    name: 'Void Singularity Plate',
    category: 'shop',
    isLockedInShop: true,
    description: 'Nameplate obsidian void 3D dengan cincin akresi nebula berputar.',
    backgroundClass: 'bg-gradient-to-r from-purple-950 via-fuchsia-950 to-slate-950 border-purple-500/40',
    animatedUrl: BLENDER_COSMETIC_MEDIA.nebula_crystal_plate.apng,
    webpUrl: BLENDER_COSMETIC_MEDIA.nebula_crystal_plate.webp,
    staticFrameSrc: BLENDER_COSMETIC_MEDIA.nebula_crystal_plate.png,
  },
  {
    id: 'hive_prism_plate',
    name: 'Golden Hive Plate',
    category: 'shop',
    isLockedInShop: true,
    description: 'Panel perunggu gelap dengan prisma heksagon sarang madu emas bergelombang.',
    backgroundClass: 'bg-gradient-to-r from-amber-950 via-yellow-950 to-stone-950 border-amber-500/40',
    animatedUrl: BLENDER_COSMETIC_MEDIA.hive_prism_plate.apng,
    webpUrl: BLENDER_COSMETIC_MEDIA.hive_prism_plate.webp,
    staticFrameSrc: BLENDER_COSMETIC_MEDIA.hive_prism_plate.png,
  },
];
