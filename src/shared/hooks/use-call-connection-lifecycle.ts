import { useEffect, useRef } from 'react';
import type { Dispatch, MutableRefObject, SetStateAction } from 'react';
import type { Socket } from 'socket.io-client';
import type { Room } from 'livekit-client';
import { toast } from 'sonner';
import type { ColonyChannel } from '@/core/types';
import { useTranslation } from '@/core/i18n/index';
import { connectLivekitRoom } from '@/shared/hooks/livekit-room';
import { useEntranceAnnounce } from '@/shared/hooks/use-entrance-announce';
import type { ProcessedAudioHandle, VideoBackgroundHandle } from '@/shared/utils/voice-media-pipeline';
import { playVoiceCue } from '@/shared/utils/sound-preview';
import type { CallParticipant } from '@/shared/contracts/voice/index';
import { createCallPeerConnection } from '@/shared/hooks/call-peer-connection';
import { useCallRuntimeSync } from '@/shared/hooks/use-call-runtime-sync';
import { registerMeshCallHandlers } from '@/shared/hooks/mesh-call-handlers';
import { isOverlayWindowMode } from '@/shared/utils/overlay-window';
import { livekitRoomRegistry } from '@/shared/utils/livekit-room-registry';

export interface UseCallConnectionLifecycleOptions {
  isCallActive: boolean;
  channel: ColonyChannel;
  socket: Socket | null;
  isPlusOrAbove: boolean;
  currentUser: {
    id?: string;
    firstName?: string;
    lastName?: string;
    email?: string;
    imageUrl?: string | null;
  } | null | undefined;
  currentUserId: string;
  currentUserName: string;
  isMuted: boolean;
  isVideoOff: boolean;
  isScreenSharing: boolean;
  screenStream: MediaStream | null;
  participants: CallParticipant[];
  startLocalMedia: () => Promise<MediaStream | null>;
  peerConnections: MutableRefObject<Record<string, RTCPeerConnection>>;
  iceCandidateQueues: MutableRefObject<Record<string, RTCIceCandidateInit[]>>;
  livekitRoomRef: MutableRefObject<Room | null>;
  livekitBgRef: MutableRefObject<VideoBackgroundHandle | null>;
  processedAudioRef: MutableRefObject<ProcessedAudioHandle | null>;
  activeAppIdRef: MutableRefObject<string | null>;
  currentActiveAppRef: MutableRefObject<{ title?: string } | null>;
  colonyId: string;
  isStandaloneChannel: boolean;
  setParticipants: Dispatch<SetStateAction<CallParticipant[]>>;
  setLocalStream: Dispatch<SetStateAction<MediaStream | null>>;
  setScreenStream: Dispatch<SetStateAction<MediaStream | null>>;
  setIsSpeakingLocal: Dispatch<SetStateAction<boolean>>;
  setIsMuted: Dispatch<SetStateAction<boolean>>;
  setIsLivekitE2eeActive: Dispatch<SetStateAction<boolean>>;
  setIsUpgradeModalOpen: Dispatch<SetStateAction<boolean>>;
}

