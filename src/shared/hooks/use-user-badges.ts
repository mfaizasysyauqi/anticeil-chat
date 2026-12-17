import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { eventBus } from '@/core/events/eventBus';
import { hasSessionHint } from '@/core/network/api';
import { badgesApi } from '@/shared/api/badges/badges-api';
import type { UserBadgesSummary } from '@/shared/contracts/badges/index';

export function useUserBadges(userId?: string | null, isSelf = true) {
  const tokenPresent = typeof window !== 'undefined' && hasSessionHint();
  const canLoad = isSelf ? Boolean(userId || tokenPresent) : Boolean(userId);
  const targetKey = isSelf ? userId || 'me' : userId || '';

  const query = useQuery({
    queryKey: ['user-badges', targetKey],
    queryFn: async (): Promise<UserBadgesSummary | null> => {
      const data = isSelf
        ? await badgesApi.getMyBadges()
        : await badgesApi.getUserBadges(userId as string);
      return data ?? null;
    },
    enabled: canLoad,
    initialData: canLoad ? badgesApi.getCached(targetKey) ?? undefined : undefined,
  });

  const { refetch } = query;

  useEffect(() => {
    if (!canLoad) return;

    const handleUpdated = ({ userId: updatedUserId }: { userId?: string }) => {
      if (updatedUserId && userId && updatedUserId !== userId && !isSelf) return;
      void refetch();
    };

    const handleRelatedChange = () => {
      void refetch();
    };

    const unsubscribeBadges = eventBus.on('badges:updated', handleUpdated);
    window.addEventListener('anticeil_subscription_changed', handleRelatedChange);
    window.addEventListener('anticeil_balance_changed', handleRelatedChange);
    window.addEventListener('anticeil_profile_updated', handleRelatedChange);

    return () => {
      unsubscribeBadges();
      window.removeEventListener('anticeil_subscription_changed', handleRelatedChange);
      window.removeEventListener('anticeil_balance_changed', handleRelatedChange);
      window.removeEventListener('anticeil_profile_updated', handleRelatedChange);
    };
  }, [canLoad, userId, isSelf, refetch]);

  const refresh = async () => {
    if (!canLoad) return null;
    const result = await refetch();
    return result.data ?? null;
  };

  return {
    summary: canLoad ? query.data ?? null : null,
    isLoading: query.isLoading,
    refresh,
  };
}
