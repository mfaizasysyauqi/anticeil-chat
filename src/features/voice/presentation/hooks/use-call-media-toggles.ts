import React, { useRef, useEffect } from 'react';
import { Socket } from 'socket.io-client';
import { toast } from 'sonner';
import type { ColonyChannel } from '@/features/chat/domain/entities/chat-types';
import { loadVoiceSettings } from '@/features/voice/presentation/hooks/use-voice-settings';
import {
  acquireMicrophoneStream,
  createProcessedAudioStream,
  type ProcessedAudioHandle,
  type VideoBackgroundHandle,
} from '@/features/voice/utils/voice-media-pipeline';
import { playVoiceCue } from '@/features/user-settings/utils/sound-preview';
import { useTranslation } from '@/core/i18n/index';
import { createVideoToggle } from '@/features/voice/presentation/hooks/call-media-video-toggle';
import { createScreenShareToggle } from '@/features/voice/presentation/hooks/call-media-screen-share-toggle';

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

  const handleToggleVideo = createVideoToggle({
    t,
    localStream,
    setLocalStream,
    isMuted,
    isVideoOff,
    setIsVideoOff,
    peerConnections,
    channel,
    socket,
    participants,
    rawCamStreamRef,
    bgVideoRef,
  });

  const handleToggleScreenShare = createScreenShareToggle({
    t,
    screenStream,
    setScreenStream,
    isVideoOff,
    isScreenSharing,
    setIsScreenSharing,
    localStream,
    peerConnections,
    channel,
    socket,
    participants,
  });

  return {
    handleToggleMute,
    handleToggleVideo,
    handleToggleScreenShare,
  };
}
