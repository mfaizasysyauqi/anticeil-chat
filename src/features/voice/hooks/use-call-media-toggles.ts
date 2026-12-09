import React, { useRef, useEffect } from 'react';
import { Socket } from 'socket.io-client';
import { toast } from 'sonner';
import type { ColonyChannel } from '@/chat/chat-types';
import { loadVoiceSettings } from './use-voice-settings';
import {
  acquireCameraStream,
  acquireMicrophoneStream,
  buildDisplayCaptureConstraints,
  createProcessedAudioStream,
  createVideoBackgroundStream,
  type ProcessedAudioHandle,
  type VideoBackgroundHandle,
} from '../utils/voice-media-pipeline';
import { playVoiceCue } from '@/features/user-settings/utils/sound-preview';
import { useTranslation } from '@/core/i18n';

export interface UseCallMediaTogglesProps {
  localStream: MediaStream | null;
  setLocalStream: React.Dispatch<React.SetStateAction<MediaStream | null>>;
  screenStream: MediaStream | null;
  setScreenStream: React.Dispatch<React.SetStateAction<MediaStream | null>>;
  isMuted: boolean;
  setIsMuted: React.Dispatch<React.SetStateAction<boolean>>;
  isVideoOff: boolean;
  setIsVideoOff: React.Dispatch<React.SetStateAction<boolean>>;
  isScreenSharing: boolean;
  setIsScreenSharing: React.Dispatch<React.SetStateAction<boolean>>;
  peerConnections: React.MutableRefObject<Record<string, RTCPeerConnection>>;
  channel: ColonyChannel;
  socket: Socket | null;
  participants?: Array<{ hasVideo?: boolean; isScreenSharing?: boolean }>;
}

