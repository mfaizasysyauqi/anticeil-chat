import { useState, useRef, useEffect, useCallback } from 'react';
import { loadVoiceSettings } from '@/shared/hooks/use-voice-settings';
import { acquireMicrophoneStream } from '@/shared/utils/voice-media-pipeline';
import { isTauriRuntime } from '@/shared/api/voice/speech-adapter-utils';
import { nativeLoopback, type NativeUnlisten } from '@/shared/utils/native-loopback';
import type { CallParticipant } from '@/shared/contracts/voice/index';

export type { AudioCaptureSource } from '@/shared/contracts/voice/audio-capture';
import type { AudioCaptureSource } from '@/shared/contracts/voice/audio-capture';

const PREFERRED_MIME_TYPES = [
  'audio/webm;codecs=opus',
  'audio/webm',
  'audio/mp4',
  'audio/ogg;codecs=opus',
  '',
];

export function getSupportedAudioMimeType(): string {
  if (typeof MediaRecorder === 'undefined') return '';
  for (const mime of PREFERRED_MIME_TYPES) {
    if (!mime || MediaRecorder.isTypeSupported(mime)) {
      return mime;
    }
  }
  return '';
}

export interface UseAudioCaptureRecorderOptions {
  participants?: CallParticipant[];
  autoVad?: boolean;
  vadSilenceMs?: number;
  vadMinSpeechMs?: number;
  vadSpeechThreshold?: number;
  onSegmentReady: (blob: Blob, source: AudioCaptureSource) => void | Promise<void>;
  onTooShort?: () => void;
  onError?: (message: string) => void;
}

/**
 * Shared leak-proof audio recorder hook supporting:
 * - Local Microphone (`mic`)
 * - External Meeting Tab Audio (`tab` via getDisplayMedia)
 * - In-Call Remote Participants Audio (`peers` mixed safely via AudioContext without touching caller tracks)
 * Plus real-time VU metering & optional hands-free Auto-VAD sentence segmentation.
 */
