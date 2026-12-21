import { useState, useEffect, useMemo, type Dispatch, type SetStateAction } from 'react';
import type { AntAppDefinition } from '@/shared/contracts/voice/voice-ant-apps';
import { ANT_APPS } from '@/shared/contracts/voice/voice-ant-apps';
import { webhooksApi, type ColonyWebhook } from '@/shared/webhooks';
import { antAppsApi } from '@/shared/api/ant-apps/ant-apps-api';
import { resolveRecentAntApps } from '@/features/ant-apps/domain/usecases/resolve-recent-antapps';
import { rankAntApps } from '@/features/ant-apps/domain/usecases/rank-antapps';
import { MAX_RECENT_APPS } from '@/features/ant-apps/presentation/components/antapps-view-data';

export interface UseAppsCatalogParams {
  currentUser?: any;
  myApps: AntAppDefinition[];
  setMyApps: Dispatch<SetStateAction<AntAppDefinition[]>>;
  isDeveloperMode: boolean;
  activeCategory: 'all' | 'entertainment' | 'game' | 'productivity' | 'my-apps';
  searchQuery: string;
  trackRecentApp: (appId: string) => void;
  recentAppIds: string[];
}

export function useAntAppsCatalog({
  currentUser,
  myApps,
  setMyApps,
  isDeveloperMode,
  activeCategory,
  searchQuery,
  trackRecentApp,
  recentAppIds,
}: UseAppsCatalogParams) {
  const [appList, setAppList] = useState<AntAppDefinition[]>(ANT_APPS);
  const [myColonyWebhooks, setMyColonyWebhooks] = useState<ColonyWebhook[]>([]);
  const [isLoadingMyWebhooks, setIsLoadingMyWebhooks] = useState(false);
  const [selectedDetailAppId, setSelectedDetailAppId] = useState<string | null>(readAppIdFromUrl);

  useEffect(() => {
    const handlePopState = () => setSelectedDetailAppId(readAppIdFromUrl());
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    let isMounted = true;
    antAppsApi.getApps().then((apps) => {
      if (isMounted && Array.isArray(apps) && apps.length > 0) {
        setAppList((previous) => {
          const merged = new Map(previous.map((app) => [app.id, app]));
          for (const app of apps) {
            const existing = merged.get(app.id);
            merged.set(app.id, existing ? { ...existing, ...app } : app);
          }
          return Array.from(merged.values());
        });
        const uid = currentUser?.id;
        const uemail = String(currentUser?.email || '').toLowerCase().trim();
        if (uid || uemail) {
          const ownedDbApps = apps.filter(
            (a: any) =>
              (uid && a.creatorId === uid) ||
              (uemail && String(a.creatorEmail || '').toLowerCase().trim() === uemail),
          );
          if (ownedDbApps.length > 0) {
            setMyApps((prev) => {
              const existingIds = new Set(prev.map((p) => p.id));
              const missing = ownedDbApps.filter((a) => !existingIds.has(a.id));
              if (missing.length === 0) return prev;
              return [...missing, ...prev];
            });
          }
        }
      }
    });
    return () => {
      isMounted = false;
    };
  }, [currentUser?.id, currentUser?.email]);

  useEffect(() => {
    let isMounted = true;
    if (!isDeveloperMode && activeCategory !== 'my-apps') return;
    setIsLoadingMyWebhooks(true);
    webhooksApi
      .getMyWebhooks()
      .then((list) => {
        if (isMounted) setMyColonyWebhooks(list);
      })
      .finally(() => {
        if (isMounted) setIsLoadingMyWebhooks(false);
      });
    return () => {
      isMounted = false;
    };
  }, [isDeveloperMode, activeCategory, currentUser?.id]);

  const featuredApp = useMemo(() => {
    return appList.find((a) => a.id === 'interview-copilot') || appList[0] || ANT_APPS[0];
  }, [appList]);

  const allCombinedApps = useMemo(() => {
    const customPublicOrOwned = myApps.map((a: any) => ({
      ...a,
      isCustom: true,
    }));
    const existingIds = new Set(appList.map((a) => a.id));
    const newCustom = customPublicOrOwned.filter((a) => !existingIds.has(a.id));
    return [...appList, ...newCustom];
  }, [appList, myApps]);

  const selectedDetailApp = useMemo(() => {
    if (!selectedDetailAppId) return null;
    return (
      allCombinedApps.find((app) => app.id === selectedDetailAppId) ||
      ANT_APPS.find((app) => app.id === selectedDetailAppId) ||
      null
    );
  }, [selectedDetailAppId, allCombinedApps]);

  const recentApps = useMemo(
    () => resolveRecentAntApps({ recentAppIds, apps: appList, limit: MAX_RECENT_APPS }),
    [recentAppIds, appList],
  );

  const filteredMyWebhooks = useMemo(() => {
    if (!searchQuery.trim()) return myColonyWebhooks;
    const q = searchQuery.toLowerCase();
    return myColonyWebhooks.filter(
      (wh) =>
        wh.name.toLowerCase().includes(q) ||
        (wh.colonyName || '').toLowerCase().includes(q) ||
        (wh.channelName || '').toLowerCase().includes(q),
    );
  }, [myColonyWebhooks, searchQuery]);

  const filteredApps = useMemo(() => {
    if (activeCategory === 'my-apps') {
      return myApps.filter((app) => {
        if (!searchQuery.trim()) return true;
        return (
          app.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
          app.description.toLowerCase().includes(searchQuery.toLowerCase())
        );
      });
    }

    return rankAntApps(allCombinedApps.filter((app: any) => {
      const isMyCustom = myApps.some((m) => m.id === app.id);
      const isPublic = app.visibility === 'public' || (!app.visibility && !isMyCustom);

      if (searchQuery.trim()) {
        const matchesSearch =
          app.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
          app.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
          app.developer?.toLowerCase().includes(searchQuery.toLowerCase());
        const matchesCat = activeCategory === 'all' || app.category === activeCategory;
        return matchesSearch && matchesCat && (isPublic || isMyCustom);
      }

      const isOfficial = !app.isCustom || app.developer?.toLowerCase().includes('anticeil');
      const isVerified = Boolean(app.isVerified || app.isPromoted);

      if (!isOfficial && !isVerified) {
        return false;
      }

      const matchesCat = activeCategory === 'all' || app.category === activeCategory;
      return matchesCat;
    }));
  }, [allCombinedApps, myApps, searchQuery, activeCategory]);

  const setSelectedDetailApp = (app: AntAppDefinition | null) => {
    setSelectedDetailAppId(app?.id ?? null);
    writeAppDetailUrl({ appId: app?.id ?? null });
  };

  const handleOpenDetail = (app: AntAppDefinition) => {
    trackRecentApp(app.id);
    setSelectedDetailAppId(app.id);
    writeAppDetailUrl({ appId: app.id });
  };

  const handleBackFromDetail = () => {
    setSelectedDetailAppId(null);
    writeAppDetailUrl({ appId: null });
  };

  return {
    appList,
    setAppList,
    myColonyWebhooks,
    setMyColonyWebhooks,
    isLoadingMyWebhooks,
    selectedDetailApp,
    setSelectedDetailApp,
    handleOpenDetail,
    handleBackFromDetail,
    featuredApp,
    allCombinedApps,
    recentApps,
    filteredMyWebhooks,
    filteredApps,
  };
}

function readAppIdFromUrl(): string | null {
  if (typeof window === 'undefined') return null;
  return new URLSearchParams(window.location.search).get('app');
}

function writeAppDetailUrl({ appId }: { appId: string | null }): void {
  if (typeof window === 'undefined') return;

  const url = new URL(window.location.href);
  if (appId) {
    url.searchParams.set('app', appId);
  } else {
    url.searchParams.delete('app');
  }
  if (url.toString() === window.location.href) return;

  window.history.replaceState(window.history.state, '', url.toString());
}
