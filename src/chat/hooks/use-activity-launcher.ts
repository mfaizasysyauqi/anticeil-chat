import { useCallback } from 'react';
import { Socket } from 'socket.io-client';
import { toast } from 'sonner';
import {
  ColonyChannel,
  Colony,
  ColonyMember,
  ColonyMessage,
  ColonyRole,
} from '@/chat/chat-types';
import { EXTENDED_DISCORD_APPS } from '../anticeil-media-data';
import { ANTICEIL_APPS, resolveAtlasCopilotAlias } from '@/features/voice/data/voice-activities';
import { gamesAppsApi } from '@/features/user-settings/api/games-apps-api';
import { colonyApi } from '../chat-api';
import { channelWatchStateCache, clearChannelWatchCache } from '@/features/voice/components/activities/hooks/use-youtube-player';

export interface UseActivityLauncherOptions {
  channels: ColonyChannel[];
  setChannels: React.Dispatch<React.SetStateAction<ColonyChannel[]>>;
  dmChannels: ColonyChannel[];
  activeChannel: ColonyChannel | null;
  activeCallChannelId: string | null;
  activeColonyId: string;
  activeColony: Colony | null;
  currentUser: any;
  members: ColonyMember[];
  socket?: Socket | null;
  t: (key: string, params?: Record<string, any>) => string;
  selectedActivityAppId?: string | null;
  setSelectedActivityAppId: (appId: string) => void;
  setIsTemplatePopoverOpen: (open: boolean) => void;
  setActiveColonyId: (id: string) => void;
  setActiveChannelId: (id: string) => void;
  setActiveCallChannelId: (id: string | null) => void;
  setIsCallPiP: (pip: boolean) => void;
  setIsActivityOpen: (open: boolean) => void;
  setMessagesMap: React.Dispatch<React.SetStateAction<Record<string, ColonyMessage[]>>>;
  requireAuth?: (action: () => void, title?: string, desc?: string) => void;
}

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

      const canonicalAppId = resolveAtlasCopilotAlias(appId).canonicalId || appId;
      const isFloatingAiApp =
        canonicalAppId === 'atlas-copilot' ||
        canonicalAppId === 'atlas-interview' ||
        canonicalAppId === 'atlas-live-dub';
      const appDef =
        ANTICEIL_APPS.find((a) => a.id === canonicalAppId) ||
        EXTENDED_DISCORD_APPS.find((a) => a.id === canonicalAppId);
      const isVoiceOnlyApp = Boolean((appDef as any)?.voiceOnly);

      // 1. Determine target channel and whether it's a DM
      const targetChannel =
        (targetChannelId ? channels.find((c) => c.id === targetChannelId) : null) ||
        activeChannel;
      const isDM = targetChannelId?.startsWith('dm-') || targetChannel?.isDirectMessage;

      // 2. Resolve destination channel for voice/activity stage:
      let voiceDest: ColonyChannel | null = null;

      if (isDM) {
        // In DM, the DM channel itself is the call/activity stage
        const dmId = targetChannelId || targetChannel?.id || 'dm-chat';
        let dmCh = channels.find((c) => c.id === dmId);
        if (!dmCh) {
          const fallbackDM: ColonyChannel = {
            id: dmId,
            name: targetChannel?.name || 'Direct Message',
            description: t('Direct Message ({{id}})', { id: dmId }),
            category: 'DIRECT MESSAGES',
            colonyId: 'anticeil',
            isDirectMessage: true,
            type: 'text',
          };
          dmCh = dmChannels.find((c) => c.id === dmId) || fallbackDM;
          setChannels((prev) => (prev.some((c) => c.id === dmId) ? prev : [...prev, dmCh!]));
        }
        voiceDest = dmCh || null;
      } else {
        // In Server:
        // If launching or joining inside a text channel (e.g. #general), keep the activity
        // embedded directly in that text channel in split view.
        // Never jump away to a voice channel!
        if (targetChannelId) {
          const found = channels.find((c) => c.id === targetChannelId);
          voiceDest =
            found ||
            ({
              id: targetChannelId,
              name: isVoiceOnlyApp ? 'General' : 'Channel',
              type: isVoiceOnlyApp ? 'voice' : 'text',
              colonyId: targetColonyId || activeColonyId,
            } as ColonyChannel);
          if (targetColonyId && voiceDest) {
            voiceDest.colonyId = targetColonyId;
          }
          if (!found && voiceDest) {
            setChannels((prev) =>
              prev.some((c) => c.id === voiceDest!.id) ? prev : [...prev, voiceDest!],
            );
          }
        } else if (isVoiceOnlyApp) {
          const colonyId = targetColonyId || activeColonyId || 'anticeil';
          const activeVoice = activeCallChannelId
            ? channels.find((c) => c.id === activeCallChannelId && c.type === 'voice')
            : null;
          voiceDest =
            activeVoice ||
            channels.find((c) => (c.colonyId || 'anticeil') === colonyId && c.type === 'voice') ||
            channels.find((c) => c.type === 'voice') ||
            null;
        } else if (activeChannel && activeChannel.type !== 'voice') {
          voiceDest = activeChannel;
        } else if (activeCallChannelId) {
          voiceDest = channels.find((c) => c.id === activeCallChannelId) || null;
        } else {
          voiceDest =
            targetChannel ||
            activeChannel ||
            channels.find(
              (c) =>
                (c.colonyId || 'anticeil') === (activeColonyId || 'anticeil') &&
                c.type !== 'voice',
            ) ||
            channels.find((c) => c.type !== 'voice') ||
            channels[0] ||
            null;
        }
      }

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

      const app = ANTICEIL_APPS.find((a) => a.id === appId) || EXTENDED_DISCORD_APPS.find((a) => a.id === appId) || {
        id: appId,
        title: appId === 'watch-together' || appId === 'youtube' ? 'Watch Together' : appId,
        developer: appId === 'watch-together' || appId === 'youtube' ? 'YouTube' : 'Community App',
        description: t('Tonton video YouTube bersama rekan secara sinkron realtime tanpa delay.'),
        icon: appId === 'watch-together' || appId === 'youtube' ? 'youtube' : appId,
        iconBg: (appId === 'watch-together' || appId === 'youtube') ? 'bg-card' : 'bg-primary',
        bannerGradient: (appId === 'watch-together' || appId === 'youtube')
          ? 'from-brand-youtube to-destructive-950'
          : 'from-primary to-accent-indigo',
      };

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
      if (!fromChatInvite) {
        let textChannelToSendId: string | null = null;
        if (isDM) {
          textChannelToSendId = targetChannelId || voiceDest?.id || null;
        } else if (targetChannel && targetChannel.type !== 'voice') {
          textChannelToSendId = targetChannel.id;
        } else if (
          targetChannelId &&
          !channels.find((c) => c.id === targetChannelId && c.type === 'voice')
        ) {
          textChannelToSendId = targetChannelId;
        } else {
          // Voice channel selected in server: post to the hub's main text channel or to the voice channel's chat
          const colonyId = voiceDest?.colonyId || activeColonyId;
          const hubTextCh = channels.find(
            (c) => (c.colonyId || 'anticeil') === colonyId && (c.type === 'text' || !c.type),
          );
          textChannelToSendId = hubTextCh?.id || targetChannelId || voiceDest?.id || null;
        }

        if (textChannelToSendId) {
          const currentUserId = currentUser?.id || 'anon-user';
          const currentUserName =
            `${currentUser?.firstName || ''} ${currentUser?.lastName || ''}`.trim() ||
            currentUser?.name ||
            currentUser?.email?.split('@')[0] ||
            'Pengguna Anticeil';

          const myMemberInfo = members.find(
            (m) => m.id === currentUserId || m.email === currentUser?.email,
          );
          let myRole: ColonyRole = myMemberInfo?.role || 'member';
          if (activeColony?.role === 'owner') myRole = 'owner';
          else if (activeColony?.role === 'admin') myRole = 'admin';

          let activityIcon = 'app';
          if (appId === 'watch-together' || appId === 'youtube') {
            activityIcon = 'youtube';
          } else if (appId === 'tradingview') {
            activityIcon = 'tradingview';
          } else if (appId === 'whiteboard') {
            activityIcon = 'whiteboard';
          } else if (appId === 'chess') {
            activityIcon = 'chess';
          } else if (appId === 'screenshare') {
            activityIcon = 'screenshare';
          } else if (appId === 'anticeil-platform' || appId === 'anticeil-flow') {
            activityIcon = 'platform';
          } else if (typeof (app as any)?.icon === 'string' && !/[\u{1F300}-\u{1FAFF}]/u.test((app as any).icon)) {
            activityIcon = (app as any).icon;
          }

          const payload: Partial<ColonyMessage> = {
            channelId: textChannelToSendId,
            senderId: currentUserId,
            senderName: currentUserName,
            senderEmail: currentUser?.email || 'user@anticeil.com',
            senderAvatar: currentUser?.imageUrl ?? null,
            senderRole: myRole,
            content: '',
            attachments: [
              {
                type: 'activity',
                url: '',
                name: app.title,
                activityData: {
                  appId,
                  name: app.title,
                  developer: app.developer,
                  description: app.description,
                  icon: activityIcon,
                  iconBg: (appId === 'watch-together' || appId === 'youtube') ? 'bg-card' : app.iconBg,
                  bannerGradient: app.bannerGradient,
                  startedBy: currentUserName,
                  startedById: currentUserId,
                  startedByAvatar: currentUser?.imageUrl ?? null,
                  channelId: voiceDest?.id || textChannelToSendId,
                  channelName: voiceDest?.name || 'Call Stage',
                },
              },
            ],
          };

          try {
            const saved = await colonyApi.sendMessage(textChannelToSendId, {
              ...payload,
              isGameInvite: true,
            } as any);
            if ((saved as any)?.queuedAsMessageRequest) {
              toast.info(
                (saved as any).message ||
                  t('Undangan aktivitas dikirim ke Permintaan Pesan penerima.'),
              );
              return;
            }
            setMessagesMap((prev) => {
              const list = prev[textChannelToSendId!] || [];
              if (list.some((m) => m.id === saved.id)) return prev;
              return { ...prev, [textChannelToSendId!]: [...list, saved] };
            });
          } catch (err: any) {
            const isNetworkError =
              err instanceof TypeError ||
              /failed to fetch|networkerror|load failed/i.test(String(err?.message || ''));
            if (!isNetworkError) {
              toast.error(err?.message || t('Undangan game/aktivitas ditolak oleh pengaturan izin penerima.'));
              return;
            }
            console.error('Failed to send activity invite message', err);
            const optimisticMsg: ColonyMessage = {
              id: `msg-act-${Date.now()}`,
              channelId: textChannelToSendId,
              senderId: currentUserId,
              senderName: currentUserName,
              senderEmail: currentUser?.email || 'user@anticeil.com',
              senderAvatar: currentUser?.imageUrl ?? null,
              senderRole: myRole,
              content: '',
              createdAt: new Date().toISOString(),
              attachments: payload.attachments,
            };
            setMessagesMap((prev) => {
              const list = prev[textChannelToSendId!] || [];
              return { ...prev, [textChannelToSendId!]: [...list, optimisticMsg] };
            });
          }
        }
      }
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
