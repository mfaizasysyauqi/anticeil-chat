export interface ConnectedPlatformItem {
  id: string;
  name: string;
  icon: string;
  bg: string;
  text: string;
  placeholder: string;
  description: string;
}

export const availablePlatforms: ConnectedPlatformItem[] = [
  {
    id: 'github',
    name: 'GitHub',
    icon: '🐙',
    bg: 'bg-[#24292e]',
    text: 'text-white',
    placeholder: 'Username GitHub (mis. torvalds)',
    description: 'Verifikasi profil & repositori GitHub publik secara real-time.',
  },
  {
    id: 'bluesky',
    name: 'Bluesky',
    icon: '🦋',
    bg: 'bg-[#1185fe]',
    text: 'text-white',
    placeholder: 'Handle Bluesky (mis. alice.bsky.social)',
    description: 'Verifikasi profil Bluesky via AT Protocol API.',
  },
];

export interface UserConnection {
  id: string;
  platformId: string;
  accountName: string;
  platformName: string;
  icon: string;
  displayOnProfile: boolean;
  displayStatus: boolean;
  displayName?: string;
  profileUrl?: string | null;
  avatarUrl?: string | null;
  verified?: boolean;
}

export interface AuthorizedApp {
  id: string;
  name: string;
  icon: string;
  desc: string;
  scopes: string[];
  permissions: string[];
  issuedAt: string;
}
