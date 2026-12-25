import type { ContentIconName } from '@/shared/contracts/icons/content-icon';

export type PaidPlanId = 'nectar_basic' | 'nectar_boost' | 'royal_enterprise';
export type PlanGiftKey = 'pollen' | 'nectar' | 'royal';

export interface PlanPerkSpec {
  icon: ContentIconName;
  text: string;
  emphasis?: 'pollen' | 'nectar' | 'royal' | 'dew';
}

export interface PaidPlanDefinition {
  id: PaidPlanId;
  giftKey: PlanGiftKey;
  cardTitle: string;
  landingTitle: string;
  displayName: string;
  giftTitle: string;
  wishlistName: string;
  giftInventoryName: string;
  giftInventoryBadge: string;
  icon: ContentIconName;
  giftIcon: ContentIconName;
  badgeLabel: string;
  tagline: string;
  topBadge?: string;
  inlineBadge?: string;
  tierSubtitle?: string;
  monthlyPriceIdr: number;
  yearlyPriceIdr: number;
  yearlyMonthlyEquivalentIdr: number;
  dewMonthlyPrice: number;
  aiCreditsTag: string;
  summaryShort: string;
  summaryDescription: string;
  perks: readonly PlanPerkSpec[];
}

export function formatPlanIdr(amount: number): string {
  return `Rp ${Math.max(0, Math.round(amount)).toLocaleString('id-ID')}`;
}

