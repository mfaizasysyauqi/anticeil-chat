import type { Dispatch, MutableRefObject, SetStateAction } from 'react';
import type { Socket } from 'socket.io-client';
import type { CallParticipant } from '@/features/voice/domain/entities/index';

const ICE_SERVERS = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

export interface CreateCallPeerConnectionOptions {
  peerConnections: MutableRefObject<Record<string, RTCPeerConnection>>;
  socket: Socket | null;
  channelId: string;
  isScreenSharing: boolean;
  screenStream: MediaStream | null;
  setParticipants: Dispatch<SetStateAction<CallParticipant[]>>;
}

export function createCallPeerConnection({
  peerConnections,
  socket,
  channelId,
  isScreenSharing,
  screenStream,
  setParticipants,
}: CreateCallPeerConnectionOptions) {
  return (
    targetSocketId: string,
    _peerInfo: CallParticipant,
    isInitiator: boolean,
    currentLocalStream: MediaStream | null,
  ): RTCPeerConnection => {
    const pc = new RTCPeerConnection(ICE_SERVERS);
    peerConnections.current[targetSocketId] = pc;

    let isMakingOffer = false;
    const sendOffer = async () => {
      try {
        if (pc.signalingState !== 'stable' || isMakingOffer) return;
        isMakingOffer = true;
        const offer = await pc.createOffer({
          offerToReceiveAudio: true,
          offerToReceiveVideo: true,
        });
        if (pc.signalingState !== 'stable') return;
        await pc.setLocalDescription(offer);
        socket?.emit('COMMUNITY_CALL_SIGNAL', {
          channelId,
          targetSocketId,
          fromSocketId: socket?.id,
          signal: offer,
        });
      } catch (err) {
        console.error('Failed to negotiate peer connection', err);
      } finally {
        isMakingOffer = false;
      }
    };

    pc.onnegotiationneeded = sendOffer;

    pc.onicecandidate = (event) => {
      if (event.candidate && socket) {
        socket.emit('COMMUNITY_CALL_SIGNAL', {
          channelId,
          targetSocketId,
          fromSocketId: socket.id,
          signal: { candidate: event.candidate },
        });
      }
    };

    pc.ontrack = (event) => {
      const track = event.track;
      setParticipants((prev) =>
        prev.map((p) => {
          if (p.socketId === targetSocketId) {
            const existingTracks = p.stream
              ? p.stream.getTracks().filter((t) => t.id !== track.id && t.kind !== track.kind)
              : [];
            const mergedStream = new MediaStream([...existingTracks, track]);
            return {
              ...p,
              stream: mergedStream,
              hasVideo: mergedStream.getVideoTracks().some((t) => t.readyState === 'live'),
              hasAudio: mergedStream.getAudioTracks().some((t) => t.readyState === 'live'),
            };
          }
          return p;
        }),
      );
    };

    if (currentLocalStream) {
      currentLocalStream.getTracks().forEach((track) => {
        if (track.kind === 'video' && isScreenSharing && screenStream && screenStream.getVideoTracks()[0]) {
          pc.addTrack(screenStream.getVideoTracks()[0], screenStream);
        } else {
          pc.addTrack(track, currentLocalStream);
        }
      });
      if (isScreenSharing && screenStream && screenStream.getVideoTracks()[0] && !currentLocalStream.getVideoTracks().length) {
        pc.addTrack(screenStream.getVideoTracks()[0], screenStream);
      }
    } else if (isScreenSharing && screenStream) {
      screenStream.getTracks().forEach((track) => {
        pc.addTrack(track, screenStream);
      });
    }

    if (isInitiator) {
      setTimeout(() => {
        sendOffer();
      }, 50);
    }

    return pc;
  };
}
