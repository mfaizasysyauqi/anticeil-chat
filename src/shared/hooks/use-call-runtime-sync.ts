import { useEffect } from 'react';
import type { Dispatch, MutableRefObject, SetStateAction } from 'react';
import type { Socket } from 'socket.io-client';
import { Track, type Room } from 'livekit-client';
import { playVoiceCue } from '@/shared/utils/sound-preview';
import { loadVoiceSettings, type VoiceSettingsState } from '@/shared/hooks/use-voice-settings';
import {
  acquireMicrophoneStream,
  createProcessedAudioStream,
  type ProcessedAudioHandle,
  type VideoBackgroundHandle,
} from '@/shared/utils/voice-media-pipeline';
import { isOverlayWindowMode } from '@/shared/utils/overlay-window';

export interface UseCallRuntimeSyncOptions {
  isCallActive: boolean;
  channelId: string;
  socket: Socket | null;
  isPlusOrAbove: boolean;
  participantsCount: number;
  localStreamRef: MutableRefObject<MediaStream | null>;
  peerConnections: MutableRefObject<Record<string, RTCPeerConnection>>;
  livekitRoomRef: MutableRefObject<Room | null>;
  livekitBgRef: MutableRefObject<VideoBackgroundHandle | null>;
  processedAudioRef: MutableRefObject<ProcessedAudioHandle | null>;
  setIsMuted: Dispatch<SetStateAction<boolean>>;
}

