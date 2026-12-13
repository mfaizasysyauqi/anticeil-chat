import type { Dispatch, MutableRefObject, SetStateAction } from 'react';
import type { Socket } from 'socket.io-client';
import type { CallParticipant } from '@/shared/contracts/voice/index';

const ICE_SERVERS = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

const descriptionHandlers = new WeakMap<
  RTCPeerConnection,
  (description: RTCSessionDescriptionInit) => Promise<void>
>();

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

    const shouldInitiate =
      socket?.id && targetSocketId ? socket.id < targetSocketId : isInitiator;
    const polite = (socket?.id || '') < targetSocketId;
    let makingOffer = false;
    let ignoreOffer = false;
    let isSettingRemoteAnswerPending = false;
    let hasNegotiated = false;
    let operations: Promise<void> = Promise.resolve();

    const runExclusive = (task: () => Promise<void>): Promise<void> => {
      const next = operations.then(task, task);
      operations = next.catch(() => undefined);
      return next;
    };

    const sendDescription = (description: RTCSessionDescriptionInit) => {
      socket?.emit('COMMUNITY_CALL_SIGNAL', {
        channelId,
        targetSocketId,
        fromSocketId: socket?.id,
        signal: description,
      });
    };

    const sendLocalDescription = () => {
      if (pc.localDescription) {
        sendDescription({ type: pc.localDescription.type, sdp: pc.localDescription.sdp });
      }
    };

    const negotiate = async () => {
      try {
        if (makingOffer || pc.signalingState !== 'stable') return;
        makingOffer = true;
        const offer = await pc.createOffer({
          offerToReceiveAudio: true,
          offerToReceiveVideo: true,
        });
        if (pc.signalingState !== 'stable') return;
        await pc.setLocalDescription(offer);
        sendLocalDescription();
      } catch (err) {
        console.error('Failed to negotiate peer connection', err);
      } finally {
        makingOffer = false;
      }
    };

    pc.onnegotiationneeded = async () => {
      if (!hasNegotiated && !shouldInitiate) return;
      await runExclusive(negotiate);
    };

    const applyDescription = async (description: RTCSessionDescriptionInit) => {
      try {
        if (description.type === 'answer' && pc.signalingState !== 'have-local-offer') return;
        const readyForOffer =
          !makingOffer && (pc.signalingState === 'stable' || isSettingRemoteAnswerPending);
        const offerCollision = description.type === 'offer' && !readyForOffer;
        ignoreOffer = !polite && offerCollision;
        if (ignoreOffer) return;
        isSettingRemoteAnswerPending = description.type === 'answer';
        await pc.setRemoteDescription(description);
        isSettingRemoteAnswerPending = false;
        hasNegotiated = true;
        if (description.type === 'offer') {
          await pc.setLocalDescription();
          sendLocalDescription();
        }
      } catch (err) {
        console.error('Failed to apply peer description', err);
      }
    };

    const handleDescription = (description: RTCSessionDescriptionInit) =>
      runExclusive(() => applyDescription(description));
    descriptionHandlers.set(pc, handleDescription);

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

    if (shouldInitiate) {
      setTimeout(() => {
        runExclusive(negotiate).catch(() => undefined);
      }, 80);
    }

    return pc;
  };
}

export async function applyPeerDescription({
  pc,
  description,
}: {
  pc: RTCPeerConnection;
  description: RTCSessionDescriptionInit;
}): Promise<void> {
  const handler = descriptionHandlers.get(pc);
  if (handler) {
    await handler(description);
    return;
  }
  await pc.setRemoteDescription(description);
}
