import React, { useState, useEffect } from 'react';
import {
  Gem,
  Zap,
  Check,
  ChevronDown,
  Sparkles,
  Heart,
  Star,
  ShieldCheck,
  Play,
  CreditCard,
  ShoppingBag,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { useTranslation } from '@/core/i18n';
import { toast } from 'sonner';
import confetti from 'canvas-confetti';
import { coloniesApi } from '@/features/colonies/api/colonies-api';
import {
  subscriptionsApi,
  type UserSubscription,
} from '@/features/billing/api/subscriptions-api';
import { getEffectivePlanId } from '@/features/billing/lib/plan-entitlements';
import { emitBadgesUpdated } from '@/features/badges';
import type { Colony } from '@/chat/chat-types';

const BOOST_PACKS = [
  {
    count: 1,
    name: '1x Colony Boost',
    price: 35000,
    priceFormatted: 'Rp 35.000 / bln',
    desc: 'Tingkatkan 1 slot boost ke colony pilihan Anda.',
    badge: 'Standard',
  },
  {
    count: 3,
    name: '3x Colony Boost Pack',
    price: 99000,
    priceFormatted: 'Rp 99.000 / bln',
    desc: 'Buka Level 2 Colony langsung bersama komunitas.',
    badge: 'Hemat 6%',
    popular: true,
  },
  {
    count: 5,
    name: '5x Colony Clan Pack',
    price: 150000,
    priceFormatted: 'Rp 150.000 / bln',
    desc: 'Buka kapasitas streaming 1080p dan 250 slot emoji kustom.',
    badge: 'Hemat 14%',
  },
];

export interface ColonyBoostSubtabProps {
  onNavigateSection?: (section: string) => void;
}

export function ColonyBoostSubtab({
  onNavigateSection,
}: ColonyBoostSubtabProps) {
  const { t } = useTranslation();
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(null);
  const [coloniesList, setColoniesList] = useState<Colony[]>([]);
  const [userSub, setUserSub] = useState<UserSubscription | null>(null);
  const [boostedColonies, setBoostedColonies] = useState<{
    [id: string]: number;
  }>({});
  const [isBuyBoostDialogOpen, setIsBuyBoostDialogOpen] = useState(false);
  const [targetColonyForBoost, setTargetColonyForBoost] = useState<Colony | null>(null);
  const [selectedBoostPack, setSelectedBoostPack] = useState(BOOST_PACKS[0]);
  const [isPurchasingBoost, setIsPurchasingBoost] = useState(false);

  useEffect(() => {
    subscriptionsApi.getSubscription().then(setUserSub).catch(() => {});
    const refreshSub = () => {
      subscriptionsApi.getSubscription().then(setUserSub).catch(() => {});
    };
    window.addEventListener('anticeil_subscription_changed', refreshSub);
    coloniesApi.getColonies().then((cols) => {
      const realColonies = cols.filter(
        (c) =>
          c.id !== 'direct-messages' &&
          c.initials !== 'DM' &&
          c.name !== 'Pesan Langsung' &&
          c.name !== 'Direct Messages',
      );
      setColoniesList(realColonies);
      const initial: Record<string, number> = {};
      realColonies.forEach((c) => {
        initial[c.id] = c.boostsCount || 0;
      });
      setBoostedColonies(initial);
    });
    return () => {
      window.removeEventListener('anticeil_subscription_changed', refreshSub);
    };
  }, []);

  const handleBoostColony = async (colony: Colony) => {
    if ((userSub?.boostSlots ?? 0) <= 0) {
      setTargetColonyForBoost(colony);
      setIsBuyBoostDialogOpen(true);
      return;
    }
    try {
      const res = await coloniesApi.boostHub(colony.id);
      confetti({ particleCount: 80, spread: 60, origin: { y: 0.6 } });
      setBoostedColonies((prev) => ({
        ...prev,
        [colony.id]:
          typeof res?.boostsCount === 'number'
            ? res.boostsCount
            : (prev[colony.id] || 0) + 1,
      }));
      setColoniesList((prev) =>
        prev.map((c) =>
          c.id === colony.id
            ? {
                ...c,
                boostsCount:
                  typeof res?.boostsCount === 'number'
                    ? res.boostsCount
                    : (c.boostsCount || 0) + 1,
                boostTier:
                  typeof res?.boostTier === 'number' ? res.boostTier : c.boostTier,
              }
            : c,
        ),
      );
      setUserSub((prev) =>
        prev
          ? {
              ...prev,
              boostSlots:
                typeof (res as any)?.remainingBoostSlots === 'number'
                  ? (res as any).remainingBoostSlots
                  : Math.max(0, prev.boostSlots - 1),
            }
          : null,
      );
      toast.success(
        t('Colony "{{colony}}" berhasil di-Boost! Level saat ini: Level {{tier}} 💎', { colony: colony.name, tier: res?.boostTier || colony.boostTier || 1 }),
      );
      emitBadgesUpdated();
    } catch (err: any) {
      toast.error(err?.message || t('Gagal melakukan boost'));
    }
  };

  const handleBuyBoostCheckout = async (pack: (typeof BOOST_PACKS)[0], colonyId?: string) => {
    setIsPurchasingBoost(true);
    try {
      await subscriptionsApi.runGatewayCheckout({
        mayarPayload: { isBoost: true, count: pack.count, colonyId },
        createMidtransToken: () => subscriptionsApi.createBoostToken(pack.count, colonyId),
        verifyMidtransPayment: (orderId) => subscriptionsApi.verifyMidtransPayment(orderId),
        mayarOpenMessage: t('Halaman pembayaran Mayar dibuka. Selesaikan pembayaran untuk mengaktifkan Boost.'),
        pendingMessage: t('Pembayaran sedang diproses (QRIS/GoPay/VA).'),
        redirectMessage: t('Selesaikan pembayaran di tab baru, lalu cek status di tab Tagihan.'),
        onDone: () => setIsPurchasingBoost(false),
        onVerified: async () => {
          if (colonyId) {
            await coloniesApi.boostHub(colonyId);
            setBoostedColonies((prev) => ({
              ...prev,
              [colonyId]: (prev[colonyId] || 0) + 1,
            }));
          }
          const latestSub = await subscriptionsApi.getSubscription();
          setUserSub(latestSub);
          confetti({ particleCount: 100, spread: 70, origin: { y: 0.6 } });
          toast.success(t('Pembayaran berhasil! {{name}} telah aktif! 🎉', { name: pack.name }));
          setIsBuyBoostDialogOpen(false);
        },
      });
    } catch (err: any) {
      toast.error(err?.message || t('Gagal memproses pembayaran'));
    } finally {
      setIsPurchasingBoost(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* ── 1. HEADER WITH EXPLANATION & VIDEO CARD ── */}
      <div className="flex flex-col lg:flex-row items-start justify-between gap-6">
        <div className="space-y-3 max-w-md">
          <div className="flex items-center gap-2.5">
            <div className="size-10 rounded-xl bg-info/10 border border-info/20 flex items-center justify-center text-info-text shadow-xs">
              <Gem className="w-6 h-6 fill-info/20" />
            </div>
            <h2 className="text-2xl font-black tracking-tight text-foreground">
              {t('Colony Boosts')}
            </h2>
          </div>
          <p className="text-xs text-muted-foreground leading-relaxed">
            {t(
              'Boosting a colony unlocks perks for everyone in that colony. You can manage your Boosts here (add, subtract, cancel — just beware the 7 day cooldown).',
            )}{' '}
            <button
              type="button"
              onClick={() =>
                toast.info(
                  t(
                    'Colony Boost memberikan peningkatan kapasitas file, kualitas stream, dan ratusan slot emoji.',
                  ),
                )
              }
              className="text-primary hover:underline font-medium inline cursor-pointer"
            >
              {t('Learn more')}
            </button>
          </p>

          {/* User's Boost Slots Status Card */}
          <div className="p-3 rounded-2xl border border-info/30 bg-info/5 flex items-center justify-between gap-3 shadow-2xs">
            <div className="flex items-center gap-3">
              <Sparkles className="w-5 h-5 text-info-text shrink-0" />
              <div>
                <div className="text-xs font-bold text-foreground flex items-center gap-2">
                  <span>
                    {getEffectivePlanId(userSub) === 'royal_enterprise'
                      ? t('Langganan Royal Enterprise Aktif')
                      : getEffectivePlanId(userSub) === 'nectar_boost'
                      ? t('Langganan Nectar Aktif')
                      : getEffectivePlanId(userSub) === 'nectar_basic'
                      ? t('Langganan Pollen Aktif')
                      : t('Slot Colony Boost')}
                  </span>
                  <span className="text-[10px] font-black px-1.5 py-0.2 rounded-full bg-info/20 text-info-text">
                    {userSub?.boostSlots ?? 0} {t('Slot Tersedia')}
                  </span>
                </div>
                <div className="text-[11px] text-muted-foreground">
                  {(userSub?.boostSlots ?? 0) > 0
                    ? t('Anda dapat meningkatkan colony favorit Anda sekarang!')
                    : t('Berlangganan Nectar (2 slot) atau Royal Enterprise (10 slot), atau beli slot boost langsung.')}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <Button
                size="sm"
                onClick={() => {
                  setTargetColonyForBoost(null);
                  setIsBuyBoostDialogOpen(true);
                }}
                className="bg-info-solid hover:bg-info-solid/90 text-info-foreground font-bold text-[11px] h-7 px-3 rounded-xl shadow-xs cursor-pointer flex items-center gap-1.5"
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                <span>{t('Beli Slot Boost')}</span>
              </Button>
            </div>
          </div>
        </div>

        {/* Video Mockup Thumbnail Card */}
        <div
          onClick={() =>
            toast.success(
              t('Memutar panduan interaktif: Cara kerja Colony Boost.'),
            )
          }
          className="w-full lg:w-72 h-36 rounded-2xl bg-linear-to-br from-accent-indigo via-accent-purple to-info border border-accent-purple/30 p-3.5 flex flex-col justify-between text-scrim-foreground relative overflow-hidden shadow-xl cursor-pointer group hover:border-accent-purple/60 transition-all shrink-0"
        >
          <div className="absolute inset-0 bg-scrim group-hover:bg-scrim/80 transition-colors" />
          <div className="relative z-10 flex items-center justify-between">
            <span className="text-[11px] font-bold text-scrim-foreground/90">
              {t('How do Boosts work?')}
            </span>
            <Gem className="w-4 h-4 text-info" />
          </div>
          {/* Centered Play Button */}
          <div className="relative z-10 size-11 rounded-full bg-scrim-foreground/20 group-hover:bg-scrim-foreground/30 backdrop-blur-md border border-scrim-border flex items-center justify-center mx-auto text-scrim-foreground shadow-lg transition-transform group-hover:scale-110">
            <Play className="w-5 h-5 fill-current ml-0.5" />
          </div>
          <div className="relative z-10 text-[10px] text-scrim-muted font-mono text-center">
            {t('2:14 • Tutorial Video')}
          </div>
        </div>
      </div>

      {/* ── 2. PROMO BANNER: GET 2 BOOSTS WITH NECTAR ── */}
      <div className="rounded-2xl p-4 bg-linear-to-r from-accent-purple/15 via-accent-indigo/15 to-info/15 border border-accent-purple/30 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-sm">
        <div className="flex items-center gap-3.5">
          <div className="size-10 rounded-xl bg-accent-purple/20 border border-accent-purple/40 flex items-center justify-center text-accent-purple-text shrink-0">
            <Zap className="w-5 h-5 fill-current text-info-text" />
          </div>
          <div>
            <div className="text-sm font-bold text-foreground">
              {t('Get 2 Boosts with Nectar!')}
            </div>
            <div className="text-xs text-muted-foreground">
              {t('Nectar users get 2 Boosts included with their membership.')}{' '}
              <button
                type="button"
                onClick={() => onNavigateSection?.('nitro')}
                className="text-primary hover:underline font-medium inline cursor-pointer"
              >
                {t('Learn more')}
              </button>
            </div>
          </div>
        </div>

        <Button
          size="sm"
          onClick={() => onNavigateSection?.('nitro')}
          className="bg-tier-nectar hover:bg-tier-nectar/90 text-tier-nectar-foreground font-black text-xs h-8 px-4 rounded-xl shadow-md cursor-pointer shrink-0"
        >
          <Zap className="w-3.5 h-3.5 fill-current mr-1.5" />
          <span>{t('Get Nectar')}</span>
        </Button>
      </div>

      {/* ── 3. COLONY BOOST PERK LEVELS (Discord 1:1 Parity) ── */}
      <div className="space-y-4 pt-2">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-foreground">
            {t('Colony Level Milestones')}
          </h3>
          <span className="text-xs text-muted-foreground">
            {t('Tier perks apply to all colony members')}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* LEVEL 1 */}
          <div className="rounded-2xl border border-border bg-card p-5 space-y-4 shadow-xs relative overflow-hidden flex flex-col justify-between">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black uppercase tracking-wider text-info-text flex items-center gap-1.5">
                  <Gem className="w-4 h-4 fill-current" />
                  LEVEL 1
                </span>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-info/10 text-info-text border border-info/20">
                  {t('2 Boosts')}
                </span>
              </div>
              <div className="space-y-2 text-xs text-muted-foreground pt-1 border-t border-border/50">
                {[
                  t('+50 custom emoji slots (100 total)'),
                  t('+24 custom sticker slots (30 total)'),
                  t('128 Kbps high fidelity audio'),
                  t('720p 60fps Go Live streams'),
                  t('Banner Profil, Sidebar & Latar Undangan kustom (gambar statis)'),
                  t('Animated colony icon display'),
                  t('Auto-Translate Chat real-time di hingga 2 channel'),
                  t('Media colony aman & timer hapus di-pause (+90 hari setelah berakhir)'),
                ].map((item, idx) => (
                  <div
                    key={idx}
                    className="flex items-start gap-2 leading-tight"
                  >
                    <Check className="w-3.5 h-3.5 text-info-text shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </div>
                ))}
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                const el = document.getElementById('my-colonies-boost-section');
                if (el) el.scrollIntoView({ behavior: 'smooth' });
                else toast.info(t('Pilih colony di daftar bawah untuk mengaktifkan Boost.'));
              }}
              className="w-full text-xs font-bold rounded-xl cursor-pointer"
            >
              {t('Boost Colony')}
            </Button>
          </div>

          {/* LEVEL 2 */}
          <div className="rounded-2xl border-2 border-accent-purple/40 bg-card p-5 space-y-4 shadow-md relative overflow-hidden flex flex-col justify-between">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black uppercase tracking-wider text-accent-purple-text flex items-center gap-1.5">
                  <Gem className="w-4 h-4 fill-current" />
                  LEVEL 2
                </span>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-accent-purple/15 text-accent-purple-text border border-accent-purple/30">
                  {t('7 Boosts')}
                </span>
              </div>
              <div className="space-y-2 text-xs text-muted-foreground pt-1 border-t border-border/50">
                {[
                  t('Everything in Level 1 and...'),
                  t('+50 more emoji slots (150 total)'),
                  t('+30 sticker slots (60 total)'),
                  t('256 Kbps studio audio quality'),
                  t('1080p 60fps Go Live streams'),
                  t('Banner animasi (GIF) di Profil, Sidebar & Latar Undangan'),
                  t('50MB upload limit for all members'),
                  t('Auto-Translate Chat real-time di semua channel Colony'),
                  t('Custom role icons for members'),
                ].map((item, idx) => (
                  <div
                    key={idx}
                    className="flex items-start gap-2 leading-tight"
                  >
                    <Check className="w-3.5 h-3.5 text-accent-purple-text shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </div>
                ))}
              </div>
            </div>
            <Button
              size="sm"
              onClick={() => {
                const el = document.getElementById('my-colonies-boost-section');
                if (el) el.scrollIntoView({ behavior: 'smooth' });
                else toast.info(t('Pilih colony di daftar bawah untuk mengaktifkan Boost.'));
              }}
              className="w-full bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold rounded-xl cursor-pointer shadow-xs"
            >
              {t('Boost Colony')}
            </Button>
          </div>

          {/* LEVEL 3 */}
          <div className="rounded-2xl border border-border bg-card p-5 space-y-4 shadow-xs relative overflow-hidden flex flex-col justify-between">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black uppercase tracking-wider text-warning-text flex items-center gap-1.5">
                  <Gem className="w-4 h-4 fill-current" />
                  LEVEL 3
                </span>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-warning/10 text-warning-text border border-warning/20">
                  {t('14 Boosts')}
                </span>
              </div>
              <div className="space-y-2 text-xs text-muted-foreground pt-1 border-t border-border/50">
                {[
                  t('Everything in Level 2 and...'),
                  t('+100 more emoji slots (250 total)'),
                  t('+60 sticker slots (120 total)'),
                  t('384 Kbps maximum audio bitrate'),
                  t('Vanity invite URL (e.g. .gg/nama)'),
                  t('100MB file upload limit for members'),
                ].map((item, idx) => (
                  <div
                    key={idx}
                    className="flex items-start gap-2 leading-tight"
                  >
                    <Check className="w-3.5 h-3.5 text-warning-text shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </div>
                ))}
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                const el = document.getElementById('my-colonies-boost-section');
                if (el) el.scrollIntoView({ behavior: 'smooth' });
                else toast.info(t('Pilih colony di daftar bawah untuk mengaktifkan Boost.'));
              }}
              className="w-full text-xs font-bold rounded-xl cursor-pointer"
            >
              {t('Boost Colony')}
            </Button>
          </div>
        </div>
      </div>

      {/* ── 4. YOUR ACTIVE COLONY BOOSTS ── */}
      <div id="my-colonies-boost-section" className="space-y-3 pt-2">
        <h3 className="text-sm font-bold text-foreground">
          {t('Your Boosts & Supported Colonies')}
        </h3>

        <div className="rounded-2xl border border-border bg-card divide-y divide-border/60 overflow-hidden shadow-xs">
          {coloniesList.length === 0 ? (
            <div className="p-6 text-center space-y-1">
              <div className="text-xs font-bold text-foreground">
                {t('Belum ada Colony yang diikuti')}
              </div>
              <p className="text-[11px] text-muted-foreground">
                {t('Buat atau gabung ke sebuah Colony terlebih dahulu untuk menerapkan Colony Boost.')}
              </p>
            </div>
          ) : (
            coloniesList.map((colony) => {
              const userBoostCount = boostedColonies[colony.id] || 0;
              return (
                <div
                  key={colony.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-muted/20 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div className="size-11 rounded-2xl bg-muted/80 border border-border flex items-center justify-center text-sm font-bold text-foreground select-none shadow-2xs">
                      {colony.initials || '🛡️'}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-foreground">
                          {colony.name}
                        </span>
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-info/10 text-info-text border border-info/20">
                          {t('Level {{level}}', { level: colony.boostTier || 0 })}
                        </span>
                      </div>
                      <div className="text-[11px] text-muted-foreground mt-0.5">
                        {userBoostCount} {t('boosts aktif bulan ini')}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-end sm:self-center">
                    <Button
                      size="sm"
                      onClick={() => handleBoostColony(colony)}
                      className="bg-info-solid hover:bg-info-solid/90 text-info-foreground font-bold text-xs h-8 px-3 rounded-xl flex items-center gap-1.5 cursor-pointer shadow-xs"
                    >
                      <Gem className="w-3.5 h-3.5 fill-current" />
                      <span>{t('Boost Colony')}</span>
                    </Button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* ── 5. BENEFIT HIGHLIGHT TILES ── */}
      <div className="space-y-4 pt-2">
        <h3 className="text-xl font-bold text-foreground text-center">
          {t('Give your community a Boost & be recognized')}
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="rounded-2xl border border-border bg-card p-5 space-y-3 text-center shadow-xs">
            <div className="size-12 rounded-2xl bg-info/10 border border-info/20 flex items-center justify-center text-info-text mx-auto shadow-xs">
              <Gem className="w-6 h-6 text-info-text" />
            </div>
            <div className="text-xs font-bold text-foreground">
              {t('Display your support with a Member List icon')}
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-card p-5 space-y-3 text-center shadow-xs">
            <div className="size-12 rounded-2xl bg-info/10 border border-info/20 flex items-center justify-center text-info-text mx-auto shadow-xs">
              <Star className="w-6 h-6 fill-info/40 text-info-text animate-pulse" />
            </div>
            <div className="text-xs font-bold text-foreground">
              {t('Unlock a profile badge that evolves over time')}
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-card p-5 space-y-3 text-center shadow-xs">
            <div className="size-12 rounded-2xl bg-info/10 border border-info/20 flex items-center justify-center text-info-text mx-auto shadow-xs">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div className="text-xs font-bold text-foreground">
              {t('Get an exclusive Booster role')}
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-card p-5 space-y-3 text-center shadow-xs">
            <div className="size-12 rounded-2xl bg-info/10 border border-info/20 flex items-center justify-center text-info-text mx-auto shadow-xs">
              <Heart className="w-6 h-6 fill-info/40" />
            </div>
            <div className="text-xs font-bold text-foreground">
              {t('Show support for your community')}
            </div>
          </div>
        </div>
      </div>

      {/* ── 6. BOOSTING FAQ ── */}
      <div className="space-y-4 pt-4">
        <h3 className="text-xl font-bold text-foreground">
          {t('Boosting FAQ')}
        </h3>

        <div className="rounded-2xl border border-border bg-card divide-y divide-border/60 overflow-hidden shadow-xs">
          {[
            {
              q: 'What is a Colony Boost?',
              a: 'Colony Boosting is a way to support your favorite community and unlock premium perks for all members, such as better audio, 1080p/4K streams, custom vanity URLs, and hundreds of extra emoji slots.',
            },
            {
              q: 'How do I Boost a colony?',
              a: "Click 'Boost this colony' next to any colony in your list above, or click the colony dropdown menu in the sidebar and choose Colony Boost.",
            },
            {
              q: 'Can I Boost a Colony multiple times?',
              a: 'Yes! You can apply multiple Boosts to the same colony to help it reach higher perk levels faster.',
            },
            {
              q: 'Can I continue Boosting a colony after it reaches Level 3?',
              a: 'Yes, you can continue boosting a Level 3 colony to provide a buffer against expired boosts and ensure the colony never loses its Level 3 status.',
            },
            {
              q: "What are 'additional perks' and how are they different from Levels?",
              a: 'Additional perks allow colonies to unlock specialized benefits such as extra soundboard slots or custom themes even before hitting the next full milestone level.',
            },
            {
              q: 'How much do the new additional perks cost?',
              a: 'Additional perks are unlocked using available Boost slots or through community contributor points.',
            },
            {
              q: 'Are additional perks replacing the current colony level system?',
              a: 'No, the 3-tier Level system remains the core progression milestone for all colonies.',
            },
            {
              q: 'Do additional perks use separate Boosts from my colony level?',
              a: "No, all Boosts contribute towards your colony's total level pool.",
            },
            {
              q: 'Are additional perks a one-time purchase, or do they require ongoing Boosts?',
              a: 'Perks remain active as long as the colony maintains the required number of active subscriber boosts.',
            },
          ].map((faq, i) => {
            const isOpen = openFaqIndex === i;
            return (
              <div key={i}>
                <button
                  type="button"
                  onClick={() => setOpenFaqIndex(isOpen ? null : i)}
                  className="w-full p-4 flex items-center justify-between text-left hover:bg-muted/30 transition-colors cursor-pointer"
                >
                  <span className="text-xs font-bold text-foreground">
                    {t(faq.q)}
                  </span>
                  <ChevronDown
                    className={cn(
                      'w-4 h-4 text-muted-foreground transition-transform duration-200 shrink-0 ml-2',
                      isOpen && 'rotate-180',
                    )}
                  />
                </button>
                {isOpen && (
                  <div className="px-4 pb-4 pt-1 text-xs text-muted-foreground leading-relaxed bg-muted/10 border-t border-border/40">
                    {t(faq.a)}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* ── 7. BUY BOOST PACKS DIALOG (MIDTRANS SNAP) ── */}
      <Dialog open={isBuyBoostDialogOpen} onOpenChange={setIsBuyBoostDialogOpen}>
        <DialogContent size="md" className="space-y-4">
          <DialogHeader className="space-y-1 text-left">
            <div className="flex items-center gap-2 text-info-text">
              <Gem className="w-5 h-5 fill-current" />
              <DialogTitle className="text-base font-bold text-foreground">
                {targetColonyForBoost
                  ? t('Beli Boost untuk "{{name}}"', { name: targetColonyForBoost.name })
                  : t('Beli Slot Colony Boost')}
              </DialogTitle>
            </div>
            <p className="text-xs text-muted-foreground">
              {t(
                'Pembayaran instan dan aman via QRIS, GoPay, ShopeePay, Virtual Account, & Kartu Kredit.',
              )}
            </p>
          </DialogHeader>

          {/* Pack Selection */}
          <div className="space-y-2.5 pt-1">
            {BOOST_PACKS.map((pack) => {
              const isSelected = selectedBoostPack.count === pack.count;
              return (
                <div
                  key={pack.count}
                  onClick={() => setSelectedBoostPack(pack)}
                  className={cn(
                    'p-3.5 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-3 select-none',
                    isSelected
                      ? 'border-info bg-info/10 ring-1 ring-info/40 text-foreground'
                      : 'border-border/60 bg-muted/20 hover:bg-muted/40 text-muted-foreground',
                  )}
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-foreground">{t(pack.name)}</span>
                      <span className="text-[10px] font-black px-1.5 py-0.2 rounded-full bg-info/20 text-info-text">
                        {t(pack.badge)}
                      </span>
                    </div>
                    <div className="text-[11px] text-muted-foreground">{t(pack.desc)}</div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs font-black text-foreground font-mono">
                      {pack.priceFormatted}
                    </div>
                    {isSelected && <Check className="w-3.5 h-3.5 text-info-text ml-auto mt-1" />}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Target Colony summary if selected */}
          {targetColonyForBoost && (
            <div className="p-3 rounded-xl bg-muted/40 border border-border/50 flex items-center justify-between text-xs">
              <span className="text-muted-foreground">{t('Diterapkan otomatis ke:')}</span>
              <span className="font-bold text-foreground">{targetColonyForBoost.name}</span>
            </div>
          )}

          {/* Action buttons */}
          <div className="pt-2 flex items-center justify-end gap-2.5">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={isPurchasingBoost}
              onClick={() => setIsBuyBoostDialogOpen(false)}
              className="text-xs font-medium cursor-pointer"
            >
              {t('Batal')}
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={isPurchasingBoost}
              onClick={() => handleBuyBoostCheckout(selectedBoostPack, targetColonyForBoost?.id)}
              className="bg-info-solid hover:bg-info-solid/90 text-info-foreground font-bold text-xs h-9 px-4 rounded-xl flex items-center gap-2 cursor-pointer shadow-xs"
            >
              <CreditCard className="w-4 h-4" />
              <span>
                {isPurchasingBoost ? t('Memproses...') : t('Bayar {{price}}', { price: selectedBoostPack.priceFormatted.split(' /')[0] })}
              </span>
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
