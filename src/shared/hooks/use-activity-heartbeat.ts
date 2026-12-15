import { useEffect } from 'react';
import { gamesAppsApi } from '@/shared/api/user-settings/games-apps-api';

const HEARTBEAT_MS = 60_000;

export function useActivityHeartbeat(active: boolean): void {
  useEffect(() => {
    if (!active) return;
    const timer = window.setInterval(() => {
      gamesAppsApi.touchActiveActivity();
    }, HEARTBEAT_MS);
    return () => window.clearInterval(timer);
  }, [active]);
}
