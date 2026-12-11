import { useState, useEffect } from 'react';
import { Gem, Zap, Sparkles, ShoppingBag } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { useTranslation } from '@/core/i18n/index';
import { toast } from 'sonner';
import confetti from 'canvas-confetti';
import { coloniesApi } from '@/features/colonies/api/colonies-api';
import {
  subscriptionsApi,
  type UserSubscription,
} from '@/features/billing/data/datasources/subscriptions-api';
import { getEffectivePlanId } from '@/features/billing/lib/plan-entitlements';
import { emitBadgesUpdated } from '@/features/badges/index';
import type { Colony } from '@/features/chat/domain/entities/chat-types';
import { BOOST_PACKS, type BoostPack } from '@/features/user-settings/presentation/components/tabs/billing/colony-boost-packs';
import { ColonyBoostPerkLevels } from '@/features/user-settings/presentation/components/tabs/billing/colony-boost-perk-levels';
import { ColonyBoostColonyList } from '@/features/user-settings/presentation/components/tabs/billing/colony-boost-colony-list';
import { ColonyBoostBenefits } from '@/features/user-settings/presentation/components/tabs/billing/colony-boost-benefits';
import { ColonyBoostFaq } from '@/features/user-settings/presentation/components/tabs/billing/colony-boost-faq';
import { ColonyBoostDialog } from '@/features/user-settings/presentation/components/tabs/billing/colony-boost-dialog';

export interface ColonyBoostSubtabProps {
  onNavigateSection?: (section: string) => void;
}

export function ColonyBoostSubtab({
  onNavigateSection,
}: ColonyBoostSubtabProps) {
  const { t } = useTranslation();
  const [coloniesList, setColoniesList] = useState<Colony[]>([]);
  const [userSub, setUserSub] = useState<UserSubscription | null>(null);
  const [boostedColonies, setBoostedColonies] = useState<{
    [id: string]: number;
  }>({});
  const [isBuyBoostDialogOpen, setIsBuyBoostDialogOpen] = useState(false);
  const [targetColonyForBoost, setTargetColonyForBoost] = useState<Colony | null>(null);
  const [selectedBoostPack, setSelectedBoostPack] = useState<BoostPack>(BOOST_PACKS[0]);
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

  const handleBuyBoostCheckout = async (pack: BoostPack, colonyId?: string) => {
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
                  <span className="text-xss font-black px-1.5 py-0.2 rounded-full bg-info/20 text-info-text">
                    {userSub?.boostSlots ?? 0} {t('Slot Tersedia')}
                  </span>
                </div>
                <div className="text-2xs text-muted-foreground">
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
                className="bg-info-solid hover:bg-info-solid/90 text-info-foreground font-bold text-2xs h-7 px-3 rounded-xl shadow-xs cursor-pointer flex items-center gap-1.5"
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                <span>{t('Beli Slot Boost')}</span>
              </Button>
            </div>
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

      <ColonyBoostPerkLevels />

      <ColonyBoostColonyList
        coloniesList={coloniesList}
        boostedColonies={boostedColonies}
        onBoostColony={handleBoostColony}
      />

      <ColonyBoostBenefits />

      <ColonyBoostFaq />

      <ColonyBoostDialog
        open={isBuyBoostDialogOpen}
        onOpenChange={setIsBuyBoostDialogOpen}
        targetColonyForBoost={targetColonyForBoost}
        packs={BOOST_PACKS}
        selectedBoostPack={selectedBoostPack}
        onSelectBoostPack={setSelectedBoostPack}
        isPurchasingBoost={isPurchasingBoost}
        onCheckout={() => handleBuyBoostCheckout(selectedBoostPack, targetColonyForBoost?.id)}
      />
    </div>
  );
}
