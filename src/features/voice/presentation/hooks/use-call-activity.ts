import { useEffect, useMemo, useRef, useState } from 'react';
import { Bot } from 'lucide-react';
import { toast } from 'sonner';
import type { Socket } from 'socket.io-client';
import type { Colony, ColonyChannel } from '@/features/chat/domain/entities/chat-types';
import { useTranslation } from '@/core/i18n/index';
import { DISCORD_APPS } from '@/features/voice/data/voice-activities';
import { resolveCssVarHex } from '@/shared/utils/color';
import { clearChannelWatchCache } from '@/features/voice/presentation/components/activities/hooks/use-youtube-player';

export interface UseCallActivityOptions {
  channel: ColonyChannel;
  activeColony?: Colony | null;
  currentUser: {
    id?: string;
  } | null | undefined;
  initialAppId?: string | null;
  onToggleActivity?: (open?: boolean) => void;
  onActivityChange?: (appId: string | null) => void;
  roomSocket: Socket | null;
  isStandaloneChannel: boolean;
  colonyId: string;
}

export function useCallActivity({
  channel,
  activeColony,
  currentUser,
  initialAppId,
  onToggleActivity,
  onActivityChange,
  roomSocket,
  isStandaloneChannel,
  colonyId,
}: UseCallActivityOptions) {
  const { t } = useTranslation();
  const [activeAppId, setActiveAppId] = useState<string | null>(initialAppId || null);
  const activeAppIdRef = useRef<string | null>(activeAppId);
  activeAppIdRef.current = activeAppId;

  useEffect(() => {
    setActiveAppId(initialAppId || null);
    if (initialAppId) {
      onToggleActivity?.(true);
      onActivityChange?.(initialAppId);
    }
  }, [initialAppId, onToggleActivity, onActivityChange]);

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
        iconBg: 'bg-primary',
        iconColor: 'text-primary-foreground',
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
    onToggleActivity?.(true);
    onActivityChange?.(appId);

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

  const handleStopActivity = () => {
    clearChannelWatchCache(channel.id);
    if (!isStandaloneChannel && typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.delete('activity');
      window.history.replaceState(null, '', url.pathname + (url.search ? url.search : ''));
      window.dispatchEvent(
        new CustomEvent('anticeil_activity_close', {
          detail: { channelId: channel.id },
        }),
      );
    }
    setActiveAppId(null);
    onToggleActivity?.(false);
    onActivityChange?.(null);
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
    handleStopActivity,
  };
}
