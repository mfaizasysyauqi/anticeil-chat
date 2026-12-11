import React from 'react';
import { Socket } from 'socket.io-client';
import { toast } from 'sonner';
import type { ColonyChannel } from '@/features/chat/domain/entities/chat-types';
import { loadVoiceSettings } from '@/features/voice/presentation/hooks/use-voice-settings';
import { buildDisplayCaptureConstraints } from '@/features/voice/utils/voice-media-pipeline';
import { playVoiceCue } from '@/features/user-settings/utils/sound-preview';

export interface CreateScreenShareToggleParams {
  t: (text: string, params?: Record<string, any>) => string;
  screenStream: MediaStream | null;
  setScreenStream: React.Dispatch<React.SetStateAction<MediaStream | null>>;
  isVideoOff: boolean;
  isScreenSharing: boolean;
  setIsScreenSharing: React.Dispatch<React.SetStateAction<boolean>>;
  localStream: MediaStream | null;
  peerConnections: React.MutableRefObject<Record<string, RTCPeerConnection>>;
  channel: ColonyChannel;
  socket: Socket | null;
  participants?: Array<{ hasVideo?: boolean; isScreenSharing?: boolean }>;
}

export function createScreenShareToggle({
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
  participants = [],
}: CreateScreenShareToggleParams): () => Promise<void> {
  return async () => {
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
}
