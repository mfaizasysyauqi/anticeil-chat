import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSplitPercent } from '@/shared/hooks/use-split-resize';
import { gamesAppsApi } from '@/shared/api/user-settings/games-apps-api';
import { useFloatingAntAppStore } from '@/features/ant-apps/presentation/stores/floating-antapp-store';
import {
  ANT_APPS,
  resolveInterviewCopilotAlias,
  type AntAppDefinition,
} from '@/shared/contracts/voice/voice-ant-apps';

const EMPTY_PANES: StandalonePanesState = {
  primaryAppId: null,
  secondaryAppId: null,
  focusedPane: 'primary',
  isSplit: false,
};

export function useStandaloneAntApp({
  appList,
  selectedAntAppId,
  isAntAppOpen,
  activeCallChannelId,
  onRequestLaunch,
  activitySubtitle,
}: UseStandaloneAppParams): UseStandaloneAppResult {
  const [panes, setPanes] = useState<StandalonePanesState>(readInitialPanes);
  const { percent: splitPercent, setPercent: setSplitPercent } = useSplitPercent({
    storageKey: 'anticeil_ant_apps_split_percent',
  });

  useEffect(() => {
    const tryRestore = () => {
      const pending = useFloatingAntAppStore.getState().consumeRestore();
      if (!pending) return;
      setPanes((prev) => openIntoPanes(prev, pending.id));
    };
    tryRestore();
    return useFloatingAntAppStore.subscribe(tryRestore);
  }, []);

  const onRequestLaunchRef = useRef(onRequestLaunch);
  useEffect(() => {
    onRequestLaunchRef.current = onRequestLaunch;
  });

  const primaryApp = useMemo(
    () => resolveApp(appList, panes.primaryAppId),
    [appList, panes.primaryAppId],
  );
  const secondaryApp = useMemo(
    () => resolveApp(appList, panes.secondaryAppId),
    [appList, panes.secondaryAppId],
  );

  const openApp = useCallback((app: AntAppDefinition) => {
    setPanes((prev) => openIntoPanes(prev, app.id));
  }, []);

  const setStandaloneApp = useCallback(
    (app: AntAppDefinition | null) => {
      if (!app) {
        setPanes(EMPTY_PANES);
        return;
      }
      openApp(app);
    },
    [openApp],
  );

  const closePane = useCallback((pane: AppPaneId) => {
    setPanes((prev) => closePaneInState(prev, pane));
  }, []);

  const focusPane = useCallback((pane: AppPaneId) => {
    setPanes((prev) => {
      if (pane === 'secondary' && !prev.secondaryAppId) return prev;
      if (prev.focusedPane === pane) return prev;
      return { ...prev, focusedPane: pane };
    });
  }, []);

  const enableSplit = useCallback(() => {
    setPanes((prev) => (prev.isSplit || !prev.primaryAppId ? prev : { ...prev, isSplit: true }));
  }, []);

  const swapPanes = useCallback(() => {
    setPanes((prev) => {
      if (!prev.secondaryAppId) return prev;
      return {
        ...prev,
        primaryAppId: prev.secondaryAppId,
        secondaryAppId: prev.primaryAppId,
        focusedPane: prev.focusedPane === 'primary' ? 'secondary' : 'primary',
      };
    });
  }, []);

  useEffect(() => {
    if (isAntAppOpen === false) {
      setPanes(EMPTY_PANES);
      return;
    }
    if (!selectedAntAppId || activeCallChannelId) return;
    const app = resolveApp(appList, selectedAntAppId);
    if (!app) return;
    setPanes((prev) => openIntoPanes(prev, app.id));
  }, [selectedAntAppId, isAntAppOpen, activeCallChannelId, appList]);

  useEffect(() => {
    const handleClose = () => {
      setPanes(EMPTY_PANES);
    };
    const handleLaunch = (event: Event) => {
      const targetId = (event as CustomEvent<{ appId?: string }>).detail?.appId;
      if (!targetId) return;
      const app = resolveApp(appList, targetId);
      if (!app) return;
      if (app.voiceOnly && !app.supportsStandalone) {
        onRequestLaunchRef.current(app);
        return;
      }
      setPanes((prev) => openIntoPanes(prev, app.id));
    };
    window.addEventListener('anticeil_antapp_close', handleClose);
    window.addEventListener('anticeil_launch_standalone', handleLaunch);
    return () => {
      window.removeEventListener('anticeil_antapp_close', handleClose);
      window.removeEventListener('anticeil_launch_standalone', handleLaunch);
    };
  }, [appList]);

  const focusedApp = panes.focusedPane === 'secondary' ? secondaryApp : primaryApp;
  const hasSharedActivityRef = useRef(false);

  useEffect(() => {
    if (!focusedApp) {
      if (hasSharedActivityRef.current) {
        hasSharedActivityRef.current = false;
        void gamesAppsApi.clearActiveActivity();
      }
      return;
    }

    hasSharedActivityRef.current = true;
    void gamesAppsApi.setActiveActivity({
      appId: focusedApp.id,
      title: focusedApp.title,
      subtitle: activitySubtitle || '',
      icon: focusedApp.id,
      type: 'app',
    });

    const timer = window.setInterval(() => {
      gamesAppsApi.touchActiveActivity();
    }, 60_000);

    return () => window.clearInterval(timer);
  }, [focusedApp, activitySubtitle]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    const pairedAppId =
      selectedAntAppId === panes.secondaryAppId ? panes.primaryAppId : panes.secondaryAppId;
    if (pairedAppId) {
      url.searchParams.set('antapp2', pairedAppId);
    } else {
      url.searchParams.delete('antapp2');
    }
    window.history.replaceState(null, '', url.toString());
  }, [panes.primaryAppId, panes.secondaryAppId, selectedAntAppId]);

  return {
    primaryApp,
    secondaryApp,
    focusedPane: panes.focusedPane,
    isSplit: panes.isSplit,
    splitPercent,
    hasOpenApp: Boolean(primaryApp || secondaryApp),
    setStandaloneApp,
    openApp,
    closePane,
    focusPane,
    enableSplit,
    swapPanes,
    setSplitPercent,
  };
}

