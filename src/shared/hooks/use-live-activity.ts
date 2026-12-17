import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  gamesAppsApi,
  type LiveActivityPresence,
} from '@/shared/api/user-settings/games-apps-api';

const DEFAULT_POLL_MS = 10_000;

interface UseLiveActivityParams {
  userId?: string;
  enabled?: boolean;
  pollMs?: number;
}

export function useLiveActivity({
  userId,
  enabled = true,
  pollMs = DEFAULT_POLL_MS,
}: UseLiveActivityParams = {}) {
  const query = useQuery({
    queryKey: ['live-activity', userId ?? 'me'],
    queryFn: () => gamesAppsApi.getActiveActivity(userId),
    enabled,
    refetchInterval: pollMs,
    refetchIntervalInBackground: false,
  });

  const { refetch } = query;

  useEffect(() => {
    if (!enabled) return;

    const handleChanged = () => void refetch();
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') void refetch();
    };

    window.addEventListener('anticeil_activity_changed', handleChanged);
    window.addEventListener('focus', handleChanged);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.removeEventListener('anticeil_activity_changed', handleChanged);
      window.removeEventListener('focus', handleChanged);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [enabled, refetch]);

  const activity: LiveActivityPresence | null = enabled ? query.data ?? null : null;

  return { activity };
}
