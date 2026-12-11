import { useRef, useState } from 'react';
import type { Dispatch, MutableRefObject, SetStateAction } from 'react';
import type { Socket } from 'socket.io-client';
import type { Room } from 'livekit-client';
import { toast } from 'sonner';
import type { ColonyChannel } from '@/features/chat/domain/entities/chat-types';
import { useTranslation } from '@/core/i18n/index';
import { loadVoiceSettings } from '@/features/voice/presentation/hooks/use-voice-settings';
import { useCallMediaToggles } from '@/features/voice/presentation/hooks/use-call-media-toggles';
import {
  acquireCameraStream,
  createVideoBackgroundStream,
  type VideoBackgroundHandle,
} from '@/features/voice/utils/voice-media-pipeline';
import { playVoiceCue } from '@/features/user-settings/utils/sound-preview';
import { notificationsApi } from '@/features/notifications/api/notifications-api';
import { resolveEffectiveStreamQuality } from '@/features/billing/lib/plan-entitlements';
import type { CallParticipant } from '@/features/voice/domain/entities/index';

export interface UseCallMediaActionsOptions {
  localStream: MediaStream | null;
  setLocalStream: Dispatch<SetStateAction<MediaStream | null>>;
  screenStream: MediaStream | null;
  setScreenStream: Dispatch<SetStateAction<MediaStream | null>>;
  isMuted: boolean;
  setIsMuted: Dispatch<SetStateAction<boolean>>;
  isVideoOff: boolean;
  setIsVideoOff: Dispatch<SetStateAction<boolean>>;
  isScreenSharing: boolean;
  setIsScreenSharing: Dispatch<SetStateAction<boolean>>;
  peerConnections: MutableRefObject<Record<string, RTCPeerConnection>>;
  channel: ColonyChannel;
  roomSocket: Socket | null;
  participants: CallParticipant[];
  livekitRoomRef: MutableRefObject<Room | null>;
  livekitBgRef: MutableRefObject<VideoBackgroundHandle | null>;
}

export function useCallMediaActions({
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
  roomSocket,
  participants,
  livekitRoomRef,
  livekitBgRef,
}: UseCallMediaActionsOptions) {
  const { t } = useTranslation();
  const [cameraPreviewStream, setCameraPreviewStream] = useState<MediaStream | null>(null);
  const previewBgRef = useRef<VideoBackgroundHandle | null>(null);
  const previewRawRef = useRef<MediaStream | null>(null);

  const {
    handleToggleMute: handleMeshToggleMute,
    handleToggleVideo: handleMeshToggleVideo,
    handleToggleScreenShare: handleMeshToggleScreenShare,
  } = useCallMediaToggles({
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
    socket: roomSocket,
    participants,
  });

  const handleToggleMute = async () => {
    const room = livekitRoomRef.current;
    if (room) {
      const next = !isMuted;
      try {
        await room.localParticipant.setMicrophoneEnabled(!next);
        setIsMuted(next);
        playVoiceCue(next ? 'mute' : 'unmute');
        roomSocket?.emit('COMMUNITY_CALL_TOGGLE_MEDIA', {
          channelId: channel.id,
          hasAudio: !next,
        });
      } catch {
        toast.error(t('Gagal mengubah status mikrofon. Pastikan izin mikrofon aktif.'));
      }
      return;
    }
    handleMeshToggleMute();
  };

  const executeToggleVideo = async () => {
    const room = livekitRoomRef.current;
    if (room) {
      const turnOn = isVideoOff;
      const nextVideoOff = !turnOn;
      try {
        const vs = loadVoiceSettings();
        if (turnOn) {
          await room.localParticipant.setCameraEnabled(true, {
            deviceId: vs.cameraDeviceId !== 'default' ? vs.cameraDeviceId : undefined,
          });
          setIsVideoOff(false);
          playVoiceCue('cameraOn');
        } else {
          await room.localParticipant.setCameraEnabled(false);
          livekitBgRef.current?.cleanup();
          livekitBgRef.current = null;
          setIsVideoOff(true);
          playVoiceCue('cameraOff');
        }
        roomSocket?.emit('COMMUNITY_CALL_TOGGLE_MEDIA', {
          channelId: channel.id,
          hasVideo: !nextVideoOff,
        });
      } catch {
        toast.error(t('Tidak dapat mengakses kamera. Pastikan izin kamera aktif.'));
      }
      return;
    }
    await handleMeshToggleVideo();
  };

  const closeCameraPreview = () => {
    previewBgRef.current?.cleanup();
    previewBgRef.current = null;
    previewRawRef.current?.getTracks().forEach((t) => t.stop());
    previewRawRef.current = null;
    setCameraPreviewStream(null);
  };

  const handleToggleVideo = async () => {
    const vs = loadVoiceSettings();
    if (isVideoOff && vs.alwaysPreviewVideo && !cameraPreviewStream) {
      try {
        const raw = await acquireCameraStream(vs);
        previewRawRef.current = raw;
        const bg = createVideoBackgroundStream(
          raw,
          vs.videoBackground || 'none',
          vs.customVideoBackgroundUrl,
        );
        previewBgRef.current = bg;
        setCameraPreviewStream(bg.stream);
        return;
      } catch {
        toast.error(t('Tidak dapat mengakses kamera. Pastikan izin kamera aktif.'));
        return;
      }
    }
    await executeToggleVideo();
  };

  const confirmCameraPreview = async () => {
    closeCameraPreview();
    await executeToggleVideo();
  };

  const cancelCameraPreview = () => {
    closeCameraPreview();
  };

  const handleToggleScreenShare = async () => {
    const room = livekitRoomRef.current;
    if (room) {
      const next = !isScreenSharing;
      try {
        const vs = loadVoiceSettings();
        const quality = resolveEffectiveStreamQuality(vs.streamResolution, vs.streamFps);
        await room.localParticipant.setScreenShareEnabled(next, {
          audio: true,
          resolution: {
            width: quality.width,
            height: quality.height,
            frameRate: quality.fps,
          },
        });
        setIsScreenSharing(next);
        playVoiceCue(next ? 'screenShareStart' : 'screenShareStop');
        roomSocket?.emit('COMMUNITY_CALL_TOGGLE_MEDIA', {
          channelId: channel.id,
          isScreenSharing: next,
        });
        if (next && channel?.colonyId) {
          notificationsApi
            .emitActivityNotification({
              activityType: 'stream_started',
              colonyId: channel.colonyId,
              channelId: channel.id,
            })
            .catch(() => {});
        }
      } catch {
        toast.error(t('Berbagi layar dibatalkan atau izin tidak diberikan.'));
      }
      return;
    }
    await handleMeshToggleScreenShare();
  };

  return {
    handleToggleMute,
    handleToggleVideo,
    handleToggleScreenShare,
    cameraPreviewStream,
    confirmCameraPreview,
    cancelCameraPreview,
  };
}
