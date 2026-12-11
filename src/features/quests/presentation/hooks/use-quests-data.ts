import { useState, useEffect } from 'react';
import { toast } from 'sonner';
import { emitBadgesUpdated } from '@/features/badges/index';
import { useTranslation } from '@/core/i18n/index';
import { questsApi, type QuestItem } from '@/features/quests/data/datasources/quests-api';
import { shopApi, type ShopBalance } from '@/features/shop/data/datasources/shop-api';

export interface UseQuestsDataOptions {
  currentUser?: any;
  requireAuth?: (action: () => void, title?: string, desc?: string) => void;
  onLaunchActivity?: (appId: string) => void;
}

export function useQuestsData({ currentUser, requireAuth, onLaunchActivity }: UseQuestsDataOptions) {
  const { t } = useTranslation();
  const [quests, setQuests] = useState<QuestItem[]>([]);
  const [claimedQuests, setClaimedQuests] = useState<QuestItem[]>([]);
  const [balance, setBalance] = useState<ShopBalance>({ dew: 0, currencyCode: 'IDR' });
  const [, setIsLoading] = useState(false);

  const fetchQuestsData = async () => {
    setIsLoading(true);
    try {
      const [questsRes, claimedRes, balRes] = await Promise.all([
        questsApi.getQuests(),
        questsApi.getClaimedQuests(),
        shopApi.getBalance(),
      ]);
      if (Array.isArray(questsRes)) {
        setQuests(questsRes);
      }
      if (Array.isArray(claimedRes)) {
        setClaimedQuests(claimedRes);
      }
      if (balRes) {
        setBalance(balRes);
      }
    } catch (err) {
      console.warn('Failed to fetch quests from API', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchQuestsData();
    const handleBalanceChanged = (e: any) => {
      if (e.detail) {
        setBalance(e.detail);
      } else {
        shopApi.getBalance().then((b) => b && setBalance(b));
      }
    };
    window.addEventListener('anticeil_balance_changed', handleBalanceChanged);
    return () => window.removeEventListener('anticeil_balance_changed', handleBalanceChanged);
  }, []);

  const handleAcceptQuest = async (quest: QuestItem) => {
    if (!currentUser && requireAuth) {
      requireAuth(
        () => handleAcceptQuest(quest),
        t('Ambil Quest'),
        t('Masuk ke Anticeil untuk mengambil misi dan mendapatkan hadiah Dew.'),
      );
      return;
    }
    try {
      const res = await questsApi.acceptQuest(quest.id);
      if (res.success && res.quest) {
        setQuests((prev) => prev.map((q) => (q.id === quest.id ? res.quest! : q)));
        toast.success(res.message);
      } else {
        toast.error(res?.message || t('Gagal menerima quest'));
      }
    } catch (err: any) {
      toast.error(err?.message || t('Gagal menerima quest'));
    }
  };

  const handleProgressQuest = async (quest: QuestItem) => {
    try {
      const res = await questsApi.updateProgress(quest.id, 1);
      if (res.success && res.quest) {
        setQuests((prev) => prev.map((q) => (q.id === quest.id ? res.quest! : q)));
        toast.success(res.message);
      } else {
        toast.error(res?.message || t('Gagal memperbarui progres quest'));
      }

      if (quest.appId && onLaunchActivity) {
        onLaunchActivity(quest.appId);
      }
    } catch (err: any) {
      toast.error(err?.message || t('Gagal memperbarui quest'));
    }
  };

  const handleClaimReward = async (quest: QuestItem) => {
    if (!currentUser && requireAuth) {
      requireAuth(
        () => handleClaimReward(quest),
        t('Klaim Hadiah Quest'),
        t('Masuk ke Anticeil untuk mengklaim hadiah Dew Anda.'),
      );
      return;
    }
    try {
      const res = await questsApi.claimQuest(quest.id);
      if (res.success) {
        emitBadgesUpdated();
        toast.success(res.message || t('Berhasil mengklaim +{{amount}} Dew! 💧🎉', { amount: quest.rewardDew }));
        if (res.newBalance) {
          setBalance(res.newBalance);
          window.dispatchEvent(new CustomEvent('anticeil_balance_changed', { detail: res.newBalance }));
        } else {
          setBalance((prev) => {
            const next = {
              ...prev,
              dew: prev.dew + quest.rewardDew,
              seasonalDew: (prev.seasonalDew ?? 0) + quest.rewardDew,
            };
            window.dispatchEvent(new CustomEvent('anticeil_balance_changed', { detail: next }));
            return next;
          });
        }
        setQuests((prev) =>
          prev.map((q) =>
            q.id === quest.id ? { ...q, status: 'claimed', progress: q.target } : q
          )
        );
        try {
          const freshClaimed = await questsApi.getClaimedQuests();
          if (Array.isArray(freshClaimed) && freshClaimed.length > 0) {
            setClaimedQuests(freshClaimed);
          } else {
            setClaimedQuests((prev) => [
              { ...quest, status: 'claimed', claimedAt: new Date().toISOString() },
              ...prev.filter((c) => c.id !== quest.id),
            ]);
          }
        } catch {
          setClaimedQuests((prev) => [
            { ...quest, status: 'claimed', claimedAt: new Date().toISOString() },
            ...prev.filter((c) => c.id !== quest.id),
          ]);
        }
      } else {
        toast.error(res.message || t('Gagal mengklaim reward'));
      }
    } catch {
      toast.error(t('Terjadi kesalahan saat mengklaim'));
    }
  };

  return {
    quests,
    setQuests,
    claimedQuests,
    balance,
    handleAcceptQuest,
    handleProgressQuest,
    handleClaimReward,
  };
}
