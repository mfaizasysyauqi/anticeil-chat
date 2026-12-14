import React from 'react';
import { AnticeilLogo } from '@/shared/ui/anticeil-logo';

export function YouTubeIcon({ className = 'size-4' }: { className?: string }) {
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

import { Palette, Crown, ScreenShare, Sparkles, NotebookPen, FileText } from 'lucide-react';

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
  supportsStandalone?: boolean;
  manageSection?: string;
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
    id: 'notetaker',
    title: 'Atlas Notetaker',
    bannerTitle: 'ATLAS NOTETAKER',
    developer: 'Anticeil Official',
    category: 'productivity',
    bannerGradient: 'from-primary via-accent-indigo to-surface-elevated',
    iconBg: 'bg-primary/10 border border-primary/20',
    iconColor: 'text-primary',
    icon: NotebookPen,
    tagline: 'Catatan meeting otomatis: transkrip suara jadi ringkasan, keputusan, dan action items...',
    description: 'Rekam suara panggilan atau tab meeting, transkripsi otomatis, lalu Atlas menyusun catatan terstruktur yang bisa ditanyai.',
    isRecent: true,
    isPromoted: true,
    supportsStandalone: true,
    badge: 'AI',
    accentColor: 'hsl(var(--primary))',
    buttonClass: 'bg-primary hover:bg-primary/90 active:bg-primary/80 text-primary-foreground shadow-md shadow-primary/25 border-0',
    serverCount: 'Built-in AI App',
    supportedLanguages: ['Bahasa Indonesia', 'English, US'],
    overviewLong: 'Atlas Notetaker merekam suara meeting dari panggilan Anticeil, tab meeting eksternal, atau mikrofon. Setiap potongan ditranskrip otomatis, lalu Atlas menyusun ringkasan, topik, keputusan, action items, dan pertanyaan terbuka yang tersimpan sebagai catatan meeting.',
    howToPlay: 'Buka Atlas Notetaker dari daftar aplikasi atau panggilan suara, pilih sumber audio dan bahasa, lalu mulai merekam. Setelah berhenti, klik Buat catatan AI untuk menyusun ringkasan.',
    bannerImage: '/images/apps/atlas-notetaker-banner.svg',
    screenshots: ['/images/apps/atlas-notetaker-banner.svg'],
  },
  {
    id: 'pdf-toolkit',
    title: 'PDF Toolkit',
    bannerTitle: 'PDF TOOLKIT',
    developer: 'Anticeil Official',
    category: 'productivity',
    bannerGradient: 'from-accent-indigo via-primary to-surface-elevated',
    iconBg: 'bg-primary/10 border border-primary/20',
    iconColor: 'text-primary',
    icon: FileText,
    tagline: 'Gabung, pecah, rotasi, dan konversi PDF langsung di perangkat...',
    description: 'Toolkit dokumen di perangkat: gabung PDF, ambil/hapus halaman, pecah per halaman, rotasi, dan gambar ke PDF tanpa upload ke server.',
    isRecent: true,
    isPromoted: true,
    supportsStandalone: true,
    badge: 'UTILITY',
    accentColor: 'hsl(var(--primary))',
    buttonClass: 'bg-primary hover:bg-primary/90 active:bg-primary/80 text-primary-foreground shadow-md shadow-primary/25 border-0',
    serverCount: 'Built-in Utility',
    supportedLanguages: ['Bahasa Indonesia', 'English, US'],
    overviewLong: 'PDF Toolkit memproses dokumen langsung di perangkat: menggabungkan beberapa PDF, mengambil atau menghapus rentang halaman, memecah dokumen per halaman menjadi ZIP, memutar halaman, dan mengubah gambar PNG/JPG menjadi PDF. File tidak diunggah ke server.',
    howToPlay: 'Pilih operasi, masukkan file (bisa drag & drop), atur rentang halaman bila perlu, lalu klik Proses dan unduh hasilnya.',
    bannerImage: '/images/apps/pdf-toolkit-banner.svg',
    screenshots: ['/images/apps/pdf-toolkit-banner.svg'],
  },
  {
    id: 'atlas-copilot',
    title: 'Atlas Copilot',
    bannerTitle: 'ATLAS COPILOT',
    developer: 'Anticeil Official',
    category: 'productivity',
    bannerGradient: 'from-accent-cyan via-primary to-accent-teal',
    bannerImage: '/images/apps/atlas-copilot-banner.svg',
    iconBg: 'bg-accent-cyan/10 border border-accent-cyan/25',
    iconColor: 'text-accent-cyan-text',
    icon: Sparkles,
    tagline: 'Suite AI 4-in-1: Warm-up, Interview Copilot, Live Dub, & Full Assist...',
    description: 'Satu asisten terpadu untuk latihan wawancara, poin jawaban berbasis CV (<400ms), dan dubbing suara real-time ke bahasa target.',
    isRecent: true,
    isPromoted: true,
    voiceOnly: true,
    supportsStandalone: true,
    badge: 'AI',
    accentColor: 'hsl(var(--accent-cyan))',
    buttonClass: 'bg-accent-cyan hover:opacity-90 text-accent-cyan-foreground shadow-md shadow-accent-cyan/25 border-0',
    serverCount: 'Built-in AI App',
    supportedLanguages: ['Bahasa Indonesia', 'English, US', 'Japanese', 'French'],
    screenshots: ['/images/apps/atlas-copilot-banner.svg'],
    overviewLong: 'Menggabungkan Atlas Interview dan Atlas Live Dub dalam satu panggung adaptif 4-preset: Warm-up lokal (gratis 15 mnt/hari), Interview (0.5 Dew/mnt), Live Dub Kokoro-82M (1.0 Dew/mnt), dan Full Assist.',
    howToPlay: 'Buka Atlas Copilot untuk memilih salah satu dari 4 mode (Warm-up, Interview, Live Dub, Full Assist), unggah CV opsional, dan pilih aplikasi audio target.',
  },
  {
    id: 'anticeil-flow',
    title: 'Anticeil Flow',
    manageSection: 'subscriptions',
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
];

export function resolveAtlasCopilotAlias(appId?: string | null): {
  canonicalId: string;
  initialPreset?: 'warm_up' | 'interview' | 'live_dub' | 'full_assist';
} {
  if (appId === 'atlas-interview') {
    return { canonicalId: 'atlas-copilot', initialPreset: 'interview' };
  }
  if (appId === 'atlas-live-dub') {
    return { canonicalId: 'atlas-copilot', initialPreset: 'live_dub' };
  }
  if (appId === 'atlas-copilot') {
    return { canonicalId: 'atlas-copilot', initialPreset: 'interview' };
  }
  return { canonicalId: String(appId || '') };
}

export const ANTICEIL_APPS = VOICE_APPS;
export const DISCORD_APPS = VOICE_APPS;
