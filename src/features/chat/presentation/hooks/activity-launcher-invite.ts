import type React from 'react';
import { toast } from 'sonner';
import { colonyApi } from '@/features/chat/data/datasources/chat-api';
import type { Colony, ColonyChannel, ColonyMember, ColonyMessage, ColonyRole } from '@/features/chat/domain/entities/chat-types';
import type { resolveActivityApp } from '@/features/chat/presentation/hooks/activity-launcher-app';

type ActivityApp = ReturnType<typeof resolveActivityApp>['app'];

export async function sendActivityInvite({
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
}: {
  fromChatInvite: boolean;
  isDM: boolean | undefined;
  targetChannelId?: string;
  voiceDest: ColonyChannel | null;
  targetChannel: ColonyChannel | null | undefined;
  channels: ColonyChannel[];
  activeColonyId: string;
  currentUser: any;
  members: ColonyMember[];
  activeColony: Colony | null;
  appId: string;
  app: ActivityApp;
  setMessagesMap: React.Dispatch<React.SetStateAction<Record<string, ColonyMessage[]>>>;
  t: (key: string, params?: Record<string, any>) => string;
}) {
  if (fromChatInvite) return;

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
