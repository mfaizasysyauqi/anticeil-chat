import { useCallback } from 'react';
import { toast } from 'sonner';
import { gamesAppsApi } from '@/features/user-settings/data/datasources/games-apps-api';
import { clearChannelWatchCache } from '@/features/voice/presentation/components/activities/hooks/use-youtube-player';
import type { UseActivityLauncherOptions } from '@/features/chat/presentation/hooks/use-activity-launcher-types';
import { resolveActivityApp } from '@/features/chat/presentation/hooks/activity-launcher-app';
import { resolveActivityDestination } from '@/features/chat/presentation/hooks/activity-launcher-destination';
import { sendActivityInvite } from '@/features/chat/presentation/hooks/activity-launcher-invite';

export function useActivityLauncher(options: UseActivityLauncherOptions) {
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
    selectedActivityAppId,
    setSelectedActivityAppId,
    setIsTemplatePopoverOpen,
    setActiveColonyId,
    setActiveChannelId,
    setActiveCallChannelId,
    setIsCallPiP,
    setIsActivityOpen,
    setMessagesMap,
  } = options;

  const handleLaunchActivity = useCallback(
    async (
      appId: string,
      fromChatInvite: boolean = false,
      targetChannelId?: string,
      targetColonyId?: string,
    ) => {
      if (!currentUser) {
        if (options.requireAuth) {
          options.requireAuth(
            () => handleLaunchActivity(appId, fromChatInvite, targetChannelId, targetColonyId),
            t('Buka Aktivitas'),
            t('Masuk ke Anticeil untuk menggunakan aktivitas dan aplikasi ini.'),
          );
        }
        return;
      }

      setSelectedActivityAppId(appId);
      setIsTemplatePopoverOpen(false);

      const { isFloatingAiApp, isVoiceOnlyApp, app } = resolveActivityApp({ appId, t });

      // 1. Determine target channel and whether it's a DM
      const targetChannel =
        (targetChannelId ? channels.find((c) => c.id === targetChannelId) : null) ||
        activeChannel;
      const isDM = targetChannelId?.startsWith('dm-') || targetChannel?.isDirectMessage;

      // 2. Resolve destination channel for voice/activity stage:
      const voiceDest = resolveActivityDestination({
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

      // Enforce strictly 1 active stage activity: avoid emitting ACTIVITY_STOP on the destination
      // channel when launching a personal floating AI overlay into the current voice channel.
      const isSameVoiceDest = Boolean(voiceDest && activeCallChannelId === voiceDest.id);
      if (activeCallChannelId && (!isSameVoiceDest || !isFloatingAiApp)) {
        socket?.emit('COMMUNITY_CALL_ACTIVITY_EVENT', {
          channelId: activeCallChannelId,
          action: 'ACTIVITY_STOP',
          payload: { previousAppId: selectedActivityAppId },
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
        setIsActivityOpen(true);
        setIsCallPiP(false);

        if (!isFloatingAiApp) {
          socket?.emit('COMMUNITY_CALL_ACTIVITY_EVENT', {
            channelId: voiceDest.id,
            action: 'START_ACTIVITY',
            payload: { appId },
          });
        }

        void gamesAppsApi.setActiveActivity({
          appId,
          title: app.title,
          subtitle: voiceDest.name ? t('Di #{{channel}}', { channel: voiceDest.name }) : t('Sedang berjalan'),
          icon: '🚀',
          type: 'app',
        });

        toast.success(t('Aktivitas {{app}} diluncurkan! 🚀', { app: app.title }));
      }

      // 3. Post Discord-like Bot Invitation Message in the destination text channel (DM or Server)
      await sendActivityInvite({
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
      setSelectedActivityAppId,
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
      setIsActivityOpen,
      socket,
      t,
      currentUser,
      members,
      activeColony,
      setMessagesMap,
    ],
  );

  return { handleLaunchActivity };
}

export type { UseActivityLauncherOptions } from '@/features/chat/presentation/hooks/use-activity-launcher-types';
