import type { Dispatch, MutableRefObject, SetStateAction } from 'react';
import type { Socket } from 'socket.io-client';
import { toast } from 'sonner';
import type { CallParticipant } from '@/shared/contracts/voice/index';
import { applyPeerDescription } from '@/shared/hooks/call-peer-connection';

export interface RegisterMeshCallHandlersOptions {
  socket: Socket;
  channelId: string;
  currentUser: {
    id?: string;
  } | null | undefined;
  currentUserId: string;
  currentUserName: string;
  isPlusOrAbove: boolean;
  colonyId: string;
  activeAppIdRef: MutableRefObject<string | null>;
  currentActiveAppRef: MutableRefObject<{ title?: string } | null>;
  createPeerConnection: (
    targetSocketId: string,
    peerInfo: CallParticipant,
    isInitiator: boolean,
    currentLocalStream: MediaStream | null,
  ) => RTCPeerConnection;
  getLocalMediaStream: () => MediaStream | null;
  peerConnections: MutableRefObject<Record<string, RTCPeerConnection>>;
  iceCandidateQueues: MutableRefObject<Record<string, RTCIceCandidateInit[]>>;
  setParticipants: Dispatch<SetStateAction<CallParticipant[]>>;
  setIsUpgradeModalOpen: Dispatch<SetStateAction<boolean>>;
  t: (text: string, params?: Record<string, any>) => string;
}

