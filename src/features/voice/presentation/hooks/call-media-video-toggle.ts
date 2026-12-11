import React from 'react';
import { Socket } from 'socket.io-client';
import { toast } from 'sonner';
import type { ColonyChannel } from '@/features/chat/domain/entities/chat-types';
import { loadVoiceSettings } from '@/features/voice/presentation/hooks/use-voice-settings';
import {
  acquireCameraStream,
  createVideoBackgroundStream,
  type VideoBackgroundHandle,
} from '@/features/voice/utils/voice-media-pipeline';
import { playVoiceCue } from '@/features/user-settings/utils/sound-preview';

export interface CreateVideoToggleParams {
  t: (text: string, params?: Record<string, any>) => string;
  localStream: MediaStream | null;
  setLocalStream: React.Dispatch<React.SetStateAction<MediaStream | null>>;
  isMuted: boolean;
  isVideoOff: boolean;
  setIsVideoOff: React.Dispatch<React.SetStateAction<boolean>>;
  peerConnections: React.MutableRefObject<Record<string, RTCPeerConnection>>;
  channel: ColonyChannel;
  socket: Socket | null;
  participants?: Array<{ hasVideo?: boolean; isScreenSharing?: boolean }>;
  rawCamStreamRef: React.MutableRefObject<MediaStream | null>;
  bgVideoRef: React.MutableRefObject<VideoBackgroundHandle | null>;
}

export function createVideoToggle({
  t,
  localStream,
  setLocalStream,
  isMuted,
  isVideoOff,
  setIsVideoOff,
  peerConnections,
  channel,
  socket,
  participants = [],
  rawCamStreamRef,
  bgVideoRef,
}: CreateVideoToggleParams): () => Promise<void> {
  return async () => {
    // Discord Hard-Cap Parity: Maximum 25 concurrent active cameras
    const activeRemoteCameras = (participants || []).filter((p) => p.hasVideo).length;
    if (activeRemoteCameras >= 25 && isVideoOff) {
      toast.error(t('Batas kapasitas kamera saluran tercapai (Maksimal 25 kamera aktif).'));
      return;
    }

    const vs = loadVoiceSettings();
    const prepareVideoStream = async (): Promise<MediaStream> => {
      const rawCam = await acquireCameraStream(vs);
      rawCamStreamRef.current?.getTracks().forEach((t) => t.stop());
      rawCamStreamRef.current = rawCam;
      bgVideoRef.current?.cleanup();
      if (vs.videoBackground && vs.videoBackground !== 'none') {
        const processedBg = createVideoBackgroundStream(
          rawCam,
          vs.videoBackground,
          vs.customVideoBackgroundUrl,
        );
        bgVideoRef.current = processedBg;
        return processedBg.stream;
      }
      bgVideoRef.current = null;
      return rawCam;
    };

    if (!localStream) {
      try {
        const camStream = await prepareVideoStream();
        setLocalStream(camStream);
        setIsVideoOff(false);
        playVoiceCue('cameraOn');
        for (const sId in peerConnections.current) {
          const pc = peerConnections.current[sId];
          camStream.getTracks().forEach((track) => pc.addTrack(track, camStream));
          if (pc.signalingState === 'stable') {
            pc.createOffer({ offerToReceiveAudio: true, offerToReceiveVideo: true }).then((offer) => {
              pc.setLocalDescription(offer);
              socket?.emit('COMMUNITY_CALL_SIGNAL', {
                channelId: channel.id,
                targetSocketId: sId,
                fromSocketId: socket?.id,
                signal: offer,
              });
            }).catch(() => {});
          }
        }
        socket?.emit('COMMUNITY_CALL_TOGGLE_MEDIA', {
          channelId: channel.id,
          hasVideo: true,
          hasAudio: !isMuted,
        });
        toast.success(t('Kamera diaktifkan'));
      } catch {
        toast.error(t('Tidak dapat mengakses kamera. Pastikan izin kamera aktif.'));
      }
      return;
    }

    const next = !isVideoOff;
    const videoTracks = localStream.getVideoTracks();

    if (next) {
      bgVideoRef.current?.cleanup();
      bgVideoRef.current = null;
      rawCamStreamRef.current?.getTracks().forEach((t) => t.stop());
      rawCamStreamRef.current = null;
      videoTracks.forEach((track) => {
        track.stop();
        localStream.removeTrack(track);
      });
      setLocalStream(new MediaStream(localStream.getTracks()));

      for (const sId in peerConnections.current) {
        const pc = peerConnections.current[sId];
        const sender = pc.getSenders().find((s) => s.track?.kind === 'video');
        if (sender) {
          sender.replaceTrack(null).catch(() => {});
        }
      }

      setIsVideoOff(true);
      playVoiceCue('cameraOff');
      socket?.emit('COMMUNITY_CALL_TOGGLE_MEDIA', {
        channelId: channel.id,
        hasVideo: false,
      });
      toast.info(t('Kamera dinonaktifkan'));
      return;
    }

    try {
      const camStream = await prepareVideoStream();
      const newTrack = camStream.getVideoTracks()[0];
      if (newTrack) {
        localStream.addTrack(newTrack);
        setLocalStream(new MediaStream(localStream.getTracks()));
        for (const sId in peerConnections.current) {
          const pc = peerConnections.current[sId];
          const sender = pc.getSenders().find((s) => s.track?.kind === 'video');
          if (sender) {
            sender.replaceTrack(newTrack).catch(() => {});
          } else {
            pc.addTrack(newTrack, localStream);
            if (pc.signalingState === 'stable') {
              pc.createOffer({ offerToReceiveAudio: true, offerToReceiveVideo: true }).then((offer) => {
                pc.setLocalDescription(offer);
                socket?.emit('COMMUNITY_CALL_SIGNAL', {
                  channelId: channel.id,
                  targetSocketId: sId,
                  fromSocketId: socket?.id,
                  signal: offer,
                });
              }).catch(() => {});
            }
          }
        }
        setIsVideoOff(false);
        playVoiceCue('cameraOn');
        socket?.emit('COMMUNITY_CALL_TOGGLE_MEDIA', {
          channelId: channel.id,
          hasVideo: true,
        });
        toast.success(t('Kamera diaktifkan'));
      }
    } catch {
      toast.error(t('Tidak dapat mengakses kamera. Pastikan izin kamera aktif.'));
    }
  };
}
