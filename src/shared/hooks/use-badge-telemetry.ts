import { useEffect } from 'react';
import { useMutation } from '@tanstack/react-query';
import { hasSessionHint } from '@/core/network/auth-token';
import { badgesApi } from '@/shared/api/badges/badges-api';
import { userSettingsApi } from '@/shared/api/user-settings/user-settings-api';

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
  const telemetryMutation = useMutation({
    mutationFn: (payload: Parameters<typeof badgesApi.sendTelemetry>[0]) =>
      badgesApi.sendTelemetry(payload),
  });

  const { mutate } = telemetryMutation;

  useEffect(() => {
    if (!active) return;

    if (!hasSessionHint()) return;
    if (!isImprovementTelemetryAllowed()) return;

    let lastFlushedAt = Date.now();

    if (kind === 'game' && (gameName || appId)) {
      mutate({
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
      mutate({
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
  }, [active, kind, gameName, appId, mutate]);
}