export function useAudioCaptureRecorder({
  participants = [],
  autoVad = false,
  vadSilenceMs = 1300,
  vadMinSpeechMs = 450,
  vadSpeechThreshold = 10,
  onSegmentReady,
  onTooShort,
  onError,
}: UseAudioCaptureRecorderOptions) {
  const [isRecording, setIsRecording] = useState(false);
  const [activeSource, setActiveSource] = useState<AudioCaptureSource>('mic');
  const [audioLevel, setAudioLevel] = useState(0);

  const isRecordingRef = useRef(false);
  const activeSourceRef = useRef<AudioCaptureSource>('mic');
  const autoVadRef = useRef(autoVad);
  autoVadRef.current = autoVad;

  const streamRef = useRef<MediaStream | null>(null);
  const ownTracksRef = useRef<MediaStreamTrack[]>([]);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const shouldRestartSegmentRef = useRef(false);
  const speechStartedAtRef = useRef<number | null>(null);
  const lastVoiceAtRef = useRef<number>(0);
  const nativeUnlistenersRef = useRef<NativeUnlisten[]>([]);
  const nativeProcessingRef = useRef<Promise<void>>(Promise.resolve());

  const onSegmentReadyRef = useRef(onSegmentReady);
  onSegmentReadyRef.current = onSegmentReady;
  const onTooShortRef = useRef(onTooShort);
  onTooShortRef.current = onTooShort;
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;

  const cleanupNativeLoopback = useCallback(() => {
    nativeUnlistenersRef.current.forEach((unlisten) => {
      try {
        unlisten();
      } catch {}
    });
    nativeUnlistenersRef.current = [];
    void nativeLoopback.stop();
  }, []);

  const cleanupMedia = useCallback(() => {
    cleanupNativeLoopback();
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    try {
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        recorderRef.current.onstop = null;
        recorderRef.current.stop();
      }
    } catch {}
    recorderRef.current = null;
    ownTracksRef.current.forEach((tr) => {
      try {
        tr.stop();
      } catch {}
    });
    ownTracksRef.current = [];
    streamRef.current = null;
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    isRecordingRef.current = false;
    setIsRecording(false);
    setAudioLevel(0);
    speechStartedAtRef.current = null;
    lastVoiceAtRef.current = 0;
  }, [cleanupNativeLoopback]);

  useEffect(() => cleanupMedia, [cleanupMedia]);

  const startRecorderSegment = useCallback((stream: MediaStream, source: AudioCaptureSource) => {
    const mimeType = getSupportedAudioMimeType();
    const recorder = mimeType
      ? new MediaRecorder(stream, { mimeType })
      : new MediaRecorder(stream);

    chunksRef.current = [];
    speechStartedAtRef.current = null;
    lastVoiceAtRef.current = 0;

    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) {
        chunksRef.current.push(ev.data);
      }
    };

    recorder.onstop = async () => {
      const blobType = recorder.mimeType || mimeType || 'audio/webm';
      const blob = new Blob(chunksRef.current, { type: blobType });
      chunksRef.current = [];

      const shouldContinue = shouldRestartSegmentRef.current && isRecordingRef.current && Boolean(streamRef.current);
      shouldRestartSegmentRef.current = false;

      if (shouldContinue && streamRef.current) {
        startRecorderSegment(streamRef.current, source);
      } else if (!isRecordingRef.current) {
        cleanupMedia();
      }

      if (blob.size < 400) {
        if (!shouldContinue) onTooShortRef.current?.();
        return;
      }
      await onSegmentReadyRef.current(blob, source);
    };

    recorderRef.current = recorder;
    recorder.start(250);
  }, [cleanupMedia]);

  const stopRecording = useCallback(() => {
    if (!isRecordingRef.current) return;
    isRecordingRef.current = false;
    shouldRestartSegmentRef.current = false;
    setIsRecording(false);
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      try {
        recorder.requestData();
      } catch {}
      recorder.stop();
    } else {
      cleanupMedia();
    }
  }, [cleanupMedia]);

  const startRecording = useCallback(async (source: AudioCaptureSource): Promise<boolean> => {
    if (isRecordingRef.current) {
      stopRecording();
      return false;
    }

    try {
      let captureStream: MediaStream;
      const ownedTracks: MediaStreamTrack[] = [];

      if (source === 'tab' && isTauriRuntime()) {
        const started = await nativeLoopback.start();
        if (!started) {
          onErrorRef.current?.('Desktop bridge gagal memulai WASAPI loopback.');
          return false;
        }
        const unlistenSegment = await nativeLoopback.onSegment((payload) => {
          const blob = nativeLoopback.base64ToBlob(payload.audioBase64, payload.mimeType || 'audio/wav');
          nativeProcessingRef.current = nativeProcessingRef.current
            .then(() => onSegmentReadyRef.current(blob, 'tab'))
            .catch(() => undefined);
        });
        const unlistenLevel = await nativeLoopback.onLevel((level) => {
          setAudioLevel(Math.max(0, Math.min(100, Math.round(level))));
        });
        nativeUnlistenersRef.current.push(unlistenSegment, unlistenLevel);
        activeSourceRef.current = 'tab';
        setActiveSource('tab');
        isRecordingRef.current = true;
        setIsRecording(true);
        return true;
      }

      if (source === 'peers') {
        const peerAudioTracks = participants
          .filter((p) => p.stream && p.hasAudio)
          .flatMap((p) => p.stream!.getAudioTracks().filter((tr) => tr.readyState === 'live'));

        if (peerAudioTracks.length === 0) {
          onErrorRef.current?.('Belum ada suara peserta lain yang aktif di panggilan ini.');
          return false;
        }

        const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
        audioCtxRef.current = ctx;
        const dest = ctx.createMediaStreamDestination();
        for (const track of peerAudioTracks) {
          const srcNode = ctx.createMediaStreamSource(new MediaStream([track]));
          srcNode.connect(dest);
        }
        captureStream = dest.stream;
        captureStream.getTracks().forEach((tr) => ownedTracks.push(tr));
      } else if (source === 'tab') {
        if (!navigator.mediaDevices?.getDisplayMedia) {
          onErrorRef.current?.('Browser ini tidak mendukung tangkap audio tab.');
          return false;
        }
        const displayStream = await navigator.mediaDevices.getDisplayMedia({
          video: true,
          audio: true,
        });
        const audioTracks = displayStream.getAudioTracks();
        displayStream.getVideoTracks().forEach((tr) => tr.stop());
        if (audioTracks.length === 0) {
          displayStream.getTracks().forEach((tr) => tr.stop());
          onErrorRef.current?.('Tidak ada audio tab terdeteksi. Pastikan centang "Share tab audio" saat memilih tab meeting!');
          return false;
        }
        audioTracks.forEach((tr) => ownedTracks.push(tr));
        captureStream = new MediaStream(audioTracks);
        audioTracks[0].onended = () => {
          stopRecording();
        };
      } else {
        if (!navigator.mediaDevices?.getUserMedia) {
          onErrorRef.current?.('Browser ini tidak mendukung akses mikrofon.');
          return false;
        }
        captureStream = await acquireMicrophoneStream(loadVoiceSettings());
        captureStream.getTracks().forEach((tr) => ownedTracks.push(tr));
      }

      streamRef.current = captureStream;
      ownTracksRef.current = ownedTracks;
      activeSourceRef.current = source;
      setActiveSource(source);
      isRecordingRef.current = true;
      setIsRecording(true);

      // Attach live VU meter + optional Auto-VAD segmentation
      try {
        const ctx = audioCtxRef.current || new (window.AudioContext || (window as any).webkitAudioContext)();
        audioCtxRef.current = ctx;
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        const sourceNode = ctx.createMediaStreamSource(captureStream);
        sourceNode.connect(analyser);

        const dataArray = new Uint8Array(analyser.frequencyBinCount);
        let lastUiTick = 0;

        const monitorLoop = () => {
          if (!isRecordingRef.current) return;
          analyser.getByteFrequencyData(dataArray);
          let sum = 0;
          for (let i = 0; i < dataArray.length; i++) sum += dataArray[i];
          const avg = sum / dataArray.length;
          const level = Math.min(100, Math.round((avg / 90) * 100));
          const now = Date.now();

          if (now - lastUiTick > 65) {
            lastUiTick = now;
            setAudioLevel(level);
          }

          if (autoVadRef.current && recorderRef.current?.state === 'recording') {
            if (level >= vadSpeechThreshold) {
              if (!speechStartedAtRef.current) {
                speechStartedAtRef.current = now;
              }
              lastVoiceAtRef.current = now;
            } else if (
              speechStartedAtRef.current &&
              lastVoiceAtRef.current > 0 &&
              now - speechStartedAtRef.current >= vadMinSpeechMs &&
              now - lastVoiceAtRef.current >= vadSilenceMs
            ) {
              shouldRestartSegmentRef.current = true;
              speechStartedAtRef.current = null;
              lastVoiceAtRef.current = 0;
              try {
                recorderRef.current.requestData();
              } catch {}
              recorderRef.current.stop();
            }
          }

          rafRef.current = requestAnimationFrame(monitorLoop);
        };
        rafRef.current = requestAnimationFrame(monitorLoop);
      } catch {
        // Metering/VAD non-fatal
      }

      startRecorderSegment(captureStream, source);
      return true;
    } catch (err: any) {
      cleanupMedia();
      if (err?.name !== 'AbortError' && err?.name !== 'NotAllowedError') {
        onErrorRef.current?.(err?.message || 'Gagal memulai perekaman suara.');
      } else if (source === 'mic') {
        onErrorRef.current?.('Izin mikrofon ditolak.');
      } else if (source === 'tab') {
        onErrorRef.current?.('Tangkap audio tab dibatalkan.');
      }
      return false;
    }
  }, [cleanupMedia, participants, startRecorderSegment, stopRecording, vadMinSpeechMs, vadSilenceMs, vadSpeechThreshold]);

  return {
    isRecording,
    activeSource,
    audioLevel,
    startRecording,
    stopRecording,
  };
}
