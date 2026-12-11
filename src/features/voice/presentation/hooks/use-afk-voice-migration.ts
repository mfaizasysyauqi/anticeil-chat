import { useEffect, useRef } from 'react';
import { toast } from 'sonner';
import type { MutableRefObject } from 'react';
import type { Socket } from 'socket.io-client';
import type { Room } from 'livekit-client';
import type { Colony, ColonyChannel } from '@/features/chat/domain/entities/chat-types';
import { useTranslation } from '@/core/i18n/index';

export interface UseAfkVoiceMigrationOptions {
  isCallActive: boolean;
  channel: ColonyChannel;
  activeColony?: Colony | null;
  socket: Socket | null;
  localStream: MediaStream | null;
  isSpeakingLocal: boolean;
  isScreenSharing: boolean;
  isVideoOff: boolean;
  setIsMuted: (muted: boolean) => void;
  livekitRoomRef: MutableRefObject<Room | null>;
}

export function useAfkVoiceMigration({
  isCallActive,
  channel,
  activeColony,
  socket,
  localStream,
  isSpeakingLocal,
  isScreenSharing,
  isVideoOff,
  setIsMuted,
  livekitRoomRef,
}: UseAfkVoiceMigrationOptions) {
  const { t } = useTranslation();
  const lastActiveRef = useRef<number>(Date.now());

  useEffect(() => {
    if (isSpeakingLocal || isScreenSharing || !isVideoOff) {
      lastActiveRef.current = Date.now();
    }
  }, [isSpeakingLocal, isScreenSharing, isVideoOff]);

  useEffect(() => {
    const afkChannelId = activeColony?.engagementSettings?.afkChannelId;
    const afkTimeoutSec = Number(activeColony?.engagementSettings?.afkTimeout || 0);
    if (!isCallActive || !afkChannelId || afkChannelId === channel.id || afkTimeoutSec <= 0) {
      return;
    }
    lastActiveRef.current = Date.now();
    const markActive = () => {
      lastActiveRef.current = Date.now();
    };
    window.addEventListener('pointerdown', markActive, { passive: true });
    window.addEventListener('keydown', markActive, { passive: true });

    const interval = window.setInterval(() => {
      if (Date.now() - lastActiveRef.current >= afkTimeoutSec * 1000) {
        setIsMuted(true);
        const room = livekitRoomRef.current;
        if (room) {
          void room.localParticipant.setMicrophoneEnabled(false).catch(() => {});
          socket?.emit('COMMUNITY_CALL_LEAVE', { channelId: channel.id });
          void room.disconnect().catch(() => {});
        } else {
          localStream?.getAudioTracks().forEach((tr) => {
            tr.enabled = false;
          });
          socket?.emit('COMMUNITY_CALL_LEAVE', { channelId: channel.id });
        }
        window.dispatchEvent(new CustomEvent('anticeil_mute_changed', { detail: { isMuted: true } }));
        window.dispatchEvent(
          new CustomEvent('anticeil_switch_voice_channel', {
            detail: { targetChannelId: afkChannelId },
          }),
        );
        toast.info(t('Dipindahkan ke saluran tidak aktif dan mikrofon dibisukan karena idle.'));
      }
    }, 10_000);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener('pointerdown', markActive);
      window.removeEventListener('keydown', markActive);
    };
  }, [
    isCallActive,
    channel.id,
    activeColony?.engagementSettings?.afkChannelId,
    activeColony?.engagementSettings?.afkTimeout,
    socket,
    localStream,
    t,
  ]);
}