function resolveApp(appList: AntAppDefinition[], appId: string | null): AntAppDefinition | null {
  if (!appId) return null;
  const canonicalId = resolveInterviewCopilotAlias(appId).canonicalId || appId;
  return (
    appList.find((app) => app.id === appId) ??
    appList.find((app) => app.id === canonicalId) ??
    ANT_APPS.find((app) => app.id === appId) ??
    ANT_APPS.find((app) => app.id === canonicalId) ??
    null
  );
}

function readAntAppParam(param: string): string | null {
  if (typeof window === 'undefined') return null;
  const value = new URLSearchParams(window.location.search).get(param);
  if (!value) return null;
  return resolveInterviewCopilotAlias(value).canonicalId || value;
}

function readInitialPanes(): StandalonePanesState {
  const primaryAppId = readAntAppParam('antapp');
  const secondaryAppId = readAntAppParam('antapp2');
  if (!primaryAppId && secondaryAppId) {
    return {
      primaryAppId: secondaryAppId,
      secondaryAppId: null,
      focusedPane: 'primary',
      isSplit: false,
    };
  }
  const canSplit = Boolean(primaryAppId && secondaryAppId && primaryAppId !== secondaryAppId);
  return {
    primaryAppId,
    secondaryAppId: canSplit ? secondaryAppId : null,
    focusedPane: 'primary',
    isSplit: canSplit,
  };
}

function openIntoPanes(prev: StandalonePanesState, appId: string): StandalonePanesState {
  if (prev.primaryAppId === appId) {
    return prev.focusedPane === 'primary' ? prev : { ...prev, focusedPane: 'primary' };
  }
  if (prev.secondaryAppId === appId) {
    return { ...prev, focusedPane: 'secondary', isSplit: true };
  }
  if (!prev.primaryAppId) {
    return { ...prev, primaryAppId: appId, focusedPane: 'primary' };
  }
  if (!prev.secondaryAppId) {
    return { ...prev, secondaryAppId: appId, focusedPane: 'secondary', isSplit: true };
  }
  return prev.focusedPane === 'secondary'
    ? { ...prev, secondaryAppId: appId }
    : { ...prev, primaryAppId: appId };
}

function closePaneInState(prev: StandalonePanesState, pane: AppPaneId): StandalonePanesState {
  if (pane === 'secondary') {
    return { ...prev, secondaryAppId: null, focusedPane: 'primary', isSplit: false };
  }
  if (prev.secondaryAppId) {
    return {
      primaryAppId: prev.secondaryAppId,
      secondaryAppId: null,
      focusedPane: 'primary',
      isSplit: false,
    };
  }
  return EMPTY_PANES;
}

export type AppPaneId = 'primary' | 'secondary';

export interface UseStandaloneAppParams {
  appList: AntAppDefinition[];
  selectedAntAppId?: string | null;
  isAntAppOpen?: boolean;
  activeCallChannelId?: string | null;
  onRequestLaunch: (app: AntAppDefinition) => void;
  activitySubtitle?: string;
}

export interface UseStandaloneAppResult {
  primaryApp: AntAppDefinition | null;
  secondaryApp: AntAppDefinition | null;
  focusedPane: AppPaneId;
  isSplit: boolean;
  splitPercent: number;
  hasOpenApp: boolean;
  setStandaloneApp: (app: AntAppDefinition | null) => void;
  openApp: (app: AntAppDefinition) => void;
  closePane: (pane: AppPaneId) => void;
  focusPane: (pane: AppPaneId) => void;
  enableSplit: () => void;
  swapPanes: () => void;
  setSplitPercent: (percent: number) => void;
}

interface StandalonePanesState {
  primaryAppId: string | null;
  secondaryAppId: string | null;
  focusedPane: AppPaneId;
  isSplit: boolean;
}
