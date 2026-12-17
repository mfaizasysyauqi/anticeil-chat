import { useCallback } from 'react';
import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';
import { gamesAppsApi } from '@/shared/api/user-settings/games-apps-api';
import { useActivityHeartbeat } from '@/shared/hooks/use-activity-heartbeat';
import { clearChannelWatchCache } from '@/shared/ui/voice-ant-apps/hooks/use-youtube-player';
import type { UseAntAppLauncherOptions } from '@/features/chat/presentation/hooks/use-antapp-launcher-types';
import { resolveAntAppApp } from '@/features/chat/presentation/hooks/antapp-launcher-app';
import { resolveAntAppDestination } from '@/features/chat/presentation/hooks/antapp-launcher-destination';
import { sendAntAppInvite } from '@/features/chat/presentation/hooks/antapp-launcher-invite';

export function useAntAppLauncher(options: UseAntAppLauncherOptions) {
  const {
    channels,
    setChannels,
    dmChannels,
    activeChannel,
    activeCallChannelId,
    activeColonyId,
    activeColony,
    currentUser,
    members,
    socket,
    t,
    selectedAntAppId,
    setSelectedAntAppId,
    setIsTemplatePopoverOpen,
    setActiveColonyId,
    setActiveChannelId,
    setActiveCallChannelId,
    setIsCallPiP,
    setIsAntAppOpen,
    setMessagesMap,
  } = options;

  useActivityHeartbeat(Boolean(activeCallChannelId && selectedAntAppId));

  const { mutateAsync: setActiveActivityAsync } = useMutation({
    mutationFn: (payload: Parameters<typeof gamesAppsApi.setActiveActivity>[0]) =>
      gamesAppsApi.setActiveActivity(payload),
  });
  const setActiveActivity = (payload: Parameters<typeof gamesAppsApi.setActiveActivity>[0]) => {
    setActiveActivityAsync(payload).catch(() => {});
  };

  const handleLaunchAntApp = useCallback(
    async (
      appId: string,
      fromChatInvite: boolean = false,
      targetChannelId?: string,
      targetColonyId?: string,
    ) => {
      if (!currentUser) {
        if (options.requireAuth) {
          options.requireAuth(
            () => handleLaunchAntApp(appId, fromChatInvite, targetChannelId, targetColonyId),
            t('Buka Aktivitas'),
            t('Masuk ke Anticeil untuk menggunakan aktivitas dan aplikasi ini.'),
          );
        }
        return;
      }

      setSelectedAntAppId(appId);
      setIsTemplatePopoverOpen(false);

      const { isVoiceOnlyApp, app } = resolveAntAppApp({ appId, t });

      // 1. Determine target channel and whether it's a DM
      const targetChannel =
        (targetChannelId ? channels.find((c) => c.id === targetChannelId) : null) ||
        activeChannel;
      const isDM = targetChannelId?.startsWith('dm-') || targetChannel?.isDirectMessage;

      // 2. Resolve destination channel for voice/antapp stage:
      const voiceDest = resolveAntAppDestination({
        channels,
        setChannels,
        dmChannels,
        activeChannel,
        activeCallChannelId,
        activeColonyId,
        targetChannel,
        targetChannelId,
        targetColonyId,
        isDM,
        isVoiceOnlyApp,
        t,
      });

      const isSameVoiceDest = Boolean(voiceDest && activeCallChannelId === voiceDest.id);
      if (activeCallChannelId) {
        socket?.emit('COMMUNITY_CALL_ACTIVITY_EVENT', {
          channelId: activeCallChannelId,
          action: 'ACTIVITY_STOP',
          payload: { previousAppId: selectedAntAppId },
        });
        if (voiceDest && !isSameVoiceDest) {
          socket?.emit('COMMUNITY_VOICE_CALL_LEAVE', { channelId: activeCallChannelId });
        }
        clearChannelWatchCache(activeCallChannelId);
      }

      if (voiceDest) {
        const destColonyId = targetColonyId || voiceDest.colonyId;
        if (destColonyId && destColonyId !== activeColonyId) {
          setActiveColonyId(destColonyId);
        }
        setActiveChannelId(voiceDest.id);
        setActiveCallChannelId(voiceDest.id);
        setIsAntAppOpen(true);
        setIsCallPiP(false);

        socket?.emit('COMMUNITY_CALL_ACTIVITY_EVENT', {
          channelId: voiceDest.id,
          action: 'START_ANTAPP',
          payload: { appId },
        });

        setActiveActivity({
          appId,
          title: app.title,
          subtitle: voiceDest.name ? t('Di #{{channel}}', { channel: voiceDest.name }) : t('Sedang berjalan'),
          icon: app.id,
          type: 'app',
        });

        toast.success(t('Aktivitas {{app}} diluncurkan! 🚀', { app: app.title }));
      }

      // 3. Post Discord-like Bot Invitation Message in the destination text channel (DM or Server)
      await sendAntAppInvite({
        fromChatInvite,
        isDM,
        targetChannelId,
        voiceDest,
        targetChannel,
        channels,
        activeColonyId,
        currentUser,
        members,
        activeColony,
        appId,
        app,
        setMessagesMap,
        t,
      });
    },
    [
      setSelectedAntAppId,
      setIsTemplatePopoverOpen,
      channels,
      setChannels,
      dmChannels,
      activeChannel,
      activeCallChannelId,
      activeColonyId,
      setActiveColonyId,
      setActiveChannelId,
      setActiveCallChannelId,
      setIsCallPiP,
      setIsAntAppOpen,
      socket,
      t,
      currentUser,
      members,
      activeColony,
      setMessagesMap,
    ],
  );

  return { handleLaunchAntApp };
}

export type { UseAntAppLauncherOptions } from '@/features/chat/presentation/hooks/use-antapp-launcher-types';
