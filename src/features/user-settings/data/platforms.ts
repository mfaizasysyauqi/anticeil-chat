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
    icon: 'github',
    bg: 'bg-brand-github',
    text: 'text-scrim-foreground',
    placeholder: 'Hubungkan akun GitHub via OAuth',
    description: 'Verifikasi akun, repositori, issue, dan pull request GitHub melalui OAuth.',
  },
  {
    id: 'twitch',
    name: 'Twitch',
    icon: 'twitch',
    bg: 'bg-brand-twitch',
    text: 'text-scrim-foreground',
    placeholder: 'Masukkan username atau URL Twitch',
    description: 'Hubungkan akun Twitch Anda untuk sinkronisasi otomatis peran Subscriber kreator di Colony.',
  },
  {
    id: 'youtube',
    name: 'YouTube',
    icon: 'youtube',
    bg: 'bg-brand-youtube',
    text: 'text-scrim-foreground',
    placeholder: 'Masukkan handle (@nama) atau URL YouTube',
    description: 'Hubungkan kanal YouTube Anda untuk sinkronisasi peran Membership di Colony.',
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
