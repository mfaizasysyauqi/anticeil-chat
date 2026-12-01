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
    bg: 'bg-[#24292e]',
    text: 'text-white',
    placeholder: 'Hubungkan akun GitHub via OAuth',
    description: 'Verifikasi akun, repositori, issue, dan pull request GitHub melalui OAuth.',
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
