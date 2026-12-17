import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { emitBadgesUpdated } from '@/shared/api/badges/badges-api';
import { useTranslation } from '@/core/i18n/index';
import { questsApi, type QuestItem } from '@/features/quests/data/datasources/quests-api';
import { shopApi, type ShopBalance } from '@/shared/api/shop/shop-api';

export interface UseQuestsDataOptions {
  currentUser?: any;
  requireAuth?: (action: () => void, title?: string, desc?: string) => void;
  onLaunchAntApp?: (appId: string) => void;
}

interface QuestsData {
  quests: QuestItem[];
  claimedQuests: QuestItem[];
  balance: ShopBalance;
}

const EMPTY_BALANCE: ShopBalance = { dew: 0, currencyCode: 'IDR' };

const EMPTY_DATA: QuestsData = {
  quests: [],
  claimedQuests: [],
  balance: EMPTY_BALANCE,
};

function updateQuestsCache<K extends keyof QuestsData>(
  queryClient: QueryClient,
  queryKey: readonly unknown[],
  field: K,
  updater: QuestsData[K] | ((prev: QuestsData[K]) => QuestsData[K]),
): void {
  queryClient.setQueryData<QuestsData>(queryKey, (prev) => {
    const current = prev ?? EMPTY_DATA;
    const value =
      typeof updater === 'function'
        ? (updater as (prev: QuestsData[K]) => QuestsData[K])(current[field])
        : updater;

    return { ...current, [field]: value };
  });
}

export function useQuestsData({ currentUser, requireAuth, onLaunchAntApp }: UseQuestsDataOptions) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const userId = currentUser?.id ?? null;
  const questsKey = ['quests', userId ?? 'anon'] as const;

  const query = useQuery({
    queryKey: questsKey,
    queryFn: async (): Promise<QuestsData> => {
      const [questsRes, claimedRes, balRes] = await Promise.all([
        questsApi.getQuests(),
        questsApi.getClaimedQuests(),
        shopApi.getBalance(),
      ]);

      return {
        quests: Array.isArray(questsRes) ? questsRes : [],
        claimedQuests: Array.isArray(claimedRes) ? claimedRes : [],
        balance: (balRes as ShopBalance) ?? EMPTY_BALANCE,
      };
    },
  });

  useEffect(() => {
    const handleBalanceChanged = (e: any) => {
      if (e.detail) {
        updateQuestsCache(queryClient, ['quests', userId ?? 'anon'], 'balance', e.detail);
      } else {
        shopApi.getBalance().then((b) => {
          if (b) updateQuestsCache(queryClient, ['quests', userId ?? 'anon'], 'balance', b);
        });
      }
    };

    window.addEventListener('anticeil_balance_changed', handleBalanceChanged);
    return () => window.removeEventListener('anticeil_balance_changed', handleBalanceChanged);
  }, [queryClient, userId]);

  const data = query.data ?? EMPTY_DATA;

  const setQuests = (updater: QuestItem[] | ((prev: QuestItem[]) => QuestItem[])) =>
    updateQuestsCache(queryClient, questsKey, 'quests', updater);

  const setBalance = (updater: ShopBalance | ((prev: ShopBalance) => ShopBalance)) =>
    updateQuestsCache(queryClient, questsKey, 'balance', updater);

  const acceptMutation = useMutation({
    mutationFn: (questId: string) => questsApi.acceptQuest(questId),
  });

  const progressMutation = useMutation({
    mutationFn: (questId: string) => questsApi.updateProgress(questId, 1),
  });

  const claimMutation = useMutation({
    mutationFn: (questId: string) => questsApi.claimQuest(questId),
  });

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
      const res = await acceptMutation.mutateAsync(quest.id);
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
      const res = await progressMutation.mutateAsync(quest.id);
      if (res.success && res.quest) {
        setQuests((prev) => prev.map((q) => (q.id === quest.id ? res.quest! : q)));
        toast.success(res.message);
      } else {
        toast.error(res?.message || t('Gagal memperbarui progres quest'));
      }

      if (quest.appId && onLaunchAntApp) {
        onLaunchAntApp(quest.appId);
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
      const res = await claimMutation.mutateAsync(quest.id);
      if (res.success) {
        emitBadgesUpdated();
        toast.success(
          res.message || t('Berhasil mengklaim +{{amount}} Dew!', { amount: quest.rewardDew }),
        );

        if (res.newBalance) {
          setBalance(res.newBalance);
          window.dispatchEvent(
            new CustomEvent('anticeil_balance_changed', { detail: res.newBalance }),
          );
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
            q.id === quest.id ? { ...q, status: 'claimed', progress: q.target } : q,
          ),
        );

        try {
          const freshClaimed = await questsApi.getClaimedQuests();
          if (Array.isArray(freshClaimed) && freshClaimed.length > 0) {
            updateQuestsCache(queryClient, questsKey, 'claimedQuests', freshClaimed);
          } else {
            updateQuestsCache(queryClient, questsKey, 'claimedQuests', (prev) => [
              { ...quest, status: 'claimed', claimedAt: new Date().toISOString() },
              ...prev.filter((c) => c.id !== quest.id),
            ]);
          }
        } catch {
          updateQuestsCache(queryClient, questsKey, 'claimedQuests', (prev) => [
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
    quests: data.quests,
    setQuests,
    claimedQuests: data.claimedQuests,
    balance: data.balance,
    handleAcceptQuest,
    handleProgressQuest,
    handleClaimReward,
  };
}
