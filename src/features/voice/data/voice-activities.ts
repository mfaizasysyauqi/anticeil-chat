import React from 'react';
import { AnticeilLogo } from '@/components/ui/anticeil-logo';

export function YouTubeIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return React.createElement(
    'svg',
    { className, viewBox: '0 0 24 24', fill: 'none' },
    React.createElement('path', {
      d: 'M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814z',
      fill: 'var(--brand-youtube)',
    }),
    React.createElement('polygon', {
      fill: 'var(--qr-bg)',
      points: '9.545,15.568 15.818,12 9.545,8.432',
    })
  );
}

export function TradingViewIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return React.createElement(
    'svg',
    { className, viewBox: '0 4 24 16', fill: 'currentColor' },
    React.createElement('path', {
      d: 'M15.865 8.279a2.452 2.452 0 1 1-4.904 0a2.452 2.452 0 0 1 4.904 0M9.75 6H0v4.904h4.846v7.269H9.75Zm8.596 0H24l-5.106 12.173H13.24z',
    })
  );
}

import {
  Tv,
  Palette,
  Crown,
  ScreenShare,
  Gamepad2,
  Sparkles,
  Briefcase,
  Languages,
} from 'lucide-react';

export interface VoiceAppDefinition {
  id: string;
  title: string;
  bannerTitle?: string;
  developer: string;
  category: 'game' | 'entertainment' | 'productivity' | 'dev';
  bannerGradient: string;
  bannerImage?: string;
  logoUrl?: string;
  iconBg: string;
  iconColor: string;
  icon: React.ElementType;
  tagline: string;
  description: string;
  isRecent?: boolean;
  isInServer?: boolean;
  isPromoted?: boolean;
  voiceOnly?: boolean;
  badge?: string;
  accentColor: string;
  buttonClass?: string;
  serverCount?: string;
  colonyCount?: number;
  supportedLanguages?: string[];
  screenshots?: string[];
  overviewLong?: string;
  howToPlay?: string;
  launchUrl?: string;
  visibility?: 'private' | 'public';
  isVerified?: boolean;
  isCustom?: boolean;
  termsUrl?: string;
  privacyUrl?: string;
  supportUrl?: string;
}

export type AnticeilAppDefinition = VoiceAppDefinition;
export type DiscordAppDefinition = VoiceAppDefinition;

