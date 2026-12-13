import { LocalAudioTrack, Track, type LocalTrack, type Room } from 'livekit-client';

export interface DubRoomPublisher {
  schedule(buffer: AudioBuffer): void;
  stop(): Promise<void>;
}

export async function createDubRoomPublisher(room: Room): Promise<DubRoomPublisher | null> {
  const ctx = new AudioContext();
  const destination = ctx.createMediaStreamDestination();
  const dubStreamTrack = destination.stream.getAudioTracks()[0];
  if (!dubStreamTrack) {
    await ctx.close();
    return null;
  }

  const micPublication = room.localParticipant.getTrackPublication(Track.Source.Microphone);
  const micTrack: LocalTrack | undefined = micPublication?.track;
  const originalMicTrack = micTrack?.mediaStreamTrack ?? null;
  let publishedTrack: LocalAudioTrack | null = null;

  try {
    if (micTrack && originalMicTrack) {
      await micTrack.replaceTrack(dubStreamTrack, { userProvidedTrack: true });
    } else {
      publishedTrack = new LocalAudioTrack(dubStreamTrack, undefined, true);
      await room.localParticipant.publishTrack(publishedTrack, {
        source: Track.Source.Microphone,
        name: 'atlas-dub',
      });
    }
  } catch {
    dubStreamTrack.stop();
    await ctx.close();
    return null;
  }

  let nextStartTime = ctx.currentTime;
  let stopped = false;

  const schedule = (buffer: AudioBuffer): void => {
    if (stopped) return;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(destination);
    const startAt = Math.max(ctx.currentTime + 0.02, nextStartTime);
    source.start(startAt);
    nextStartTime = startAt + buffer.duration;
  };

  const stop = async (): Promise<void> => {
    if (stopped) return;
    stopped = true;
    try {
      if (micTrack && originalMicTrack) {
        await micTrack.replaceTrack(originalMicTrack, { userProvidedTrack: true });
      } else if (publishedTrack) {
        await room.localParticipant.unpublishTrack(publishedTrack, false);
      }
    } catch {
    } finally {
      dubStreamTrack.stop();
      await ctx.close();
    }
  };

  return { schedule, stop };
}