export function useCallConnectionLifecycle({
  isCallActive,
  channel,
  socket,
  isPlusOrAbove,
  currentUser,
  currentUserId,
  currentUserName,
  isMuted,
  isVideoOff,
  isScreenSharing,
  screenStream,
  participants,
  startLocalMedia,
  peerConnections,
  iceCandidateQueues,
  livekitRoomRef,
  livekitBgRef,
  processedAudioRef,
  activeAppIdRef,
  currentActiveAppRef,
  colonyId,
  isStandaloneChannel,
  setParticipants,
  setLocalStream,
  setScreenStream,
  setIsSpeakingLocal,
  setIsMuted,
  setIsLivekitE2eeActive,
  setIsUpgradeModalOpen,
}: UseCallConnectionLifecycleOptions) {
  const { t } = useTranslation();
  const localStreamRef = useRef<MediaStream | null>(null);
  const entrancePlayedRef = useRef<string | null>(null);
  const announceJoinAndEntrance = useEntranceAnnounce({
    channelId: channel.id,
    colonyId,
    isStandaloneChannel,
    entrancePlayedRef,
  });

  useCallRuntimeSync({
    isCallActive,
    channelId: channel.id,
    socket,
    isPlusOrAbove,
    participantsCount: participants.length,
    localStreamRef,
    peerConnections,
    livekitRoomRef,
    livekitBgRef,
    processedAudioRef,
    setIsMuted,
  });

  const createPeerConnection = createCallPeerConnection({
    peerConnections,
    socket,
    channelId: channel.id,
    isScreenSharing,
    screenStream,
    setParticipants,
  });

  useEffect(() => {
    if (isOverlayWindowMode() || !isCallActive || !channel.id) return;
    localStreamRef.current = null;

    let cancelled = false;
    let localMediaStream: MediaStream | null = null;
    let activeLivekitRoom: Room | null = null;
    let cleanupMesh: (() => void) | null = null;

    const startMeshMode = () => {
      if (!socket) return;

      const joinRoom = (stream: MediaStream | null) => {
        localMediaStream = stream;
        localStreamRef.current = stream;
        const initialHasVideo = !isVideoOff && Boolean(stream?.getVideoTracks().length);
        const initialHasAudio = !isMuted;
        socket.emit(
          'COMMUNITY_CALL_JOIN',
          {
            channelId: channel.id,
            user: {
              id: currentUserId,
              name: currentUserName,
              avatar: currentUser?.imageUrl,
            },
            hasVideo: initialHasVideo,
            hasAudio: initialHasAudio,
            isScreenSharing: false,
            mediaState: {
              hasVideo: initialHasVideo,
              hasAudio: initialHasAudio,
              isScreenSharing: false,
            },
            plan: isPlusOrAbove ? 'plus' : 'free',
          },
          (res: any) => {
            if (res?.success && Array.isArray(res.participants)) {
              res.participants.forEach((existingPeer: any) => {
                setParticipants((prev) => {
                  if (
                    prev.some((p) => p.socketId === existingPeer.socketId) ||
                    existingPeer.socketId === socket?.id ||
                    existingPeer.userId === currentUserId ||
                    (existingPeer.userName && existingPeer.userName.toLowerCase() === currentUserName.toLowerCase())
                  ) {
                    return prev;
                  }
                  const newPeer: CallParticipant = {
                    socketId: existingPeer.socketId,
                    userId: existingPeer.userId,
                    userName: existingPeer.userName,
                    userAvatar: existingPeer.userAvatar,
                    hasVideo: existingPeer.mediaState?.hasVideo ?? existingPeer.hasVideo ?? true,
                    hasAudio: existingPeer.mediaState?.hasAudio ?? existingPeer.hasAudio ?? true,
                    isScreenSharing: existingPeer.mediaState?.isScreenSharing ?? existingPeer.isScreenSharing ?? false,
                  };
                  createPeerConnection(existingPeer.socketId, newPeer, true, localMediaStream);
                  return [...prev, newPeer];
                });
              });
            }
            socket.emit('COMMUNITY_CALL_ACTIVITY_EVENT', {
              channelId: channel.id,
              action: 'ACTIVITY_QUERY',
            });
          },
        );
      };

      startLocalMedia().then((stream) => {
        if (cancelled) {
          stream?.getTracks().forEach((t) => t.stop());
          return;
        }
        if (!socket.connected) {
          socket.connect();
          socket.once('connect', () => {
            joinRoom(stream);
          });
        } else {
          joinRoom(stream);
        }
      });

      const unregisterMeshHandlers = registerMeshCallHandlers({
        socket,
        channelId: channel.id,
        currentUser,
        currentUserId,
        currentUserName,
        isPlusOrAbove,
        colonyId,
        activeAppIdRef,
        currentActiveAppRef,
        createPeerConnection,
        getLocalMediaStream: () => localMediaStream,
        peerConnections,
        iceCandidateQueues,
        setParticipants,
        setIsUpgradeModalOpen,
        t,
      });

      cleanupMesh = () => {
        unregisterMeshHandlers();

        socket.emit('COMMUNITY_CALL_LEAVE', { channelId: channel.id });
        for (const id in peerConnections.current) {
          peerConnections.current[id].close();
        }
        peerConnections.current = {};

        if (localMediaStream) {
          localMediaStream.getTracks().forEach((track) => track.stop());
        }
        setLocalStream(null);
      };
    };

    const initCall = async () => {
      if (isStandaloneChannel) {
        const stream = await startLocalMedia();
        if (cancelled) {
          stream?.getTracks().forEach((tr) => tr.stop());
          return;
        }
        localMediaStream = stream;
        localStreamRef.current = stream;
        cleanupMesh = () => {
          localMediaStream?.getTracks().forEach((tr) => tr.stop());
          setLocalStream(null);
        };
        announceJoinAndEntrance();
        return;
      }

      const shouldUseSfu =
        !channel.isDirectMessage &&
        !channel.isGroupDm &&
        (channel.type === 'voice' || channel.type === 'stage');

      if (channel.userLimit && channel.userLimit > 0 && participants.length >= channel.userLimit) {
        toast.error(t('Batas maksimum {{limit}} peserta di channel ini sudah tercapai.', { limit: channel.userLimit }));
        return;
      }

      if (shouldUseSfu) {
        try {
          const room = await connectLivekitRoom({
            channelId: channel.id,
            channelType: channel.type,
            userId: currentUserId,
            userName: currentUserName,
            userAvatar: currentUser?.imageUrl,
            isMuted,
            isCancelled: () => cancelled,
            onParticipantsChange: setParticipants,
            onLocalStreamChange: setLocalStream,
            onScreenStreamChange: setScreenStream,
            onSpeakingChange: setIsSpeakingLocal,
            onPeerJoined: (name) => {
              playVoiceCue('userJoin');
              toast.info(t('{{name}} bergabung dalam panggilan.', { name }));
            },
            onPeerLeft: (name) => {
              playVoiceCue('userLeave');
              toast.info(t('{{name}} keluar dari panggilan.', { name }));
            },
            onMicPermissionFallback: () => toast.warning(t('Izin mikrofon belum aktif. Anda bergabung sebagai pendengar.')),
            onE2eeStateChanged: (active) => {
              if (!cancelled) setIsLivekitE2eeActive(active);
            },
          });

          if (room) {
            activeLivekitRoom = room;
            livekitRoomRef.current = room;
            livekitRoomRegistry.set(room);
            setIsLivekitE2eeActive(Boolean((room as any).__anticeilE2eeActive));
            announceJoinAndEntrance();
            socket?.emit('COMMUNITY_CALL_JOIN', {
              channelId: channel.id,
              user: { id: currentUserId, name: currentUserName, avatar: currentUser?.imageUrl },
              hasVideo: false,
              hasAudio: !isMuted,
              isScreenSharing: false,
              isSfu: true,
            });
            return;
          }
        } catch (err) {
          console.warn('[LiveKit] Falling back to WebRTC Mesh:', err);
        }
      }

      if (!cancelled) {
        announceJoinAndEntrance();
        startMeshMode();
      }
    };

    void initCall();

    return () => {
      cancelled = true;
      if (entrancePlayedRef.current === channel.id) {
        entrancePlayedRef.current = null;
        playVoiceCue('voiceDisconnected');
      }
      processedAudioRef.current?.cleanup();
      processedAudioRef.current = null;
      livekitBgRef.current?.cleanup();
      livekitBgRef.current = null;
      if (activeLivekitRoom) {
        socket?.emit('COMMUNITY_CALL_LEAVE', { channelId: channel.id });
        void activeLivekitRoom.disconnect();
        livekitRoomRef.current = null;
        livekitRoomRegistry.set(null);
      }
      cleanupMesh?.();
      localStreamRef.current = null;
      setParticipants([]);
      setLocalStream(null);
      setScreenStream(null);
      setIsLivekitE2eeActive(false);
    };
  }, [isCallActive, channel.id, socket, isPlusOrAbove]);
}
