import { Room, RoomEvent, Track, type RemoteParticipant } from 'livekit-client';
import { api } from '@/lib/api';
import type { CallParticipant } from '../types';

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
  const lk = await api.post<{ configured: boolean; url: string; token: string }>(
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

  const room = new Room({
    adaptiveStream: true,
    dynacast: true,
  });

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
      options.onSpeakingChange(speakers.some((s) => s.sid === room.localParticipant.sid));
      refresh();
    });

  await room.connect(lk.url, lk.token);
  if (options.isCancelled()) {
    await room.disconnect();
    return null;
  }

  if (options.channelType === 'voice') {
    try {
      await room.localParticipant.setMicrophoneEnabled(!options.isMuted);
    } catch {
      options.onMicPermissionFallback?.();
    }
  }
  refresh();
  return room;
}