export function registerMeshCallHandlers({
  socket,
  channelId,
  currentUser,
  currentUserId,
  currentUserName,
  isPlusOrAbove,
  colonyId,
  activeAppIdRef,
  currentActiveAppRef,
  createPeerConnection,
  getLocalMediaStream,
  peerConnections,
  iceCandidateQueues,
  setParticipants,
  setIsUpgradeModalOpen,
  t,
}: RegisterMeshCallHandlersOptions): () => void {
  const handleUserJoined = (data: {
    socketId: string;
    userId: string;
    userName: string;
    userAvatar?: string;
    mediaState?: { hasVideo?: boolean; hasAudio?: boolean; isScreenSharing?: boolean };
    hasVideo?: boolean;
    hasAudio?: boolean;
    isScreenSharing?: boolean;
    roomSize?: number;
  }) => {
    const roomSize = data.roomSize || 2;
    if (!isPlusOrAbove && roomSize > 2) {
      setIsUpgradeModalOpen(true);
    }

    const hasVideo = data.mediaState?.hasVideo ?? data.hasVideo ?? true;
    const hasAudio = data.mediaState?.hasAudio ?? data.hasAudio ?? true;
    const isScreenSharing = data.mediaState?.isScreenSharing ?? data.isScreenSharing ?? false;

    setParticipants((prev) => {
      if (
        prev.some((p) => p.socketId === data.socketId) ||
        data.socketId === socket?.id ||
        data.userId === currentUserId ||
        (data.userName && data.userName.toLowerCase() === currentUserName.toLowerCase())
      ) {
        return prev;
      }
      const newPeer: CallParticipant = {
        socketId: data.socketId,
        userId: data.userId,
        userName: data.userName,
        userAvatar: data.userAvatar,
        hasVideo,
        hasAudio,
        isScreenSharing,
      };
      createPeerConnection(data.socketId, newPeer, false, getLocalMediaStream());
      return [...prev, newPeer];
    });

    if (activeAppIdRef.current) {
      socket.emit('COMMUNITY_CALL_ACTIVITY_EVENT', {
        channelId,
        action: 'ACTIVITY_LAUNCH',
        payload: {
          appId: activeAppIdRef.current,
          appName: currentActiveAppRef.current?.title || activeAppIdRef.current,
          colonyId,
          hostUserId: currentUser?.id,
          isSync: true,
        },
      });
    }

    toast.info(t('{{name}} bergabung dalam panggilan.', { name: data.userName }));
  };

  const handleUserLeft = (data: { socketId: string; userId?: string }) => {
    setParticipants((prev) => {
      const leaving = prev.find((p) => p.socketId === data.socketId);
      if (leaving) {
        toast.info(t('{{name}} keluar dari panggilan.', { name: leaving.userName }));
      }
      return prev.filter((p) => p.socketId !== data.socketId);
    });
    if (peerConnections.current[data.socketId]) {
      peerConnections.current[data.socketId].close();
      delete peerConnections.current[data.socketId];
    }
    delete iceCandidateQueues.current[data.socketId];
  };

  const handleSignal = async (data: {
    fromSocketId: string;
    targetSocketId?: string;
    fromUserId?: string;
    signal: PeerSignal;
  }) => {
    if (data.targetSocketId && socket?.id && data.targetSocketId !== socket.id) {
      return;
    }
    const peerSocketId = data.fromSocketId;
    if (!peerSocketId || peerSocketId === socket?.id) return;

    let pc = peerConnections.current[peerSocketId];
    if (!pc) {
      const dummyPeer: CallParticipant = {
        socketId: peerSocketId,
        userId: data.fromUserId || 'unknown',
        userName: 'Rekan Panggilan',
        hasVideo: true,
        hasAudio: true,
      };
      pc = createPeerConnection(peerSocketId, dummyPeer, false, getLocalMediaStream());
    }

    if (data.signal.type === 'offer' && pc.remoteDescription) {
      const currentFingerprint = extractFingerprint(pc.remoteDescription.sdp);
      const incomingFingerprint = extractFingerprint(data.signal.sdp);
      if (currentFingerprint && incomingFingerprint && currentFingerprint !== incomingFingerprint) {
        pc.close();
        delete peerConnections.current[peerSocketId];
        delete iceCandidateQueues.current[peerSocketId];
        setParticipants((prev) =>
          prev.map((participant) =>
            participant.socketId === peerSocketId ? { ...participant, stream: undefined } : participant,
          ),
        );
        const restartedPeer: CallParticipant = {
          socketId: peerSocketId,
          userId: data.fromUserId || 'unknown',
          userName: 'Rekan Panggilan',
          hasVideo: true,
          hasAudio: true,
        };
        pc = createPeerConnection(peerSocketId, restartedPeer, false, getLocalMediaStream());
      }
    }

    if (data.signal.type === 'offer' || data.signal.type === 'answer') {
      await applyPeerDescription({ pc, description: { type: data.signal.type, sdp: data.signal.sdp } });
      const queued = iceCandidateQueues.current[peerSocketId];
      if (queued) {
        for (const candidate of queued) {
          try {
            await pc.addIceCandidate(new RTCIceCandidate(candidate));
          } catch (e) {
            console.warn('ICE candidate addition failed:', e);
          }
        }
        delete iceCandidateQueues.current[peerSocketId];
      }
    } else if (data.signal.candidate) {
      if (!pc.remoteDescription) {
        if (!iceCandidateQueues.current[peerSocketId]) {
          iceCandidateQueues.current[peerSocketId] = [];
        }
        iceCandidateQueues.current[peerSocketId].push(data.signal.candidate);
      } else {
        try {
          await pc.addIceCandidate(new RTCIceCandidate(data.signal.candidate));
        } catch (e) {
          console.warn('ICE candidate addition failed:', e);
        }
      }
    }
  };

  const handlePeerMediaUpdated = (data: {
    socketId: string;
    hasVideo?: boolean;
    hasAudio?: boolean;
    isScreenSharing?: boolean;
    isSpeaking?: boolean;
  }) => {
    setParticipants((prev) =>
      prev.map((p) => {
        if (p.socketId !== data.socketId) return p;
        return {
          ...p,
          hasVideo: data.hasVideo !== undefined ? data.hasVideo : p.hasVideo,
          hasAudio: data.hasAudio !== undefined ? data.hasAudio : p.hasAudio,
          isScreenSharing: data.isScreenSharing !== undefined ? data.isScreenSharing : p.isScreenSharing,
        };
      }),
    );
  };

  socket.on('COMMUNITY_CALL_USER_JOINED', handleUserJoined);
  socket.on('COMMUNITY_CALL_USER_LEFT', handleUserLeft);
  socket.on('COMMUNITY_CALL_SIGNAL', handleSignal);
  socket.on('COMMUNITY_CALL_PEER_MEDIA_UPDATED', handlePeerMediaUpdated);

  return () => {
    socket.off('COMMUNITY_CALL_USER_JOINED', handleUserJoined);
    socket.off('COMMUNITY_CALL_USER_LEFT', handleUserLeft);
    socket.off('COMMUNITY_CALL_SIGNAL', handleSignal);
    socket.off('COMMUNITY_CALL_PEER_MEDIA_UPDATED', handlePeerMediaUpdated);
  };
}

interface PeerSignal {
  type?: RTCSdpType;
  sdp?: string;
  candidate?: RTCIceCandidateInit;
}

function extractFingerprint(sdp?: string): string | null {
  if (!sdp) return null;
  const match = /a=fingerprint:[^\r\n]+/i.exec(sdp);
  return match ? match[0].trim() : null;
}
