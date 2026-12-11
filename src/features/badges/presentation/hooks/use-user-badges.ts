import { useState, useEffect, useCallback } from 'react';
import { badgesApi, BADGES_UPDATED_EVENT } from '@/features/badges/data/datasources/badges-api';
import type { UserBadgesSummary } from '@/features/badges/domain/entities/index';

export function useUserBadges(userId?: string | null, isSelf = true) {
  const tokenPresent = typeof window !== 'undefined' && Boolean(localStorage.getItem('token'));
  const canLoad = isSelf ? Boolean(userId || tokenPresent) : Boolean(userId);
  const targetKey = isSelf ? userId || 'me' : userId || '';

  const [summary, setSummary] = useState<UserBadgesSummary | null>(() =>
    canLoad ? badgesApi.getCached(targetKey) : null,
  );
  const [isLoading, setIsLoading] = useState(false);

  const refresh = useCallback(async () => {
    if (!canLoad) return null;
    setIsLoading(true);
    try {
      const data = isSelf
        ? await badgesApi.getMyBadges()
        : await badgesApi.getUserBadges(userId!);
      if (data) setSummary(data);
      return data;
    } finally {
      setIsLoading(false);
    }
  }, [canLoad, userId, isSelf]);

  useEffect(() => {
    if (!canLoad) return;

    let active = true;
    const loader = isSelf ? badgesApi.getMyBadges() : badgesApi.getUserBadges(userId!);
    void loader
      .then((data) => {
        if (active && data) setSummary(data);
      })
      .catch(() => {});

    const handleUpdated = (e: Event) => {
      if (!active) return;
      const detail = (e as CustomEvent<UserBadgesSummary | null>).detail;
      if (detail && detail.userId && (!userId || detail.userId === userId || isSelf)) {
        setSummary(detail);
      } else {
        void (isSelf ? badgesApi.getMyBadges() : badgesApi.getUserBadges(userId!)).then((data) => {
          if (active && data) setSummary(data);
        });
      }
    };

    const handleRelatedChange = () => {
      if (!active) return;
      void (isSelf ? badgesApi.getMyBadges() : badgesApi.getUserBadges(userId!)).then((data) => {
        if (active && data) setSummary(data);
      });
    };

    window.addEventListener(BADGES_UPDATED_EVENT, handleUpdated);
    window.addEventListener('anticeil_subscription_changed', handleRelatedChange);
    window.addEventListener('anticeil_balance_changed', handleRelatedChange);
    window.addEventListener('anticeil_profile_updated', handleRelatedChange);

    return () => {
      active = false;
      window.removeEventListener(BADGES_UPDATED_EVENT, handleUpdated);
      window.removeEventListener('anticeil_subscription_changed', handleRelatedChange);
      window.removeEventListener('anticeil_balance_changed', handleRelatedChange);
      window.removeEventListener('anticeil_profile_updated', handleRelatedChange);
    };
  }, [canLoad, userId, isSelf]);

  return {
    summary: canLoad ? summary : null,
    isLoading,
    refresh,
  };
}
