import { useEffect } from 'react';
import { badgesApi } from '@/features/badges/data/datasources/badges-api';
import { userSettingsApi } from '@/features/user-settings/data/datasources/user-settings-api';

export interface UseBadgeTelemetryOptions {
  active: boolean;
  kind: 'game' | 'stream';
  gameName?: string | null;
  appId?: string | null;
}

const HEARTBEAT_MS = 60_000;

function isImprovementTelemetryAllowed(): boolean {
  try {
    return userSettingsApi.getCachedSettings()?.privacy?.useDataForImprovement !== false;
  } catch {
    return true;
  }
}

export function useBadgeTelemetryHeartbeat({
  active,
  kind,
  gameName,
  appId,
}: UseBadgeTelemetryOptions): void {
  useEffect(() => {
    if (!active) return;

    const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
    if (!token) return;
    if (!isImprovementTelemetryAllowed()) return;

    let lastFlushedAt = Date.now();

    if (kind === 'game' && (gameName || appId)) {
      void badgesApi.sendTelemetry({
        kind: 'game',
        deltaSeconds: 0,
        gameName: gameName || undefined,
        appId: appId || undefined,
      });
    }

    const flush = (minSeconds: number) => {
      if (!isImprovementTelemetryAllowed()) return;
      const now = Date.now();
      const deltaSeconds = Math.floor((now - lastFlushedAt) / 1000);
      if (deltaSeconds < minSeconds) return;
      lastFlushedAt = now;
      void badgesApi.sendTelemetry({
        kind,
        deltaSeconds: Math.min(300, deltaSeconds),
        gameName: gameName || undefined,
        appId: appId || undefined,
      });
    };

    const timer = window.setInterval(() => flush(15), HEARTBEAT_MS);

    return () => {
      window.clearInterval(timer);
      flush(2);
    };
  }, [active, kind, gameName, appId]);
}
