export type ConnectMode = 'oauth_github' | 'oauth_creator' | 'token' | 'desktop_browser';

export interface ConnectedPlatformItem {
  id: string;
  name: string;
  icon: string;
  bg: string;
  text: string;
  placeholder: string;
  description: string;
  connectMode: ConnectMode;
  desktopOnly?: boolean;
  tokenLabel?: string;
  tokenPlaceholder?: string;
  supportsBaseUrl?: boolean;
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
    connectMode: 'oauth_github',
  },
  {
    id: 'youtube',
    name: 'YouTube',
    icon: 'youtube',
    bg: 'bg-brand-youtube',
    text: 'text-scrim-foreground',
    placeholder: 'Masukkan handle (@nama) atau URL YouTube',
    description: 'Hubungkan kanal YouTube Anda untuk sinkronisasi peran Membership di Colony.',
    connectMode: 'oauth_creator',
  },
  {
    id: 'gmail',
    name: 'Gmail',
    icon: 'gmail',
    bg: 'bg-[#EA4335]',
    text: 'text-scrim-foreground',
    placeholder: 'Hubungkan Gmail via Google OAuth',
    description: 'Hubungkan Gmail untuk membaca email melalui Google OAuth.',
    connectMode: 'oauth_creator',
  },
  {
    id: 'drive',
    name: 'Google Drive',
    icon: 'drive',
    bg: 'bg-[#FBBC05]',
    text: 'text-scrim-foreground',
    placeholder: 'Hubungkan Google Drive via Google OAuth',
    description: 'Hubungkan Google Drive untuk membaca file melalui Google OAuth.',
    connectMode: 'oauth_creator',
  },
  {
    id: 'calendar',
    name: 'Google Calendar',
    icon: 'calendar',
    bg: 'bg-[#4285F4]',
    text: 'text-scrim-foreground',
    placeholder: 'Hubungkan Google Calendar via Google OAuth',
    description: 'Hubungkan Google Calendar agar Atlas dapat membaca jadwal dan konteks meeting Anda.',
    connectMode: 'oauth_creator',
  },
  {
    id: 'notion',
    name: 'Notion',
    icon: 'notion',
    bg: 'bg-foreground',
    text: 'text-background',
    placeholder: 'Tempel integration token Notion',
    description: 'Hubungkan workspace Notion dengan integration token dari pengaturan integrasi Notion.',
    connectMode: 'oauth_creator',
  },
  {
    id: 'telegram',
    name: 'Telegram',
    icon: 'telegram',
    bg: 'bg-[#229ED9]',
    text: 'text-scrim-foreground',
    placeholder: 'Tempel bot token Telegram',
    description: 'Hubungkan bot Telegram dengan token dari @BotFather.',
    connectMode: 'token',
    tokenLabel: 'Bot token',
    tokenPlaceholder: '123456789:AA...',
  },
  {
    id: 'discord',
    name: 'Discord',
    icon: 'discord',
    bg: 'bg-[#5865F2]',
    text: 'text-scrim-foreground',
    placeholder: 'Tempel bot token Discord',
    description: 'Hubungkan bot Discord dengan token dari Discord Developer Portal.',
    connectMode: 'token',
    tokenLabel: 'Bot token',
    tokenPlaceholder: 'MTIz...',
  },
  {
    id: 'chrome_browser',
    name: 'Chrome Browser (Lokal)',
    icon: 'globe',
    bg: 'bg-[#0273EA]',
    text: 'text-scrim-foreground',
    placeholder: 'Hubungkan Chrome lokal di Anticeil Desktop',
    description: 'Otomatisasi browser Chrome lokal dengan live preview & kursor virtual (khusus Anticeil Desktop).',
    connectMode: 'desktop_browser',
    desktopOnly: true,
  },
  {
    id: 'anticeil-flow',
    name: 'Anticeil Flow',
    icon: 'anticeil-flow',
    bg: 'bg-primary',
    text: 'text-primary-foreground',
    placeholder: 'Tempel API key Anticeil Flow',
    description: 'Hubungkan workspace Anticeil Flow dengan API key dari pengaturan akun Flow.',
    connectMode: 'token',
    tokenLabel: 'API key',
    tokenPlaceholder: 'ap_...',
    supportsBaseUrl: true,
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