export function useCallRuntimeSync({
  isCallActive,
  channelId,
  socket,
  isPlusOrAbove,
  participantsCount,
  localStreamRef,
  peerConnections,
  livekitRoomRef,
  livekitBgRef,
  processedAudioRef,
  setIsMuted,
}: UseCallRuntimeSyncOptions) {
  useEffect(() => {
    if (isOverlayWindowMode() || !isCallActive || !channelId) return;

    let lastSettings: VoiceSettingsState = loadVoiceSettings();
    let pttReleaseTimer: ReturnType<typeof setTimeout> | null = null;
    let pttHeld = false;

    const handleSettingsChanged = async (e: Event) => {
      const next = (e as CustomEvent<VoiceSettingsState>).detail || loadVoiceSettings();
      processedAudioRef.current?.updateSettings(next);
      livekitBgRef.current?.updateBackground(
        next.videoBackground || 'none',
        next.customVideoBackgroundUrl,
      );

      const room = livekitRoomRef.current;
      const localMediaStream = localStreamRef.current;
      if (room) {
        if (next.inputDeviceId !== lastSettings.inputDeviceId && next.inputDeviceId !== 'default') {
          await room.switchActiveDevice('audioinput', next.inputDeviceId).catch(() => {});
        }
        if (next.cameraDeviceId !== lastSettings.cameraDeviceId && next.cameraDeviceId !== 'default') {
          await room.switchActiveDevice('videoinput', next.cameraDeviceId).catch(() => {});
        }
        if (
          next.echoCancellation !== lastSettings.echoCancellation ||
          next.noiseSuppression !== lastSettings.noiseSuppression ||
          next.automaticGainControl !== lastSettings.automaticGainControl
        ) {
          const micPub = room.localParticipant.getTrackPublication(Track.Source.Microphone);
          await micPub?.audioTrack?.restartTrack({
            deviceId: next.inputDeviceId !== 'default' ? next.inputDeviceId : undefined,
            echoCancellation: next.echoCancellation,
            noiseSuppression: next.noiseSuppression !== 'none',
            autoGainControl: next.automaticGainControl,
          }).catch(() => {});
        }
      } else if (next.inputDeviceId !== lastSettings.inputDeviceId && localMediaStream) {
        try {
          const rawMic = await acquireMicrophoneStream(next);
          processedAudioRef.current?.cleanup();
          const proc = createProcessedAudioStream(rawMic, next);
          processedAudioRef.current = proc;
          const newAudioTrack = proc.stream.getAudioTracks()[0];
          if (newAudioTrack) {
            localMediaStream.getAudioTracks().forEach((tr) => {
              tr.stop();
              localMediaStream?.removeTrack(tr);
            });
            localMediaStream.addTrack(newAudioTrack);
            for (const sId in peerConnections.current) {
              const sender = peerConnections.current[sId]
                .getSenders()
                .find((s) => s.track?.kind === 'audio');
              await sender?.replaceTrack(newAudioTrack).catch(() => {});
            }
          }
        } catch {}
      }
      lastSettings = next;
    };

    const setMicTransmission = (enabled: boolean) => {
      const room = livekitRoomRef.current;
      if (room) {
        void room.localParticipant.setMicrophoneEnabled(enabled).catch(() => {});
      } else {
        localStreamRef.current?.getAudioTracks().forEach((t) => {
          t.enabled = enabled;
        });
      }
    };

    const handlePttKeyDown = (e: KeyboardEvent) => {
      const vs = loadVoiceSettings();
      if (!vs.pushToTalk) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
        return;
      }
      const keyMatch = vs.pushToTalkKey || 'Space';
      if ((e.code === keyMatch || e.key === keyMatch) && !pttHeld) {
        pttHeld = true;
        if (pttReleaseTimer) clearTimeout(pttReleaseTimer);
        playVoiceCue('pttActivate');
        setMicTransmission(true);
      }
    };

    const handlePttKeyUp = (e: KeyboardEvent) => {
      const vs = loadVoiceSettings();
      if (!vs.pushToTalk) return;
      const keyMatch = vs.pushToTalkKey || 'Space';
      if (e.code === keyMatch || e.key === keyMatch) {
        pttHeld = false;
        const delay = vs.pttReleaseDelay ?? 200;
        if (pttReleaseTimer) clearTimeout(pttReleaseTimer);
        pttReleaseTimer = setTimeout(() => {
          playVoiceCue('pttDeactivate');
          setMicTransmission(false);
        }, delay);
      }
    };

    const handleDockMute = (e: Event) => {
      const dockMuted = Boolean((e as CustomEvent<{ isMuted?: boolean }>).detail?.isMuted);
      setIsMuted(dockMuted);
      setMicTransmission(!dockMuted);
    };

    const telemetryInterval = setInterval(async () => {
      const vs = loadVoiceSettings();
      if (!vs.debugLogging && !vs.diagnosticPacketCapture) return;
      const peerReports: Record<string, any> = {};
      for (const [id, pc] of Object.entries(peerConnections.current)) {
        try {
          const stats = await pc.getStats();
          peerReports[id] = Array.from(stats.values()).slice(0, 12);
        } catch {}
      }
      const snapshot = {
        timestamp: new Date().toISOString(),
        channelId,
        mode: livekitRoomRef.current ? 'livekit_sfu' : 'webrtc_mesh',
        livekitState: livekitRoomRef.current?.state || null,
        participants: participantsCount,
        peerReports,
      };
      if (typeof window !== 'undefined') {
        (window as any).__anticeilLatestRtcStats = snapshot;
      }
      if (vs.debugLogging) {
        console.info('[VoiceDebug]', snapshot);
      }
    }, 4000);

    window.addEventListener('anticeil_voice_settings_changed', handleSettingsChanged);
    window.addEventListener('keydown', handlePttKeyDown);
    window.addEventListener('keyup', handlePttKeyUp);
    window.addEventListener('anticeil_mute_changed', handleDockMute);

    return () => {
      clearInterval(telemetryInterval);
      if (pttReleaseTimer) clearTimeout(pttReleaseTimer);
      window.removeEventListener('anticeil_voice_settings_changed', handleSettingsChanged);
      window.removeEventListener('keydown', handlePttKeyDown);
      window.removeEventListener('keyup', handlePttKeyUp);
      window.removeEventListener('anticeil_mute_changed', handleDockMute);
    };
  }, [isCallActive, channelId, socket, isPlusOrAbove]);
}
