import { useState } from 'react';
import {
  RECENT_APPS_STORAGE_KEY,
  MAX_RECENT_APPS,
} from '@/features/ant-apps/presentation/components/antapps-view-data';
import { DEFAULT_RECENT_ANT_APP_IDS } from '@/shared/contracts/ant-apps/ant-apps-registry';

export function useRecentAntApps() {
  const [recentAppIds, setRecentAppIds] = useState<string[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem(RECENT_APPS_STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed) && parsed.length > 0) {
            const sanitized = parsed.map((id) =>
              id === 'anticeil-platform' || id === 'platform' || id === 'flow' ? 'anticeil-flow' : id
            );
            const deduped = Array.from(new Set(sanitized)).slice(0, MAX_RECENT_APPS);
            try {
              localStorage.setItem(RECENT_APPS_STORAGE_KEY, JSON.stringify(deduped));
            } catch {}
            return deduped;
          }
        }
      } catch {}
    }
    return DEFAULT_RECENT_ANT_APP_IDS.slice(0, MAX_RECENT_APPS);
  });

  const trackRecentApp = (rawAppId: string) => {
    const appId =
      rawAppId === 'anticeil-platform' || rawAppId === 'platform' || rawAppId === 'flow'
        ? 'anticeil-flow'
        : rawAppId;
    setRecentAppIds((prev) => {
      const updated = [appId, ...prev.filter((id) => id !== appId && id !== 'anticeil-platform' && id !== 'platform' && id !== 'flow')].slice(0, MAX_RECENT_APPS);
      try {
        localStorage.setItem(RECENT_APPS_STORAGE_KEY, JSON.stringify(updated));
      } catch {}
      return updated;
    });
  };

  const handleRemoveRecentApp = (e: React.MouseEvent, appId: string) => {
    e.stopPropagation();
    setRecentAppIds((prev) => {
      const updated = prev.filter((id) => id !== appId);
      try {
        localStorage.setItem(RECENT_APPS_STORAGE_KEY, JSON.stringify(updated));
      } catch {}
      return updated;
    });
  };

  return { recentAppIds, trackRecentApp, handleRemoveRecentApp };
}
