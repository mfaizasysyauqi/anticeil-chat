export interface DirectoryAppItem {
  id: string;
  name: string;
  badge: string;
  category: 'Featured' | 'Games' | 'Entertainment' | 'Moderation and Tools' | 'Social' | 'Utilities';
  description: string;
  longDescription: string;
  bannerGradient: string;
  bannerImage?: string;
  iconBg: string;
  iconText: string;
  iconImage?: string;
  verified: boolean;
  author: string;
  commands: string[];
  permissions: string[];
}

export const DIRECTORY_CATEGORIES = [
  'Featured',
  'Games',
  'Entertainment',
  'Moderation and Tools',
  'Social',
  'Utilities',
] as const;
