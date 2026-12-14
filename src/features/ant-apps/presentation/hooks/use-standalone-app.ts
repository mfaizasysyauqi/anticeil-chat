import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSplitPercent } from '@/shared/hooks/use-split-resize';
import {
  ANTICEIL_APPS,
  resolveAtlasCopilotAlias,
  type VoiceAppDefinition,
} from '@/shared/contracts/voice/voice-activities';

const EMPTY_PANES: StandalonePanesState = {
  primaryAppId: null,
  secondaryAppId: null,
  focusedPane: 'primary',
  isSplit: false,
};

export function useStandaloneApp({
  appList,
  selectedActivityAppId,
  isActivityOpen,
  activeCallChannelId,
  onRequestLaunch,
}: UseStandaloneAppParams): UseStandaloneAppResult {
  const [panes, setPanes] = useState<StandalonePanesState>(readInitialPanes);
  const [copilotSplitSuggestionAppId, setCopilotSplitSuggestionAppId] = useState<string | null>(null);
  const { percent: splitPercent, setPercent: setSplitPercent } = useSplitPercent({
    storageKey: 'anticeil_ant_apps_split_percent',
  });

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

  const openApp = useCallback((app: VoiceAppDefinition) => {
    setPanes((prev) => openIntoPanes(prev, app.id));
    if (isCopilotAppId(app.id)) setCopilotSplitSuggestionAppId(app.id);
  }, []);

  const setStandaloneApp = useCallback(
    (app: VoiceAppDefinition | null) => {
      if (!app) {
        setPanes(EMPTY_PANES);
        setCopilotSplitSuggestionAppId(null);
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

  const isScreenshareOpen = primaryApp?.id === 'screenshare' || secondaryApp?.id === 'screenshare';

  const copilotSplitSuggestion = useMemo<CopilotSplitSuggestion | null>(() => {
    if (!copilotSplitSuggestionAppId || isScreenshareOpen) return null;
    const copilotApp = resolveApp(appList, copilotSplitSuggestionAppId);
    if (!copilotApp) return null;
    const appsToReplace = [primaryApp, secondaryApp].filter(
      (app): app is VoiceAppDefinition => Boolean(app && !isCopilotAppId(app.id)),
    );
    return { copilotApp, appsToReplace };
  }, [copilotSplitSuggestionAppId, isScreenshareOpen, appList, primaryApp, secondaryApp]);

  const acceptCopilotSplit = useCallback(() => {
    if (!copilotSplitSuggestionAppId) return;
    setPanes({
      primaryAppId: copilotSplitSuggestionAppId,
      secondaryAppId: 'screenshare',
      focusedPane: 'primary',
      isSplit: true,
    });
    setCopilotSplitSuggestionAppId(null);
  }, [copilotSplitSuggestionAppId]);

  const declineCopilotSplit = useCallback(() => {
    setCopilotSplitSuggestionAppId(null);
  }, []);

  useEffect(() => {
    if (isActivityOpen === false) {
      setPanes(EMPTY_PANES);
      setCopilotSplitSuggestionAppId(null);
      return;
    }
    if (!selectedActivityAppId || activeCallChannelId) return;
    const app = resolveApp(appList, selectedActivityAppId);
    if (!app) return;
    setPanes((prev) => openIntoPanes(prev, app.id));
  }, [selectedActivityAppId, isActivityOpen, activeCallChannelId, appList]);

  useEffect(() => {
    const handleClose = () => {
      setPanes(EMPTY_PANES);
      setCopilotSplitSuggestionAppId(null);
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
      if (isCopilotAppId(app.id)) setCopilotSplitSuggestionAppId(app.id);
    };
    window.addEventListener('anticeil_activity_close', handleClose);
    window.addEventListener('anticeil_launch_standalone', handleLaunch);
    return () => {
      window.removeEventListener('anticeil_activity_close', handleClose);
      window.removeEventListener('anticeil_launch_standalone', handleLaunch);
    };
  }, [appList]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    const pairedAppId =
      selectedActivityAppId === panes.secondaryAppId ? panes.primaryAppId : panes.secondaryAppId;
    if (pairedAppId) {
      url.searchParams.set('activity2', pairedAppId);
    } else {
      url.searchParams.delete('activity2');
    }
    window.history.replaceState(null, '', url.toString());
  }, [panes.primaryAppId, panes.secondaryAppId, selectedActivityAppId]);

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
    copilotSplitSuggestion,
    acceptCopilotSplit,
    declineCopilotSplit,
    setSplitPercent,
  };
}

function isCopilotAppId(appId: string): boolean {
  return resolveAtlasCopilotAlias(appId).canonicalId === 'atlas-copilot';
}

function resolveApp(appList: VoiceAppDefinition[], appId: string | null): VoiceAppDefinition | null {
  if (!appId) return null;
  const canonicalId = resolveAtlasCopilotAlias(appId).canonicalId || appId;
  return (
    appList.find((app) => app.id === appId) ??
    appList.find((app) => app.id === canonicalId) ??
    ANTICEIL_APPS.find((app) => app.id === appId) ??
    ANTICEIL_APPS.find((app) => app.id === canonicalId) ??
    null
  );
}

function readActivityParam(param: string): string | null {
  if (typeof window === 'undefined') return null;
  const value = new URLSearchParams(window.location.search).get(param);
  if (!value) return null;
  return resolveAtlasCopilotAlias(value).canonicalId || value;
}

function readInitialPanes(): StandalonePanesState {
  const primaryAppId = readActivityParam('activity');
  const secondaryAppId = readActivityParam('activity2');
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
  appList: VoiceAppDefinition[];
  selectedActivityAppId?: string | null;
  isActivityOpen?: boolean;
  activeCallChannelId?: string | null;
  onRequestLaunch: (app: VoiceAppDefinition) => void;
}

export interface UseStandaloneAppResult {
  primaryApp: VoiceAppDefinition | null;
  secondaryApp: VoiceAppDefinition | null;
  focusedPane: AppPaneId;
  isSplit: boolean;
  splitPercent: number;
  hasOpenApp: boolean;
  setStandaloneApp: (app: VoiceAppDefinition | null) => void;
  openApp: (app: VoiceAppDefinition) => void;
  closePane: (pane: AppPaneId) => void;
  focusPane: (pane: AppPaneId) => void;
  enableSplit: () => void;
  swapPanes: () => void;
  copilotSplitSuggestion: CopilotSplitSuggestion | null;
  acceptCopilotSplit: () => void;
  declineCopilotSplit: () => void;
  setSplitPercent: (percent: number) => void;
}

interface StandalonePanesState {
  primaryAppId: string | null;
  secondaryAppId: string | null;
  focusedPane: AppPaneId;
  isSplit: boolean;
}

export interface CopilotSplitSuggestion {
  copilotApp: VoiceAppDefinition;
  appsToReplace: VoiceAppDefinition[];
}
