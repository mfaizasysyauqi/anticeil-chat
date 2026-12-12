import {
  Room,
  RoomEvent,
  Track,
  ExternalE2EEKeyProvider,
  isE2EESupported,
  VideoPresets,
  type RemoteParticipant,
} from 'livekit-client';
import { api } from '@/core/network/api';
import { isVoiceE2eeEnabled } from '@/shared/crypto/e2ee';
import { resolveEffectiveStreamQuality } from '@/shared/contracts/billing/plan-entitlements';
import { loadVoiceSettings } from '@/features/voice/presentation/hooks/use-voice-settings';
import { buildAudioCaptureConstraints } from '@/shared/utils/voice-media-pipeline';
import type { CallParticipant } from '@/shared/contracts/voice/index';

export interface ConnectLiveKitOptions {
  channelId: string;
  channelType?: string;
  userId: string;
  userName: string;
  userAvatar?: string | null;
  isMuted: boolean;
  isCancelled: () => boolean;
  onParticipantsChange: (participants: CallParticipant[]) => void;
  onLocalStreamChange: (stream: MediaStream | null) => void;
  onScreenStreamChange: (stream: MediaStream | null) => void;
  onSpeakingChange: (speaking: boolean) => void;
  onPeerJoined?: (name: string) => void;
  onPeerLeft?: (name: string) => void;
  onMicPermissionFallback?: () => void;
  onE2eeStateChanged?: (active: boolean) => void;
}

export function mapLivekitParticipants(room: Room): CallParticipant[] {
  const mapped: CallParticipant[] = [];
  room.remoteParticipants.forEach((rp: RemoteParticipant) => {
    let meta: Record<string, any> = {};
    try {
      if (rp.metadata) meta = JSON.parse(rp.metadata);
    } catch {}

    const tracks: MediaStreamTrack[] = [];
    let hasVideo = false;
    let hasAudio = false;
    let isScreenSharing = false;

    rp.trackPublications.forEach((pub) => {
      if (pub.track?.mediaStreamTrack) {
        tracks.push(pub.track.mediaStreamTrack);
      }
      if (pub.kind === Track.Kind.Video && !pub.isMuted && pub.isSubscribed) {
        if (pub.source === Track.Source.ScreenShare) {
          isScreenSharing = true;
        } else {
          hasVideo = true;
        }
      }
      if (pub.kind === Track.Kind.Audio && !pub.isMuted && pub.isSubscribed) {
        hasAudio = true;
      }
    });

    mapped.push({
      socketId: rp.sid || rp.identity,
      userId: meta.userId || rp.identity,
      userName: rp.name || meta.userName || rp.identity,
      userAvatar: meta.userAvatar,
      stream: tracks.length > 0 ? new MediaStream(tracks) : undefined,
      hasVideo,
      hasAudio,
      isScreenSharing,
      isSpeaking: rp.isSpeaking,
    });
  });
  return mapped;
}

export function extractLivekitLocalStreams(room: Room): {
  localStream: MediaStream | null;
  screenStream: MediaStream | null;
} {
  const localTracks: MediaStreamTrack[] = [];
  let screenTrack: MediaStreamTrack | null = null;
  room.localParticipant.trackPublications.forEach((pub) => {
    if (!pub.track?.mediaStreamTrack) return;
    if (pub.source === Track.Source.ScreenShare) {
      screenTrack = pub.track.mediaStreamTrack;
    } else {
      localTracks.push(pub.track.mediaStreamTrack);
    }
  });
  return {
    localStream: localTracks.length > 0 ? new MediaStream(localTracks) : null,
    screenStream: screenTrack ? new MediaStream([screenTrack]) : null,
  };
}

