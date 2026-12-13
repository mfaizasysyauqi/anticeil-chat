import { useEffect, useRef, type Dispatch, type MutableRefObject, type SetStateAction } from 'react';
import type { PermissionsSettings } from '@/shared/api/user-settings/user-settings-api';
import type { LiveCallParticipantInfo, OverlayNotificationItem } from '@/features/overlay/presentation/components/overlay-hud-types';
import { resolveActivityNotification } from '@/features/overlay/domain/usecases/resolve-activity-notification';

type Translate = (text: string, params?: Record<string, any>) => string;

interface UseOverlayRealtimeEventsParams {
  overlayActive: boolean;
  socket?: any;
  activeCallChannelId: string | null;
  currentUserId?: string;
  callParticipants: LiveCallParticipantInfo[];
  peerShareStateRef: MutableRefObject<Record<string, boolean>>;
  setCallParticipants: Dispatch<SetStateAction<LiveCallParticipantInfo[]>>;
  pushOverlayNotification: (item: Omit<OverlayNotificationItem, 'id' | 'createdAt'>) => void;
  gameDmsVisibility: PermissionsSettings['gameDmsVisibility'];
  activeColonyId?: string | null;
  currentActivityAppId?: string | null;
  t: Translate;
}

export function useOverlayRealtimeEvents({
  overlayActive,
  socket,
  activeCallChannelId,
  currentUserId,
  callParticipants,
  peerShareStateRef,
  setCallParticipants,
  pushOverlayNotification,
  gameDmsVisibility,
  activeColonyId,
  currentActivityAppId,
  t,
}: UseOverlayRealtimeEventsParams) {
  const callParticipantsRef = useRef(callParticipants);

  useEffect(() => {
    callParticipantsRef.current = callParticipants;
  }, [callParticipants]);

  useEffect(() => {
    if (!overlayActive || !socket) return;

    const handleCallState = (data: { channelId?: string; participants?: LiveCallParticipantInfo[] }) => {
      if (!data?.channelId || data.channelId !== activeCallChannelId) return;
      if (Array.isArray(data.participants)) {
        setCallParticipants(data.participants);
      }
    };

    const handlePeerMedia = (data: {
      socketId?: string;
      userId?: string;
      hasVideo?: boolean;
      hasAudio?: boolean;
      isScreenSharing?: boolean;
      isSpeaking?: boolean;
    }) => {
      if (!data) return;
      const key = String(data.userId || data.socketId || '');
      if (key && data.isScreenSharing && !peerShareStateRef.current[key]) {
        peerShareStateRef.current[key] = true;
        pushOverlayNotification({
          category: 'go-live',
          title: t('Go Live di Panggilan'),
          body: t('Rekan panggilan mulai membagikan layar.'),
          channelId: activeCallChannelId || undefined,
        });
      } else if (key && data.isScreenSharing === false) {
        peerShareStateRef.current[key] = false;
      }

      setCallParticipants((prev) =>
        prev.map((p) =>
          (data.socketId && p.socketId === data.socketId) ||
          (data.userId && p.userId === data.userId)
            ? {
                ...p,
                hasVideo: data.hasVideo ?? p.hasVideo,
                hasAudio: data.hasAudio ?? p.hasAudio,
                isScreenSharing: data.isScreenSharing ?? p.isScreenSharing,
                isSpeaking: data.isSpeaking ?? p.isSpeaking,
              }
            : p,
        ),
      );
    };

    const handleChatMessage = (msg: any) => {
      if (!msg || msg.senderId === currentUserId) return;
      const isDmMsg = Boolean(msg.channelId?.startsWith('dm-') || msg.channelId?.startsWith('gdm-'));
      if (isDmMsg) {
        if (gameDmsVisibility === 'none') return;
        if (
          gameDmsVisibility === 'game-players' &&
          !callParticipantsRef.current.some((p) => p.userId === msg.senderId)
        ) {
          return;
        }
      }
      const preview = String(msg.content || '').trim() || t('Mengirim lampiran');
      pushOverlayNotification({
        category: 'messages',
        title: msg.senderName || t('Pesan Baru'),
        body: preview.slice(0, 90),
        channelId: msg.channelId,
      });
    };

    const handleActivityEvent = (data: any) => {
      if (!data || data.fromUserId === currentUserId) return;
      if (data.action === 'ACTIVITY_LAUNCH' || data.action === 'START_ACTIVITY') {
        const { category, appTitle, isSameActivity } = resolveActivityNotification({
          appId: data.payload?.appId,
          appTitle: data.payload?.appName,
          currentActivityAppId,
        });
        pushOverlayNotification({
          category,
          title: isSameActivity ? t('Sedang Diputar') : t('Aktivitas Dimulai'),
          body: isSameActivity
            ? t('{{name}} mulai memainkan aktivitas yang sama dengan Anda.', { name: appTitle })
            : appTitle,
          channelId: data.channelId,
        });
      }
    };

    const handleMemberJoined = (data: { hubId?: string; userId?: string }) => {
      if (!data?.hubId || data.hubId !== activeColonyId) return;
      pushOverlayNotification({
        category: 'welcome',
        title: t('Anggota Baru'),
        body: t('Seseorang baru bergabung ke colony Anda.'),
      });
    };

    const handleFriendSync = (e: Event) => {
      const detail = (e as CustomEvent<any>).detail;
      if (!detail) return;
      pushOverlayNotification({
        category: 'welcome',
        title: t('Aktivitas Pertemanan'),
        body: detail.senderName
          ? `${detail.senderName} berinteraksi dengan Anda.`
          : t('Pembaruan pertemanan baru diterima.'),
      });
    };

    socket.on('COMMUNITY_CALL_STATE', handleCallState);
    socket.on('COMMUNITY_CALL_PEER_MEDIA_UPDATED', handlePeerMedia);
    socket.on('COMMUNITY_CHAT_MESSAGE', handleChatMessage);
    socket.on('COMMUNITY_CALL_ACTIVITY_EVENT', handleActivityEvent);
    socket.on('COMMUNITY_MEMBER_JOINED', handleMemberJoined);
    window.addEventListener('anticeil_friends_socket_sync', handleFriendSync);

    return () => {
      socket.off('COMMUNITY_CALL_STATE', handleCallState);
      socket.off('COMMUNITY_CALL_PEER_MEDIA_UPDATED', handlePeerMedia);
      socket.off('COMMUNITY_CHAT_MESSAGE', handleChatMessage);
      socket.off('COMMUNITY_CALL_ACTIVITY_EVENT', handleActivityEvent);
      socket.off('COMMUNITY_MEMBER_JOINED', handleMemberJoined);
      window.removeEventListener('anticeil_friends_socket_sync', handleFriendSync);
    };
  }, [
    overlayActive,
    socket,
    activeCallChannelId,
    currentUserId,
    gameDmsVisibility,
    activeColonyId,
    currentActivityAppId,
    pushOverlayNotification,
    t,
  ]);
}
