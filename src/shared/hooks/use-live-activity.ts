import { useEffect, useState } from 'react';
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
  const [activity, setActivity] = useState<LiveActivityPresence | null>(null);

  useEffect(() => {
    if (!enabled) {
      setActivity(null);
      return;
    }

    let mounted = true;
    const load = () => {
      gamesAppsApi.getActiveActivity(userId).then((next) => {
        if (mounted) setActivity(next);
      });
    };
    const handleChanged = () => load();
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') load();
    };

    load();
    const interval = window.setInterval(load, pollMs);
    window.addEventListener('anticeil_activity_changed', handleChanged);
    window.addEventListener('focus', handleChanged);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      mounted = false;
      window.clearInterval(interval);
      window.removeEventListener('anticeil_activity_changed', handleChanged);
      window.removeEventListener('focus', handleChanged);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [userId, enabled, pollMs]);

  return { activity };
}
