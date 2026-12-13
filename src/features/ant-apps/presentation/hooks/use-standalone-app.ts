import { useState, useEffect, type Dispatch, type SetStateAction } from 'react';
import {
  ANTICEIL_APPS,
  resolveAtlasCopilotAlias,
  type VoiceAppDefinition,
} from '@/shared/contracts/voice/voice-activities';

export interface UseStandaloneAppParams {
  appList: VoiceAppDefinition[];
  selectedActivityAppId?: string | null;
  isActivityOpen?: boolean;
  activeCallChannelId?: string | null;
  onRequestLaunch: (app: VoiceAppDefinition) => void;
}

export interface UseStandaloneAppResult {
  standaloneApp: VoiceAppDefinition | null;
  setStandaloneApp: Dispatch<SetStateAction<VoiceAppDefinition | null>>;
}

export function useStandaloneApp({
  appList,
  selectedActivityAppId,
  isActivityOpen,
  activeCallChannelId,
  onRequestLaunch,
}: UseStandaloneAppParams): UseStandaloneAppResult {
  const [standaloneApp, setStandaloneApp] = useState<VoiceAppDefinition | null>(() => {
    if (typeof window !== 'undefined') {
      const param = new URLSearchParams(window.location.search).get('activity');
      if (param) {
        const canonical = resolveAtlasCopilotAlias(param).canonicalId || param;
        return (
          ANTICEIL_APPS.find((a) => a.id === param) ||
          ANTICEIL_APPS.find((a) => a.id === canonical) ||
          null
        );
      }
    }
    return null;
  });

  useEffect(() => {
    if (!selectedActivityAppId || isActivityOpen === false) {
      setStandaloneApp(null);
    } else if (selectedActivityAppId && isActivityOpen && !activeCallChannelId) {
      const app =
        appList.find((a) => a.id === selectedActivityAppId) ||
        ANTICEIL_APPS.find((a) => a.id === selectedActivityAppId) ||
        null;
      if (app) {
        setStandaloneApp(app);
      }
    }
  }, [selectedActivityAppId, isActivityOpen, activeCallChannelId, appList]);

  useEffect(() => {
    const handleClose = () => {
      setStandaloneApp(null);
    };
    const handleLaunch = (e: any) => {
      const targetId = e?.detail?.appId;
      if (targetId) {
        const app =
          appList.find((a) => a.id === targetId) ||
          ANTICEIL_APPS.find((a) => a.id === targetId) ||
          null;
        if (app) {
          if (app.voiceOnly && !app.supportsStandalone) {
            onRequestLaunch(app);
            return;
          }
          setStandaloneApp(app);
        }
      }
    };
    window.addEventListener('anticeil_activity_close', handleClose);
    window.addEventListener('anticeil_launch_standalone', handleLaunch);
    return () => {
      window.removeEventListener('anticeil_activity_close', handleClose);
      window.removeEventListener('anticeil_launch_standalone', handleLaunch);
    };
  }, [appList]);

  return { standaloneApp, setStandaloneApp };
}
