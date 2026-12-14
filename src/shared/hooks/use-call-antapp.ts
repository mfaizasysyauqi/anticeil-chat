import { useEffect, useMemo, useRef, useState } from 'react';
import { Bot } from 'lucide-react';
import { toast } from 'sonner';
import type { Socket } from 'socket.io-client';
import type { Colony, ColonyChannel } from '@/core/types';
import { useTranslation } from '@/core/i18n/index';
import { DISCORD_APPS } from '@/shared/contracts/voice/voice-antapps';
import { resolveCssVarHex } from '@/shared/utils/color';
import { clearChannelWatchCache } from '@/shared/ui/voice-antapps/hooks/use-youtube-player';

export interface UseCallAntAppOptions {
  channel: ColonyChannel;
  activeColony?: Colony | null;
  currentUser: {
    id?: string;
  } | null | undefined;
  initialAppId?: string | null;
  onToggleAntApp?: (open?: boolean) => void;
  onAntAppChange?: (appId: string | null) => void;
  roomSocket: Socket | null;
  isStandaloneChannel: boolean;
  colonyId: string;
}

export function useCallAntApp({
  channel,
  activeColony,
  currentUser,
  initialAppId,
  onToggleAntApp,
  onAntAppChange,
  roomSocket,
  isStandaloneChannel,
  colonyId,
}: UseCallAntAppOptions) {
  const { t } = useTranslation();
  const [activeAppId, setActiveAppId] = useState<string | null>(initialAppId || null);
  const activeAppIdRef = useRef<string | null>(activeAppId);
  activeAppIdRef.current = activeAppId;

  useEffect(() => {
    setActiveAppId(initialAppId || null);
    if (initialAppId) {
      onToggleAntApp?.(true);
      onAntAppChange?.(initialAppId);
    }
  }, [initialAppId, onToggleAntApp, onAntAppChange]);

  const currentActiveApp = useMemo(() => {
    if (!activeAppId) return null;
    const targetId =
      activeAppId === 'youtube'
        ? 'watch-together'
        : activeAppId === 'anticeil-platform' || activeAppId === 'platform' || activeAppId === 'flow'
          ? 'anticeil-flow'
          : activeAppId;
    const standardApp = DISCORD_APPS.find((app) => app.id === targetId);
    if (standardApp) return standardApp;

    const colonyApp = activeColony?.installedApps?.find((a) => a.id === activeAppId);
    if (colonyApp) {
      return {
        id: colonyApp.id,
        title: colonyApp.name,
        bannerTitle: colonyApp.name.toUpperCase(),
        developer: 'Colony Bot',
        category: 'game' as const,
        bannerGradient: 'from-primary via-accent-indigo to-surface-elevated',
        iconBg: 'bg-primary/10 border border-primary/20',
        iconColor: 'text-primary',
        icon: Bot,
        tagline: t('Aplikasi terpasang di Colony'),
        description: t('Aplikasi internal terpasang di koloni {{colony}}', { colony: activeColony?.name || '' }),
        accentColor: resolveCssVarHex('--primary', '#3b82f6'),
      };
    }
    return null;
  }, [activeAppId, activeColony?.installedApps, activeColony?.name, t]);
  const currentActiveAppRef = useRef(currentActiveApp);
  currentActiveAppRef.current = currentActiveApp;

  const handleLaunchApp = (appId: string) => {
    if (activeAppId && activeAppId !== appId) {
      clearChannelWatchCache(channel.id);
      roomSocket?.emit('COMMUNITY_CALL_ACTIVITY_EVENT', {
        channelId: channel.id,
        action: 'ACTIVITY_STOP',
        payload: { previousAppId: activeAppId },
      });
    }

    setActiveAppId(appId);
    onToggleAntApp?.(true);
    onAntAppChange?.(appId);

    const app = DISCORD_APPS.find((a) => a.id === appId);
    roomSocket?.emit('COMMUNITY_CALL_ACTIVITY_EVENT', {
      channelId: channel.id,
      action: 'ACTIVITY_LAUNCH',
      payload: {
        appId,
        appName: app?.title || appId,
        colonyId,
        hostUserId: currentUser?.id,
      },
    });
    toast.success(t('Aktivitas {{app}} diluncurkan di panggung panggilan!', { app: app?.title || appId }));
  };

  const handleStopAntApp = () => {
    clearChannelWatchCache(channel.id);
    if (!isStandaloneChannel && typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.delete('antapp');
      window.history.replaceState(null, '', url.pathname + (url.search ? url.search : ''));
      window.dispatchEvent(
        new CustomEvent('anticeil_antapp_close', {
          detail: { channelId: channel.id },
        }),
      );
    }
    setActiveAppId(null);
    onToggleAntApp?.(false);
    onAntAppChange?.(null);
    roomSocket?.emit('COMMUNITY_CALL_ACTIVITY_EVENT', {
      channelId: channel.id,
      action: 'ACTIVITY_STOP',
      payload: {},
    });
    if (!isStandaloneChannel) {
      toast.info(t('Aktivitas dihentikan, kembali ke tampilan kamera utama.'));
    }
  };

  return {
    activeAppId,
    setActiveAppId,
    activeAppIdRef,
    currentActiveApp,
    currentActiveAppRef,
    handleLaunchApp,
    handleStopAntApp,
  };
}
