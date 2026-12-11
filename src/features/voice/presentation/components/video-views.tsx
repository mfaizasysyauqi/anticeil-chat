import { useEffect, useRef } from 'react';
import { cn } from '@/shared/utils/index';
import { loadVoiceSettings } from '@/features/voice/presentation/hooks/use-voice-settings';
import { isGlobalDeafenedState } from '@/features/user-settings/utils/sound-preview';

function bindOutputAudioRouting(
  mediaEl: HTMLMediaElement,
  isExternallyMuted: boolean,
): () => void {
  let localSpeaking = false;

  const applySettings = () => {
    try {
      const vs = loadVoiceSettings();
      if (typeof (mediaEl as any).setSinkId === 'function') {
        const sink =
          vs.outputDeviceId &&
          vs.outputDeviceId !== 'default' &&
          !vs.outputDeviceId.startsWith('hw-')
            ? vs.outputDeviceId
            : '';
        (mediaEl as any).setSinkId(sink).catch(() => {});
      }
      mediaEl.muted = Boolean(isExternallyMuted || isGlobalDeafenedState());
      const baseVol =
        typeof vs.outputVolume === 'number'
          ? Math.max(0, Math.min(1, vs.outputVolume / 100))
          : 1;
      const duckFactor =
        localSpeaking && vs.streamAttenuation
          ? Math.max(0.15, 1 - ((vs.streamAttenuationStrength ?? 75) / 100) * 0.75)
          : 1;
      mediaEl.volume = Math.max(0, Math.min(1, baseVol * duckFactor));
    } catch {}
  };

  const handleSpeakingChanged = (e: Event) => {
    localSpeaking = Boolean((e as CustomEvent<{ speaking?: boolean }>).detail?.speaking);
    applySettings();
  };

  applySettings();
  window.addEventListener('anticeil_voice_settings_changed', applySettings);
  window.addEventListener('anticeil_deafen_changed', applySettings);
  window.addEventListener('anticeil_local_speaking_changed', handleSpeakingChanged);

  return () => {
    window.removeEventListener('anticeil_voice_settings_changed', applySettings);
    window.removeEventListener('anticeil_deafen_changed', applySettings);
    window.removeEventListener('anticeil_local_speaking_changed', handleSpeakingChanged);
  };
}

export interface LocalVideoViewProps {
  stream: MediaStream | null;
  className?: string;
}

export function LocalVideoView({ stream, className }: LocalVideoViewProps) {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (video && stream) {
      video.srcObject = stream;
      video.play().catch((err) => {
        console.warn('Local video play error:', err);
      });
    }
  }, [stream]);

  return (
    <video
      ref={videoRef}
      autoPlay
      playsInline
      muted
      className={cn('w-full h-full object-cover -scale-x-100', className)}
    />
  );
}

export interface RemoteVideoViewProps {
  stream: MediaStream;
  isMuted?: boolean;
  className?: string;
}

export function RemoteVideoView({
  stream,
  isMuted = true,
  className,
}: RemoteVideoViewProps) {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (video && stream) {
      if (video.srcObject !== stream) {
        video.srcObject = stream;
      }
      video.play().catch((err) => {
        console.warn('Remote video play error:', err);
      });

      const unbindOutput = !isMuted ? bindOutputAudioRouting(video, false) : () => {};

      const handleTrackChange = () => {
        if (videoRef.current) {
          videoRef.current.play().catch(() => {});
        }
      };
      stream.addEventListener('addtrack', handleTrackChange);
      stream.addEventListener('removetrack', handleTrackChange);

      return () => {
        unbindOutput();
        stream.removeEventListener('addtrack', handleTrackChange);
        stream.removeEventListener('removetrack', handleTrackChange);
      };
    }
  }, [stream, isMuted]);

  return (
    <video
      ref={videoRef}
      autoPlay
      playsInline
      muted={isMuted}
      className={cn('w-full h-full object-cover', className)}
    />
  );
}

export interface RemoteAudioViewProps {
  stream: MediaStream | null | undefined;
  isMuted?: boolean;
}

export function RemoteAudioView({ stream, isMuted = false }: RemoteAudioViewProps) {
  const audioRef = useRef<HTMLAudioElement>(null);

  useEffect(() => {
    const audio = audioRef.current;
    if (audio && stream) {
      if (audio.srcObject !== stream) {
        audio.srcObject = stream;
      }
      audio.play().catch((err) => {
        console.warn('Remote audio play error:', err);
      });

      const unbindOutput = bindOutputAudioRouting(audio, isMuted);

      const handleTrackChange = () => {
        audioRef.current?.play().catch(() => {});
      };
      stream.addEventListener('addtrack', handleTrackChange);
      stream.addEventListener('removetrack', handleTrackChange);

      return () => {
        unbindOutput();
        stream.removeEventListener('addtrack', handleTrackChange);
        stream.removeEventListener('removetrack', handleTrackChange);
      };
    }
  }, [stream, isMuted]);

  return (
    <audio
      ref={audioRef}
      autoPlay
      playsInline
      muted={isMuted}
      className="hidden"
      aria-hidden="true"
    />
  );
}

export interface ScreenVideoViewProps {
  stream: MediaStream | null;
  className?: string;
}

export function ScreenVideoView({ stream, className }: ScreenVideoViewProps) {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (video && stream) {
      video.srcObject = stream;
      video.play().catch((err) => {
        console.warn('Screen video play error:', err);
      });
    }
  }, [stream]);

  return (
    <video
      ref={videoRef}
      autoPlay
      playsInline
      muted
      className={cn('w-full h-full object-contain bg-scrim', className)}
    />
  );
}