export const PAID_PLAN_CATALOG: readonly PaidPlanDefinition[] = [
  {
    id: 'nectar_basic',
    giftKey: 'pollen',
    cardTitle: 'POLLEN',
    landingTitle: 'Pollen',
    displayName: 'Pollen',
    giftTitle: 'POLLEN',
    wishlistName: 'Pollen (Basic)',
    giftInventoryName: 'Pollen Pass (1 Bulan)',
    giftInventoryBadge: 'Starter Gift',
    icon: 'flower',
    giftIcon: 'flower',
    badgeLabel: 'BASIC',
    tagline: 'Siap untuk rangkaian interview perdana & chat premium',
    inlineBadge: 'BASIC',
    monthlyPriceIdr: 29000,
    yearlyPriceIdr: 290000,
    yearlyMonthlyEquivalentIdr: 24167,
    dewMonthlyPrice: 120,
    aiCreditsTag: '100 Kredit / Hari',
    summaryShort: 'Upload 50MB, HD 720p, Auto-Translate DM, +50 Honey Dew & Warm-up Unlimited',
    summaryDescription:
      'Upload file hingga 50MB & Streaming HD 720p 60fps, Translate unlimited & Auto-Translate DM/Group DM, Media & arsip tersimpan 90 hari (dijeda saat aktif), Emoji kustom & Super Reactions, Badge Pollen, 100 Kredit AI Atlas/hari, Warm-up Unlimited, semua suara Kokoro & +50 Honey Dew.',
    perks: [
      { icon: 'upload', text: 'Upload file hingga 50MB & Streaming HD 720p 60fps', emphasis: 'pollen' },
      { icon: 'globe', text: 'Translate pesan unlimited & Auto-Translate DM / Group DM', emphasis: 'pollen' },
      { icon: 'hourglass', text: 'Media Chat gratis: tersimpan 90 hari, dijeda selama aktif' },
      { icon: 'hourglass', text: '10 GB Antapps Storage · kuota untuk hasil Studio & arsip' },
      { icon: 'smile', text: 'Emoji kustom lintas Colony & Super Reactions tanpa batas' },
      { icon: 'star', text: 'Tema warna & ikon aplikasi eksklusif tier Pollen' },
      { icon: 'orbit', text: 'Memori Atlas 150 item (40K token) & 10 jadwal otomatis' },
      { icon: 'shield', text: 'Badge profil spesial Pollen' },
      { icon: 'zap', text: '100 Kredit AI Atlas / hari', emphasis: 'pollen' },
      { icon: 'mic', text: 'Copilot: Warm-up Unlimited' },
      { icon: 'droplet', text: '+50 Honey Dew per pembelian (hingga 100 mnt Live Dub / Interview)', emphasis: 'dew' },
    ],
  },
  {
    id: 'nectar_boost',
    giftKey: 'nectar',
    cardTitle: 'NECTAR',
    landingTitle: 'Nectar',
    displayName: 'Nectar',
    giftTitle: 'NECTAR',
    wishlistName: 'Nectar',
    giftInventoryName: 'Nectar Pass (1 Bulan)',
    giftInventoryBadge: 'Paling Populer',
    icon: 'rocket',
    giftIcon: 'honey',
    badgeLabel: 'Paling Populer',
    tagline: 'Paling hemat untuk final round, kreator & komunitas',
    topBadge: 'POPULAR',
    monthlyPriceIdr: 85000,
    yearlyPriceIdr: 850000,
    yearlyMonthlyEquivalentIdr: 70833,
    dewMonthlyPrice: 340,
    aiCreditsTag: '500 Kredit / Hari',
    summaryShort: '500 Kredit AI, 4K 60fps, Auto-Translate DM, 2 Boost & +200 Honey Dew',
    summaryDescription:
      'Upload 1GB & Streaming HD 4K 60fps, Translate unlimited + Auto-Translate DM + 2 Boost Colony, Media & arsip tersimpan 90 hari (dijeda saat aktif), Emoji kustom & Super Reactions, Banner/Avatar/GIF, 500 Kredit AI/hari, Warm-up Unlimited, Full Kokoro + diskon 15% Honey Dew & +200 Honey Dew.',
    perks: [
      { icon: 'upload', text: 'Upload file hingga 1GB & Streaming HD 4K 60fps', emphasis: 'nectar' },
      { icon: 'globe', text: 'Translate unlimited, Auto-Translate DM + 2 Boost Colony (Auto-Translate Colony)', emphasis: 'nectar' },
      { icon: 'hourglass', text: 'Media Chat gratis: tersimpan 90 hari, dijeda selama aktif' },
      { icon: 'hourglass', text: '50 GB Antapps Storage · kuota untuk hasil Studio & arsip' },
      { icon: 'smile', text: 'Emoji kustom lintas Colony & Super Reactions tanpa batas' },
      { icon: 'gem', text: '2 Free Colony Boosts & Free Reward Choice (3 pilihan bonus)' },
      { icon: 'user', text: 'Banner, avatar & animasi GIF profil kustom + Badge Nectar' },
      { icon: 'star', text: 'Tema warna & ikon aplikasi tier Pollen + Nectar' },
      { icon: 'orbit', text: 'Memori Atlas 500 item (150K token), 50 jadwal & pesan 4.000 karakter' },
      { icon: 'zap', text: '500 Kredit AI Atlas / hari', emphasis: 'nectar' },
      { icon: 'zap', text: 'BYOK: pakai API key provider sendiri (disimpan lokal)', emphasis: 'nectar' },
      { icon: 'mic', text: 'Copilot: Warm-up Unlimited & diskon 15% Honey Dew' },
      { icon: 'droplet', text: '+200 Honey Dew per pembelian (hingga 400 mnt Live Dub / Interview)', emphasis: 'dew' },
    ],
  },
  {
    id: 'royal_enterprise',
    giftKey: 'royal',
    cardTitle: 'ROYAL',
    landingTitle: 'Royal',
    displayName: 'Royal',
    giftTitle: 'ROYAL',
    wishlistName: 'Royal',
    giftInventoryName: 'Royal (1 Bulan)',
    giftInventoryBadge: 'Sovereign',
    icon: 'crown',
    giftIcon: 'crown',
    badgeLabel: 'Pro & Team',
    tagline: 'Untuk eksekutif, konsultan & tim Colony Enterprise',
    topBadge: 'ROYAL',
    tierSubtitle: 'Sovereign Colony Tier',
    monthlyPriceIdr: 499000,
    yearlyPriceIdr: 4990000,
    yearlyMonthlyEquivalentIdr: 415833,
    dewMonthlyPrice: 2000,
    aiCreditsTag: '1.000 Kredit AI / hari',
    summaryShort: '1.000 Kredit AI, Auto-Translate DM + 10 Boost, SSO & +1.000 Honey Dew',
    summaryDescription:
      'Corporate SSO (SAML/OIDC) & JIT Domain, Upload hingga 10GB & Streaming HD 4K 60fps (fair use), Translate unlimited + Auto-Translate DM + 10 Colony Boosts, Media & arsip tersimpan 90 hari (dijeda saat aktif), Emoji kustom & Super Reactions, Audit Log 365 hari, SLA 99.9%, 1.000 Kredit AI Atlas/hari + Dew & +1.000 Honey Dew.',
    perks: [
      { icon: 'star', text: 'Corporate SSO (SAML/OIDC), JIT Domain & Sovereign Team Access', emphasis: 'royal' },
      { icon: 'upload', text: 'Upload file hingga 10GB & Streaming HD 4K 60fps (fair use)', emphasis: 'royal' },
      { icon: 'globe', text: 'Translate unlimited, Auto-Translate DM + 10 Boost Colony', emphasis: 'royal' },
      { icon: 'hourglass', text: 'Media Chat 90 hari (dijeda saat aktif), Emoji kustom & Super Reactions' },
      { icon: 'hourglass', text: '200 GB Antapps Storage · kuota untuk hasil Studio & arsip' },
      { icon: 'gem', text: '10 Free Colony Boosts & Custom Banner / Avatar / GIF' },
      { icon: 'clipboard', text: 'Retensi Audit Log 365 hari, Dedicated SLA 99.9% & Badge Sovereign Crown' },
      { icon: 'star', text: 'Semua tema warna & ikon aplikasi Sovereign' },
      { icon: 'orbit', text: 'Memori Atlas 2.000 item (600K token), 200 jadwal & pesan 4.000 karakter' },
      { icon: 'gem', text: 'Free Reward Choice bulanan (3 pilihan bonus) & aktivasi Royal Colony Tier' },
      { icon: 'zap', text: '1.000 Kredit AI Atlas / hari + saldo Dew', emphasis: 'royal' },
      { icon: 'zap', text: 'BYOK: pakai API key provider sendiri (disimpan lokal)', emphasis: 'royal' },
      { icon: 'mic', text: 'Copilot: Warm-up Unlimited & diskon 15% Honey Dew' },
      { icon: 'droplet', text: '+1.000 Honey Dew per pembelian (hingga 2.000 mnt Live Dub / Interview)', emphasis: 'dew' },
    ],
  },
] as const;

export function getPaidPlanById(planOrGift?: string | null): PaidPlanDefinition {
  const raw = String(planOrGift || '').toLowerCase().trim();
  if (raw === 'royal' || raw === 'royal_enterprise') return PAID_PLAN_CATALOG[2];
  if (raw === 'nectar' || raw === 'nectar_boost' || raw === 'nitro' || raw === 'nectar_1y') {
    return PAID_PLAN_CATALOG[1];
  }
  return PAID_PLAN_CATALOG[0];
}
