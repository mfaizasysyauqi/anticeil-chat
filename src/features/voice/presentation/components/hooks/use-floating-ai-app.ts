import { useEffect, useRef, useState } from 'react';
import { gamesAppsApi } from '@/features/user-settings/data/datasources/games-apps-api';
import { useTranslation } from '@/core/i18n/i18n-context';
import type { ColonyChannel } from '@/features/chat/domain/entities/chat-types';

export type FloatingAiPreset = 'warm_up' | 'interview' | 'live_dub' | 'full_assist';

export interface UseFloatingAiAppOptions {
  channel: ColonyChannel;
  initialAppId?: string | null;
  activeAppId: string | null;
  isStandaloneChannel: boolean;
}

export function isFloatingAiAppId(id: string | null | undefined): boolean {
  return id === 'atlas-copilot' || id === 'atlas-interview' || id === 'atlas-live-dub';
}

export function resolveFloatingPreset(id: string | null | undefined): FloatingAiPreset {
  return id === 'atlas-live-dub' ? 'live_dub' : 'interview';
}

export function useFloatingAiApp({
  channel,
  initialAppId,
  activeAppId,
  isStandaloneChannel,
}: UseFloatingAiAppOptions) {
  const { t } = useTranslation();
  const [floatingAiApp, setFloatingAiApp] = useState<'atlas-copilot' | null>(() =>
    isFloatingAiAppId(initialAppId) ? 'atlas-copilot' : null,
  );
  const [floatingPreset, setFloatingPreset] = useState<FloatingAiPreset>(() =>
    resolveFloatingPreset(initialAppId),
  );
  const [isFloatingPopupOpen, setIsFloatingPopupOpen] = useState(() => isFloatingAiAppId(initialAppId));
  const prevVoiceChannelIdRef = useRef<string>(channel.id);
  const prevInitialAppIdRef = useRef<string | null | undefined>(initialAppId);

  useEffect(() => {
    const initialChanged = prevInitialAppIdRef.current !== initialAppId;
    prevInitialAppIdRef.current = initialAppId;
    const incoming = isFloatingAiAppId(activeAppId)
      ? activeAppId
      : initialChanged && isFloatingAiAppId(initialAppId)
        ? initialAppId
        : null;
    if (incoming) {
      setFloatingAiApp('atlas-copilot');
      setFloatingPreset(resolveFloatingPreset(incoming));
      setIsFloatingPopupOpen(true);
    }
  }, [activeAppId, initialAppId]);

  useEffect(() => {
    const switchedChannel = channel.id !== prevVoiceChannelIdRef.current;
    if (channel.type !== 'voice' || switchedChannel) {
      prevVoiceChannelIdRef.current = channel.id;
      if (channel.type === 'voice' && (isFloatingAiAppId(initialAppId) || isFloatingAiAppId(activeAppId))) {
        return;
      }
      setFloatingAiApp(null);
      setIsFloatingPopupOpen(false);
      void gamesAppsApi.setActiveActivity(null);
    }
  }, [channel.id, channel.type, initialAppId, activeAppId]);

  useEffect(() => {
    if (channel.type !== 'voice') return;
    if (floatingAiApp === 'atlas-copilot') {
      void gamesAppsApi.setActiveActivity({
        appId: 'atlas-copilot',
        title: t('Atlas Copilot'),
        subtitle: isStandaloneChannel ? t('Mode Standalone') : t('Di {{channel}}', { channel: channel.name }),
        icon: '✨',
        type: 'app',
      });
    }
  }, [floatingAiApp, channel.type, channel.name, isStandaloneChannel, t]);

  const openFloatingApp = (appId: string) => {
    setFloatingAiApp('atlas-copilot');
    setFloatingPreset(resolveFloatingPreset(appId));
    setIsFloatingPopupOpen(true);
  };

  return {
    floatingAiApp,
    setFloatingAiApp,
    floatingPreset,
    isFloatingPopupOpen,
    setIsFloatingPopupOpen,
    openFloatingApp,
  };
}