export function useCallMediaToggles({
  localStream,
  setLocalStream,
  screenStream,
  setScreenStream,
  isMuted,
  setIsMuted,
  isVideoOff,
  setIsVideoOff,
  isScreenSharing,
  setIsScreenSharing,
  peerConnections,
  channel,
  socket,
  participants = [],
}: UseCallMediaTogglesProps) {
  const { t } = useTranslation();
  const processedAudioRef = useRef<ProcessedAudioHandle | null>(null);
  const bgVideoRef = useRef<VideoBackgroundHandle | null>(null);
  const rawCamStreamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    const syncRuntime = () => {
      const vs = loadVoiceSettings();
      processedAudioRef.current?.updateSettings(vs);
      bgVideoRef.current?.updateBackground(
        vs.videoBackground || 'none',
        vs.customVideoBackgroundUrl,
      );
    };
    window.addEventListener('anticeil_voice_settings_changed', syncRuntime);
    return () => {
      window.removeEventListener('anticeil_voice_settings_changed', syncRuntime);
      processedAudioRef.current?.cleanup();
      bgVideoRef.current?.cleanup();
      rawCamStreamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const handleToggleMute = async () => {
    const next = !isMuted;
    if (!localStream) {
      if (next) {
        setIsMuted(true);
        playVoiceCue('mute');
        socket?.emit('COMMUNITY_CALL_TOGGLE_MEDIA', {
          channelId: channel.id,
          hasAudio: false,
        });
        return;
      }
      try {
        const vs = loadVoiceSettings();
        const rawMic = await acquireMicrophoneStream(vs);
        processedAudioRef.current?.cleanup();
        const processed = createProcessedAudioStream(rawMic, vs);
        processedAudioRef.current = processed;
        const micStream = processed.stream;
        setLocalStream(micStream);
        for (const sId in peerConnections.current) {
          const pc = peerConnections.current[sId];
          micStream.getAudioTracks().forEach((track) => pc.addTrack(track, micStream));
        }
        setIsMuted(false);
        playVoiceCue('unmute');
        socket?.emit('COMMUNITY_CALL_TOGGLE_MEDIA', {
          channelId: channel.id,
          hasAudio: true,
        });
      } catch {
        toast.error(t('Tidak dapat mengakses mikrofon. Pastikan izin mikrofon aktif.'));
      }
      return;
    }

    localStream.getAudioTracks().forEach((track) => {
      track.enabled = !next;
    });
    setIsMuted(next);
    playVoiceCue(next ? 'mute' : 'unmute');
    socket?.emit('COMMUNITY_CALL_TOGGLE_MEDIA', {
      channelId: channel.id,
      hasAudio: !next,
    });
  };

  const handleToggleVideo = async () => {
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

  const handleToggleScreenShare = async () => {
    // Discord Hard-Cap Parity: Maximum 50 screen share streams/viewers
    const activeRemoteShares = (participants || []).filter((p) => p.isScreenSharing).length;
    if (!isScreenSharing && activeRemoteShares >= 50) {
      toast.error(t('Batas berbagi layar tercapai (Maksimal 50 penonton/stream aktif).'));
      return;
    }

    if (isScreenSharing) {
      if (screenStream) {
        screenStream.getTracks().forEach((track) => track.stop());
        setScreenStream(null);
      }
      setIsScreenSharing(false);
      playVoiceCue('screenShareStop');

      const camTrack = (!isVideoOff && localStream) ? localStream.getVideoTracks()[0] : null;
      for (const sId in peerConnections.current) {
        const pc = peerConnections.current[sId];
        const sender = pc.getSenders().find((s) => s.track?.kind === 'video');
        if (sender) {
          try {
            await sender.replaceTrack(camTrack || null);
          } catch (e) {
            console.warn('Failed to revert track to camera', e);
          }
        }
      }

      socket?.emit('COMMUNITY_CALL_TOGGLE_MEDIA', {
        channelId: channel.id,
        isScreenSharing: false,
      });
      toast.info('Berbagi layar dihentikan');
      return;
    }

    try {
      const vs = loadVoiceSettings();
      let displayStream: MediaStream;
      try {
        displayStream = await navigator.mediaDevices.getDisplayMedia(
          buildDisplayCaptureConstraints(vs),
        );
      } catch (audioErr: any) {
        if (audioErr?.name === 'NotAllowedError' || audioErr?.name === 'AbortError') {
          throw audioErr;
        }
        displayStream = await navigator.mediaDevices.getDisplayMedia({
          video: true,
        });
      }

      setScreenStream(displayStream);
      setIsScreenSharing(true);
      playVoiceCue('screenShareStart');

      // Notify friends / small colony members if allowed by their preferences
      import('@/features/notifications/api/notifications-api')
        .then(({ notificationsApi }) =>
          notificationsApi.emitActivityNotification({
            activityType: 'stream_started',
            colonyId: (channel as any)?.colonyId || (channel as any)?.hubId || null,
            channelId: channel.id,
            channelName: channel.name,
          })
        )
        .catch(() => {});

      const screenTrack = displayStream.getVideoTracks()[0];
      if (!screenTrack) {
        throw new Error('Tidak ada trek video ditemukan pada layar');
      }

      for (const sId in peerConnections.current) {
        const pc = peerConnections.current[sId];
        const sender = pc.getSenders().find((s) => s.track?.kind === 'video');
        if (sender) {
          try {
            await sender.replaceTrack(screenTrack);
          } catch (e) {
            console.warn('replaceTrack failed, adding track directly', e);
          }
        } else {
          try {
            pc.addTrack(screenTrack, displayStream);
            if (pc.signalingState === 'stable') {
              const offer = await pc.createOffer();
              await pc.setLocalDescription(offer);
              socket?.emit('COMMUNITY_CALL_SIGNAL', {
                channelId: channel.id,
                targetSocketId: sId,
                fromSocketId: socket?.id,
                signal: offer,
              });
            }
          } catch (negErr) {
            console.warn('Renegotiation failed on screen share addTrack', negErr);
          }
        }
      }

      screenTrack.onended = () => {
        setIsScreenSharing(false);
        setScreenStream(null);
        const camTrack = (!isVideoOff && localStream) ? localStream.getVideoTracks()[0] : null;
        for (const sId in peerConnections.current) {
          const pc = peerConnections.current[sId];
          const sender = pc.getSenders().find((s) => s.track?.kind === 'video');
          if (sender) {
            sender.replaceTrack(camTrack || null).catch(() => {});
          }
        }
        socket?.emit('COMMUNITY_CALL_TOGGLE_MEDIA', {
          channelId: channel.id,
          isScreenSharing: false,
        });
        toast.info(t('Berbagi layar dihentikan'));
      };

      socket?.emit('COMMUNITY_CALL_TOGGLE_MEDIA', {
        channelId: channel.id,
        isScreenSharing: true,
      });
      toast.success(t('Berbagi layar aktif'));
    } catch (err: any) {
      if (err?.name === 'NotAllowedError' || err?.name === 'AbortError' || err?.message?.includes('Permission denied')) {
        toast.info(t('Berbagi layar dibatalkan'));
      } else {
        console.warn('Screen share error', err);
        toast.error(
          t('Gagal berbagi layar: {{error}}', {
            error: err?.message || t('Izin ditolak atau tidak didukung'),
          }),
        );
      }
    }
  };

  return {
    handleToggleMute,
    handleToggleVideo,
    handleToggleScreenShare,
  };
}