export async function connectLivekitRoom(options: ConnectLiveKitOptions): Promise<Room | null> {
  const lk = await api.post<{
    configured: boolean;
    url: string;
    token: string;
    e2eeKey?: string;
    e2eeProtocol?: string;
  }>(
    `/v1/colony/channels/${encodeURIComponent(options.channelId)}/livekit-token`,
    {
      userId: options.userId,
      userName: options.userName,
      userAvatar: options.userAvatar,
      channelType: options.channelType,
    },
  );

  if (options.isCancelled() || !lk?.configured || !lk.url || !lk.token) {
    return null;
  }

  let keyProvider: ExternalE2EEKeyProvider | undefined;
  let e2eeWorker: Worker | undefined;
  const shouldEnableVoiceE2ee =
    isVoiceE2eeEnabled() && typeof window !== 'undefined' && isE2EESupported();

  if (shouldEnableVoiceE2ee) {
    try {
      keyProvider = new ExternalE2EEKeyProvider();
      e2eeWorker = new Worker(
        new URL('livekit-client/e2ee-worker', import.meta.url),
        { type: 'module' },
      );
      await keyProvider.setKey(lk.e2eeKey || `dave_${options.channelId}`);
    } catch (err) {
      console.warn('[LiveKit E2EE] Fallback to standard DTLS-SRTP:', err);
      e2eeWorker?.terminate();
      keyProvider = undefined;
      e2eeWorker = undefined;
    }
  }

  const vs = loadVoiceSettings();
  const audioDefaults = buildAudioCaptureConstraints(vs, true);
  const quality = resolveEffectiveStreamQuality(vs.streamResolution, vs.streamFps);
  const videoRes =
    quality.resolution === '2160p' || quality.resolution === 'source'
      ? { width: 3840, height: 2160 }
      : quality.resolution === '1440p'
        ? VideoPresets.h1440.resolution
        : quality.resolution === '720p'
          ? VideoPresets.h720.resolution
          : VideoPresets.h1080.resolution;

  const room = new Room({
    adaptiveStream: true,
    dynacast: true,
    audioCaptureDefaults: audioDefaults as any,
    videoCaptureDefaults: {
      deviceId:
        vs.cameraDeviceId && vs.cameraDeviceId !== 'default'
          ? { ideal: vs.cameraDeviceId }
          : undefined,
      resolution: {
        width: videoRes.width,
        height: videoRes.height,
        frameRate: quality.fps,
      },
    },
    publishDefaults: {
      videoCodec: vs.openH264 ? 'h264' : 'vp8',
      screenShareEncoding: {
        maxBitrate: quality.maxBitrate,
        maxFramerate: quality.fps,
      },
    },
    ...(keyProvider && e2eeWorker
      ? { e2ee: { keyProvider, worker: e2eeWorker } }
      : {}),
  });

  let e2eeActive = false;
  if (keyProvider && e2eeWorker) {
    try {
      await room.setE2EEEnabled(true);
      e2eeActive = true;
    } catch {
      e2eeActive = false;
    }
  }
  (room as any).__anticeilE2eeActive = e2eeActive;
  options.onE2eeStateChanged?.(e2eeActive);

  const refresh = () => {
    if (options.isCancelled()) return;
    options.onParticipantsChange(mapLivekitParticipants(room));
    const { localStream, screenStream } = extractLivekitLocalStreams(room);
    options.onLocalStreamChange(localStream);
    options.onScreenStreamChange(screenStream);
  };

  room
    .on(RoomEvent.ParticipantConnected, (rp) => {
      refresh();
      options.onPeerJoined?.(rp.name || rp.identity);
    })
    .on(RoomEvent.ParticipantDisconnected, (rp) => {
      refresh();
      options.onPeerLeft?.(rp.name || rp.identity);
    })
    .on(RoomEvent.TrackSubscribed, refresh)
    .on(RoomEvent.TrackUnsubscribed, refresh)
    .on(RoomEvent.TrackMuted, refresh)
    .on(RoomEvent.TrackUnmuted, refresh)
    .on(RoomEvent.LocalTrackPublished, refresh)
    .on(RoomEvent.LocalTrackUnpublished, refresh)
    .on(RoomEvent.ActiveSpeakersChanged, (speakers) => {
      if (options.isCancelled()) return;
      const localSpeaking = speakers.some((s) => s.sid === room.localParticipant.sid);
      window.dispatchEvent(
        new CustomEvent('anticeil_local_speaking_changed', { detail: { speaking: localSpeaking } }),
      );
      options.onSpeakingChange(localSpeaking);
      refresh();
    });

  await room.connect(lk.url, lk.token);
  if (options.isCancelled()) {
    await room.disconnect();
    return null;
  }

  if (options.channelType === 'voice') {
    try {
      await room.localParticipant.setMicrophoneEnabled(!options.isMuted && !vs.pushToTalk);
    } catch {
      options.onMicPermissionFallback?.();
    }
  }
  refresh();
  return room;
}