export const VOICE_APPS: VoiceAppDefinition[] = [
  {
    id: 'anticeil-flow',
    title: 'Anticeil Flow',
    bannerTitle: 'ANTICEIL FLOW',
    developer: 'Anticeil Official',
    category: 'productivity',
    bannerGradient: 'from-primary via-accent-indigo to-surface-elevated',
    bannerImage: '/images/apps/anticeil-flow-banner.svg',
    iconBg: 'bg-primary/10 border border-primary/20',
    iconColor: 'text-primary',
    icon: AnticeilLogo,
    tagline: 'Sistem otomasi alur kerja visual (n8n-style) & integrasi cerdas Anticeil...',
    description: 'Bangun dan orkestrasi otomasi alur kerja visual seperti n8n dengan trigger, action, dan webhook terintegrasi SSO Anticeil.',
    isRecent: true,
    isPromoted: true,
    badge: 'OFFICIAL',
    accentColor: 'hsl(var(--primary))',
    buttonClass: 'bg-primary hover:bg-primary/90 active:bg-primary/80 text-primary-foreground shadow-md shadow-primary/25 border-0',
    serverCount: 'Official Core',
    supportedLanguages: ['English, US', 'Bahasa Indonesia'],
    screenshots: [
      'https://images.unsplash.com/photo-1644088379091-d574269d422f?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1504868584819-f8e8b4b6d7e3?auto=format&fit=crop&w=1200&q=80',
    ],
    overviewLong: 'Anticeil Flow adalah sistem orkestrasi alur kerja visual (workflow automation) mirip n8n. Hubungkan berbagai webhook, pemicu (trigger), API eksternal, dan aksi (actions) secara otomatis dalam diagram alur visual node-based tanpa koding rumit, terhubung langsung melalui Single Sign-On (SSO) akun Anticeil Anda.',
    howToPlay: 'Klik Luncurkan atau Buka Flow untuk masuk ke canvas otomasi. Tambahkan node trigger, hubungkan dengan node action atau webhook, lalu aktifkan flow untuk mengeksekusi otomasi secara real-time.',
  },
  {
    id: 'watch-together',
    title: 'Watch Together',
    bannerTitle: 'WATCH TOGETHER',
    developer: 'YouTube',
    category: 'entertainment',
    bannerGradient: 'from-destructive-solid via-accent-pink to-surface-elevated',
    bannerImage: '/images/apps/watch-together-banner.svg',
    iconBg: 'bg-destructive/10 border border-destructive/20',
    iconColor: 'text-brand-youtube',
    icon: YouTubeIcon,
    tagline: 'Tonton video YouTube bersama...',
    description: 'Nikmati video YouTube, playlist, musik, dan livestream bersama seluruh anggota panggilan secara sinkron tanpa jeda waktu.',
    isRecent: true,
    isPromoted: true,
    badge: 'POPULER',
    accentColor: 'hsl(var(--destructive))',
    buttonClass: 'bg-destructive-solid hover:bg-destructive-solid/90 active:bg-destructive-solid/80 text-destructive-foreground shadow-md shadow-destructive/25 border-0',
    serverCount: 'In 787K colonies',
    supportedLanguages: ['English, US', 'Bahasa Indonesia'],
    screenshots: [
      'https://images.unsplash.com/photo-1540655037529-dec987208707?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1522869635100-9f4c5e86aa37?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1594909122845-11baa439b7bf?auto=format&fit=crop&w=1200&q=80',
    ],
    overviewLong: 'Watch Together adalah sarana kolaboratif untuk menonton video dan livestream YouTube bersama orang lain secara real-time. Di Watch Together, semua peserta dapat berpartisipasi menyusun antrean playlist video bersama dengan sinkronisasi otomatis.',
    howToPlay: 'Cari judul video atau paste link YouTube di kolom pencarian. Tambahkan video ke antrean bersama, dan nikmati sinkronisasi pemutaran video secara instan.',
  },
  {
    id: 'tradingview',
    title: 'TradingView Charts',
    bannerTitle: 'TRADINGVIEW',
    developer: 'TradingView (Open Source)',
    category: 'productivity',
    bannerGradient: 'from-brand-tradingview via-accent-indigo to-surface-elevated',
    bannerImage: '/images/apps/tradingview-banner.svg',
    iconBg: 'bg-brand-tradingview-surface border border-info/30',
    iconColor: 'text-brand-tradingview',
    icon: TradingViewIcon,
    tagline: 'Grafik pasar finansial & kripto realtime...',
    description: 'Analisis teknikal, candlestick chart, indikator MA & volume realtime untuk Crypto, Saham, dan Forex menggunakan TradingView Lightweight Charts resmi (Lisensi Open-Source Apache 2.0).',
    isRecent: true,
    isPromoted: true,
    badge: 'OPEN SOURCE',
    accentColor: 'var(--brand-tradingview)',
    buttonClass: 'bg-brand-tradingview hover:opacity-90 text-primary-foreground shadow-md shadow-primary/25 border-0',
    serverCount: 'In 142K colonies',
    supportedLanguages: ['English, US', 'Bahasa Indonesia'],
    screenshots: [
      'https://images.unsplash.com/photo-1611974789855-9c2a0a7236a3?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1642543492481-44e81e3914a7?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1640340434855-6084b1f4901c?auto=format&fit=crop&w=1200&q=80',
    ],
    overviewLong: 'Platform charting finansial interaktif yang ditenagai oleh TradingView Lightweight Charts. Analisis pergerakan pasar Kripto, Saham, dan Forex dengan candlestick multi-timeframe serta indikator teknikal (SMA, EMA, Volume).',
    howToPlay: 'Pilih pasangan aset pasar (BTC/USDT, ETH, Saham), ubah timeframe grafik, dan aktifkan indikator teknikal untuk analisis pergerakan harga.',
  },
  {
    id: 'chess',
    title: 'Anticeil Chess',
    bannerTitle: 'ANTICEIL CHESS',
    developer: 'Anticeil Official',
    category: 'game',
    bannerGradient: 'from-warning-solid via-accent-orange to-surface-elevated',
    bannerImage: '/images/apps/anticeil-chess-banner.svg',
    iconBg: 'bg-warning/10 border border-warning/20',
    iconColor: 'text-warning-text',
    icon: Crown,
    tagline: 'Main catur bersama lawan Bot atau teman...',
    description: 'Bermain catur interaktif di voice channel. Tantang teman satu colony atau asah strategi melawan Bot AI cerdas.',
    isRecent: true,
    isPromoted: true,
    badge: 'OFFICIAL',
    accentColor: 'hsl(var(--warning))',
    buttonClass: 'bg-warning-solid hover:bg-warning-solid/90 text-warning-foreground shadow-md shadow-warning/25 border-0',
    serverCount: 'In 310K colonies',
    supportedLanguages: ['English, US', 'Bahasa Indonesia'],
    screenshots: [
      'https://images.unsplash.com/photo-1529699211952-734e80c4d42b?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1586165368502-1bad197a6461?auto=format&fit=crop&w=1200&q=80',
    ],
    overviewLong: 'Papan catur interaktif realtime yang dapat dimainkan baik di dalam voice channel bersama rekan tim maupun secara mandiri. Dilengkapi sistem validasi langkah akurat dan mode tanding bot cerdas.',
    howToPlay: 'Geser bidak catur di atas papan sesuai aturan legal. Aktifkan Mode Bot AI untuk bermain solo atau bertanding dengan teman dalam room suara.',
  },
  {
    id: 'whiteboard',
    title: 'Jamspace Whiteboard',
    bannerTitle: 'JAMSPACE',
    developer: 'Anticeil Official',
    category: 'productivity',
    bannerGradient: 'from-info-solid via-accent-indigo to-surface-elevated',
    bannerImage: '/images/apps/jamspace-whiteboard-banner.svg',
    iconBg: 'bg-info/10 border border-info/20',
    iconColor: 'text-info-text',
    icon: Palette,
    tagline: 'Papan tulis kolaboratif realtime...',
    description: 'Papan kanvas interaktif realtime untuk coret-coret skema arsitektur, diagram alur, wireframe, atau ide proyek baru bersama tim.',
    isRecent: true,
    isPromoted: true,
    badge: 'OFFICIAL',
    accentColor: 'hsl(var(--info))',
    buttonClass: 'bg-info-solid hover:bg-info-solid/90 text-info-foreground shadow-md shadow-info/25 border-0',
    serverCount: 'In 520K colonies',
    supportedLanguages: ['English, US', 'Bahasa Indonesia'],
    screenshots: [
      'https://images.unsplash.com/photo-1513542789411-b6a5d4f31634?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1531403009284-440f080d1e12?auto=format&fit=crop&w=1200&q=80',
    ],
    overviewLong: 'Papan kanvas tanpa batas berkecepatan tinggi untuk sketsa konsep desain, diagram alur sistem, coret-coret kreatif, dan brainstorming ide proyek bersama tim secara realtime.',
    howToPlay: 'Pilih kuas, bangun bentuk persegi/lingkaran, tulis teks catatan, dan undang tim Anda untuk menggambar bersama di kanvas tak terbatas.',
  },
  {
    id: 'screenshare',
    title: 'Share Screen',
    bannerTitle: 'SHARE SCREEN',
    developer: 'Anticeil Official',
    category: 'productivity',
    bannerGradient: 'from-accent-purple via-accent-indigo to-surface-elevated',
    bannerImage: '/images/apps/share-screen-banner.svg',
    iconBg: 'bg-accent-purple/10 border border-accent-purple/20',
    iconColor: 'text-accent-purple-text',
    icon: ScreenShare,
    tagline: 'Berbagi layar komputer & presentasi...',
    description: 'Bagikan jendela aplikasi, tab browser, atau seluruh layar Anda dengan audio jernih dan latensi ultra-rendah untuk presentasi atau co-working.',
    isRecent: true,
    isPromoted: true,
    badge: 'OFFICIAL',
    accentColor: 'hsl(var(--accent-purple))',
    buttonClass: 'bg-accent-purple hover:opacity-90 text-accent-purple-foreground shadow-md shadow-accent-purple/25 border-0',
    serverCount: 'In 950K colonies',
    supportedLanguages: ['English, US', 'Bahasa Indonesia'],
    screenshots: [
      'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=1200&q=80',
    ],
    overviewLong: 'Fitur berbagi layar bawaan beresolusi tinggi dengan dukungan transmisi audio jernih dan frame rate lancar untuk demonstrasi produk, presentasi slide, atau kerja kolaboratif.',
    howToPlay: 'Pilih jendela atau layar yang ingin Anda presentasikan, atur resolusi dan frame rate, lalu mulai sesi siaran langsung kepada semua partisipan.',
  },
  {
    id: 'atlas-interview',
    title: 'Atlas Interview',
    bannerTitle: 'ATLAS INTERVIEW',
    developer: 'Anticeil Official',
    category: 'productivity',
    bannerGradient: 'from-accent-cyan via-primary to-surface-elevated',
    bannerImage: '/images/apps/atlas-interview-banner.svg',
    iconBg: 'bg-accent-cyan/10 border border-accent-cyan/20',
    iconColor: 'text-accent-cyan-text',
    icon: Briefcase,
    tagline: 'Asisten wawancara real-time & saran jawaban berbasis CV...',
    description: 'Tangkap pertanyaan interviewer secara live via mikrofon dan dapatkan poin jawaban terstruktur (STAR method) dari mesin AI Atlas.',
    isRecent: true,
    isPromoted: true,
    voiceOnly: true,
    badge: 'AI',
    accentColor: 'hsl(var(--accent-cyan))',
    buttonClass: 'bg-accent-cyan hover:opacity-90 text-accent-cyan-foreground shadow-md shadow-accent-cyan/25 border-0',
    serverCount: 'Built-in AI App',
    supportedLanguages: ['Bahasa Indonesia', 'English, US'],
    screenshots: ['/images/apps/atlas-interview-banner.svg'],
    overviewLong: 'Asisten wawancara real-time ala Parakeet AI yang terhubung langsung ke 25+ provider AI di Atlas Agent, lengkap dengan konteks posisi & CV kandidat.',
    howToPlay: 'Isi konteks posisi & ringkasan CV Anda, aktifkan mikrofon (atau ketik pertanyaan), lalu dapatkan saran jawaban instan.',
  },
  {
    id: 'atlas-live-dub',
    title: 'Atlas Live Dub',
    bannerTitle: 'ATLAS LIVE DUB',
    developer: 'Anticeil Official',
    category: 'productivity',
    bannerGradient: 'from-success-solid via-accent-teal to-surface-elevated',
    bannerImage: '/images/apps/atlas-live-dub-banner.svg',
    iconBg: 'bg-success/10 border border-success/20',
    iconColor: 'text-success-text',
    icon: Languages,
    tagline: 'Terjemahan suara real-time & auto-dub ke berbagai bahasa...',
    description: 'Bicara dengan bahasa lokal Anda dan biarkan AI menerjemahkan serta mendubbing suara ke bahasa target secara instan.',
    isRecent: true,
    isPromoted: true,
    voiceOnly: true,
    badge: 'AI',
    accentColor: 'hsl(var(--success))',
    buttonClass: 'bg-success-solid hover:bg-success-solid/90 text-success-foreground shadow-md shadow-success/25 border-0',
    serverCount: 'Built-in AI App',
    supportedLanguages: ['Bahasa Indonesia', 'English, US', 'Japanese', 'Korean', 'Mandarin', 'Arabic'],
    screenshots: ['/images/apps/atlas-live-dub-banner.svg'],
    overviewLong: 'Penerjemah suara dan auto-dubbing real-time bertenaga Groq Whisper dan 25+ model LLM Atlas Agent untuk komunikasi lintas bahasa.',
    howToPlay: 'Pilih bahasa asal & bahasa target, tekan Bicara, lalu klik Stop & Dub untuk mendengar hasil dubbing suara otomatis.',
  },
];

export const ANTICEIL_APPS = VOICE_APPS;
export const DISCORD_APPS = VOICE_APPS;
