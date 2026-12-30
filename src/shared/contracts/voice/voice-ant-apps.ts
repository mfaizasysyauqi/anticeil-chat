import React from 'react';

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

import { Palette, Crown, ScreenShare, Sparkles, NotebookPen, FileText, Clapperboard, Languages, Workflow, Spade, CircleDot, Dices, Waves, Building2 } from 'lucide-react';

function appBanner(filename: string): string {
  return `${import.meta.env.BASE_URL}images/apps/${filename}`;
}

export interface AntAppDefinition {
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

export const ANT_APPS: AntAppDefinition[] = [
  {
    id: 'notetaker',
    title: 'Notetaker',
    bannerTitle: 'NOTETAKER',
    developer: 'Anticeil Official',
    category: 'productivity',
    bannerGradient: 'from-primary to-surface-elevated',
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
    overviewLong: 'Notetaker merekam suara meeting dari panggilan Anticeil, tab meeting eksternal, atau mikrofon. Setiap potongan ditranskrip otomatis, lalu Atlas menyusun ringkasan, topik, keputusan, action items, dan pertanyaan terbuka yang tersimpan sebagai catatan meeting.',
    howToPlay: 'Buka Notetaker dari daftar aplikasi atau panggilan suara, pilih sumber audio dan bahasa, lalu mulai merekam. Setelah berhenti, klik Buat catatan AI untuk menyusun ringkasan.',
    bannerImage: appBanner('notetaker-banner.svg'),
    screenshots: [appBanner('notetaker-banner.svg')],
  },
  {
    id: 'pdf-toolkit',
    title: 'PDF Toolkit',
    bannerTitle: 'PDF TOOLKIT',
    developer: 'Anticeil Official',
    category: 'productivity',
    bannerGradient: 'from-accent-indigo to-surface-elevated',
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
    bannerImage: appBanner('pdf-toolkit-banner.svg'),
    screenshots: [appBanner('pdf-toolkit-banner.svg')],
  },
  {
    id: 'interview-copilot',
    title: 'Interview Copilot',
    bannerTitle: 'INTERVIEW COPILOT',
    developer: 'Anticeil Official',
    category: 'productivity',
    bannerGradient: 'from-accent-cyan to-surface-elevated',
    bannerImage: appBanner('interview-copilot-banner.svg'),
    iconBg: 'bg-primary/10 border border-primary/20',
    iconColor: 'text-primary',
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
    screenshots: [appBanner('interview-copilot-banner.svg')],
    overviewLong: 'Menggabungkan Atlas Interview dan Atlas Live Dub dalam satu panggung adaptif 4-preset: Warm-up lokal (gratis 15 mnt/hari), Interview (0.5 Dew/mnt), Live Dub Kokoro-82M (1.0 Dew/mnt), dan Full Assist.',
    howToPlay: 'Buka Interview Copilot untuk memilih salah satu dari 4 mode (Warm-up, Interview, Live Dub, Full Assist), unggah CV opsional, dan pilih aplikasi audio target.',
  },
  {
    id: 'live-dub',
    title: 'Live Dub',
    bannerTitle: 'LIVE DUB',
    developer: 'Anticeil Official',
    category: 'productivity',
    bannerGradient: 'from-primary to-surface-elevated',
    bannerImage: appBanner('live-dub-banner.svg'),
    iconBg: 'bg-primary/10 border border-primary/20',
    iconColor: 'text-primary',
    icon: Languages,
    tagline: 'Dubbing suara real-time ke bahasa target saat panggilan berlangsung.',
    description: 'Mendengarkan audio panggilan, menerjemahkannya, lalu membacakan hasilnya dengan TTS Kokoro secara langsung.',
    isRecent: true,
    voiceOnly: true,
    supportsStandalone: true,
    badge: 'AI',
    accentColor: 'hsl(var(--primary))',
    buttonClass: 'bg-primary hover:bg-primary/90 text-primary-foreground shadow-md shadow-primary/25 border-0',
    serverCount: 'Built-in AI App',
    supportedLanguages: ['Bahasa Indonesia', 'English, US', 'Japanese', 'French'],
    screenshots: [appBanner('live-dub-banner.svg')],
    overviewLong: 'Live Dub adalah panggung khusus dubbing: transkripsi audio masuk, terjemahan ke bahasa target, dan suara keluar via Kokoro TTS - tanpa panel tanya-jawab wawancara.',
    howToPlay: 'Buka Live Dub saat panggilan berlangsung, pilih bahasa target, lalu atur aplikasi audio yang ingin didubbing.',
  },
  {
    id: 'anticeil-flow',
    title: 'Flow Builder',
    manageSection: 'subscriptions',
    bannerTitle: 'FLOW BUILDER',
    developer: 'Anticeil Official',
    category: 'productivity',
    bannerGradient: 'from-primary to-surface-elevated',
    bannerImage: appBanner('anticeil-flow-banner.svg'),
    iconBg: 'bg-primary/10 border border-primary/20',
    iconColor: 'text-primary',
    icon: Workflow,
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
    overviewLong: 'Flow Builder adalah sistem orkestrasi alur kerja visual (workflow automation) mirip n8n. Hubungkan berbagai webhook, pemicu (trigger), API eksternal, dan aksi (actions) secara otomatis dalam diagram alur visual node-based tanpa koding rumit, terhubung langsung melalui Single Sign-On (SSO) akun Anticeil Anda.',
    howToPlay: 'Klik Luncurkan atau Buka Flow untuk masuk ke canvas otomasi. Tambahkan node trigger, hubungkan dengan node action atau webhook, lalu aktifkan flow untuk mengeksekusi otomasi secara real-time.',
  },
  {
    id: 'watch-together',
    title: 'Watch Together',
    bannerTitle: 'WATCH TOGETHER',
    developer: 'YouTube',
    category: 'entertainment',
    bannerGradient: 'from-destructive-solid to-surface-elevated',
    bannerImage: appBanner('watch-together-banner.svg'),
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
    title: 'Chess',
    bannerTitle: 'CHESS',
    developer: 'Anticeil Official',
    category: 'game',
    bannerGradient: 'from-warning-solid to-surface-elevated',
    bannerImage: appBanner('anticeil-chess-banner.svg'),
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
    id: 'color-cards',
    title: 'Color Cards',
    bannerTitle: 'COLOR CARDS',
    developer: 'Anticeil Official',
    category: 'game',
    bannerGradient: 'from-primary to-surface-elevated',
    bannerImage: appBanner('color-cards-banner.svg'),
    iconBg: 'bg-primary/10 border border-primary/20',
    iconColor: 'text-primary',
    icon: Spade,
    tagline: 'Game kartu 3D di meja kayu kenari bersama 3 bot AI...',
    description: 'Habiskan seluruh kartu Anda lebih dulu melawan 3 semut AI di meja kayu kenari.',
    isRecent: true,
    badge: 'OFFICIAL',
    accentColor: 'hsl(var(--primary))',
    buttonClass: 'bg-primary hover:bg-primary/90 text-primary-foreground shadow-md shadow-primary/25 border-0',
    serverCount: 'External AntApp',
    supportedLanguages: ['Bahasa Indonesia', 'English, US'],
    screenshots: [appBanner('color-cards-banner.svg')],
    launchUrl: 'https://color-cards.m-faizasysyauqi.workers.dev',
    overviewLong: 'Color Cards adalah game kartu 3D bergaya UNO di atas meja kayu kenari melawan 3 karakter semut AI, terhubung ke channel Anticeil melalui AntApps Bridge.',
    howToPlay: 'Pilih karakter semut, cocokkan warna atau angka kartu teratas, tekan SATU! saat tersisa 1 kartu, dan tangkap bot yang lupa berteriak SATU!.',
  },
  {
    id: 'orb-feast',
    title: 'Orb Feast',
    bannerTitle: 'ORB FEAST',
    developer: 'Anticeil Official',
    category: 'game',
    bannerGradient: 'from-success-solid to-surface-elevated',
    iconBg: 'bg-success/10 border border-success/20',
    iconColor: 'text-success-text',
    icon: CircleDot,
    tagline: 'Lahap orb lebih kecil, hindari paku hijau, jadi yang terbesar...',
    description: 'Arena pertarungan orb: makan pelet & orb lebih kecil, belah diri untuk mengejar lawan, dan hindari paku hijau.',
    isRecent: true,
    badge: 'OFFICIAL',
    accentColor: 'hsl(var(--success))',
    buttonClass: 'bg-success-solid hover:bg-success-solid/90 text-success-foreground shadow-md shadow-success/25 border-0',
    serverCount: 'External AntApp',
    supportedLanguages: ['Bahasa Indonesia', 'English, US'],
    launchUrl: 'https://orb-feast.m-faizasysyauqi.workers.dev',
    overviewLong: 'Orb Feast adalah game arena 2D serba cepat tempat Anda mengendalikan orb untuk melahap pelet serta lawan yang lebih kecil sambil menghindari ranjau paku hijau.',
    howToPlay: 'Arahkan orb dengan mouse atau sentuhan untuk memakan pelet. Gunakan Split untuk menyergap lawan lebih kecil dan Eject untuk menembakkan massa.',
  },
  {
    id: 'ludo-portal',
    title: 'Ludo Portal',
    bannerTitle: 'LUDO PORTAL',
    developer: 'Anticeil Official',
    category: 'game',
    bannerGradient: 'from-warning-solid to-surface-elevated',
    iconBg: 'bg-warning/10 border border-warning/20',
    iconColor: 'text-warning-text',
    icon: Dices,
    tagline: 'Balapan bidak Ludo 3D dengan Kotak Misteri & Pintu Rahasia...',
    description: 'Game papan Ludo 3D di meja kayu dengan kotak misteri, pintu rahasia, dan lemparan dadu interaktif.',
    isRecent: true,
    badge: 'OFFICIAL',
    accentColor: 'hsl(var(--warning))',
    buttonClass: 'bg-warning-solid hover:bg-warning-solid/90 text-warning-foreground shadow-md shadow-warning/25 border-0',
    serverCount: 'External AntApp',
    supportedLanguages: ['Bahasa Indonesia', 'English, US'],
    launchUrl: 'https://ludo-portal.m-faizasysyauqi.workers.dev',
    overviewLong: 'Ludo Portal adalah game Ludo 3D interaktif dengan mekanik Kotak Misteri dan Pintu Rahasia untuk memotong jalur menuju garis finis.',
    howToPlay: 'Lempar dadu, gerakkan bidak melewati kotak misteri dan pintu rahasia, lalu masukkan semua bidak ke mahkota tengah lebih dulu.',
  },
  {
    id: 'worm-coil',
    title: 'Worm Coil',
    bannerTitle: 'WORM COIL',
    developer: 'Anticeil Official',
    category: 'game',
    bannerGradient: 'from-info-solid to-surface-elevated',
    iconBg: 'bg-info/10 border border-info/20',
    iconColor: 'text-info-text',
    icon: Waves,
    tagline: 'Arena cacing neon serba cepat: kumpulkan energi & jebak lawan...',
    description: 'Kendalikan cacing neon di arena gelap, kumpulkan orb energi, aktifkan boost, dan potong jalur cacing lawan.',
    isRecent: true,
    badge: 'OFFICIAL',
    accentColor: 'hsl(var(--info))',
    buttonClass: 'bg-info-solid hover:bg-info-solid/90 text-info-foreground shadow-md shadow-info/25 border-0',
    serverCount: 'External AntApp',
    supportedLanguages: ['Bahasa Indonesia', 'English, US'],
    launchUrl: 'https://worm-coil.m-faizasysyauqi.workers.dev',
    overviewLong: 'Worm Coil adalah game arena cacing neon bergaya slither: kumpulkan energi bercahaya untuk memanjang, gunakan boost, dan jebak lawan agar menabrak tubuhmu.',
    howToPlay: 'Arahkan cacing dengan mouse atau sentuhan, tahan klik/spasi untuk boost, dan potong kepala cacing lawan.',
  },
  {
    id: 'jolly-tycoon',
    title: 'Jolly Tycoon',
    bannerTitle: 'JOLLY TYCOON',
    developer: 'Anticeil Official',
    category: 'game',
    bannerGradient: 'from-primary to-surface-elevated',
    iconBg: 'bg-primary/10 border border-primary/20',
    iconColor: 'text-primary',
    icon: Building2,
    tagline: 'Beli properti, bangun hotel, & menangkan Pelelangan Kilat...',
    description: 'Game papan taipan properti 3D: beli tanah, bangun hotel, buka Kartu Takdir, dan menangkan Pelelangan Kilat.',
    isRecent: true,
    badge: 'OFFICIAL',
    accentColor: 'hsl(var(--primary))',
    buttonClass: 'bg-primary hover:bg-primary/90 text-primary-foreground shadow-md shadow-primary/25 border-0',
    serverCount: 'External AntApp',
    supportedLanguages: ['Bahasa Indonesia', 'English, US'],
    launchUrl: 'https://jolly-tycoon.m-faizasysyauqi.workers.dev',
    overviewLong: 'Jolly Tycoon adalah game papan 3D strategi properti: lempar dadu, beli tanah dan bangun hotel, hadapi Kartu Takdir, serta menangkan Pelelangan Kilat.',
    howToPlay: 'Lempar dadu untuk bergerak di papan 3D, beli properti kosong, bangun rumah/hotel saat punya set lengkap, dan buat lawan bangkrut.',
  },
  {
    id: 'whiteboard',
    title: 'Jamspace Whiteboard',
    bannerTitle: 'JAMSPACE',
    developer: 'Anticeil Official',
    category: 'productivity',
    bannerGradient: 'from-info-solid to-surface-elevated',
    bannerImage: appBanner('jamspace-whiteboard-banner.svg'),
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
    bannerGradient: 'from-accent-purple to-surface-elevated',
    bannerImage: appBanner('share-screen-banner.svg'),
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
    id: 'anticeil-studio',
    title: 'Clip Studio',
    bannerTitle: 'CLIP STUDIO',
    developer: 'Anticeil Official',
    category: 'productivity',
    bannerGradient: 'from-primary to-surface-elevated',
    bannerImage: appBanner('clip-studio-banner.svg'),
    iconBg: 'bg-primary/10 border border-primary/20',
    iconColor: 'text-primary',
    icon: Clapperboard,
    tagline: 'Template otomasi konten kreator: transkrip, pilih momen, subtitle, render klip...',
    description: 'Buat dan jalankan template otomasi: transkripsi video, pilih momen klip terbaik, buat subtitle, lalu render klip pendek siap unggah.',
    isRecent: true,
    isPromoted: true,
    supportsStandalone: true,
    badge: 'OFFICIAL',
    accentColor: 'hsl(var(--primary))',
    buttonClass: 'bg-primary hover:bg-primary/90 active:bg-primary/80 text-primary-foreground shadow-md shadow-primary/25 border-0',
    serverCount: 'Official Core',
    supportedLanguages: ['Bahasa Indonesia', 'English, US'],
    overviewLong: 'Clip Studio menjalankan template otomasi berbasis DAG. Setiap langkah bisa berupa agent Atlas, connector, render media (ffmpeg), step desktop (Blender di Anticeil Desktop), atau approval manusia. Hasil render bisa diputar langsung dari timeline run.',
    howToPlay: 'Buka Studio, buat template Clip Studio, unggah video, lalu jalankan. Pantau timeline langkah dan setujui langkah yang menunggu approval.',
  },
];

export function resolveInterviewCopilotAlias(appId?: string | null): {
  canonicalId: string;
  initialPreset?: 'warm_up' | 'interview' | 'live_dub' | 'full_assist';
} {
  if (appId === 'atlas-interview' || appId === 'interview-copilot') {
    return { canonicalId: 'interview-copilot', initialPreset: 'interview' };
  }
  if (appId === 'atlas-live-dub' || appId === 'live-dub') {
    return { canonicalId: 'live-dub', initialPreset: 'live_dub' };
  }
  return { canonicalId: String(appId || '') };
}

