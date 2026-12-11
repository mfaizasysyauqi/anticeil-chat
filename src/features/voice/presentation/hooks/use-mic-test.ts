import React, { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { translate as t } from '@/core/i18n/index';
import {
  acquireMicrophoneStream,
  createProcessedAudioStream,
  type ProcessedAudioHandle,
} from '@/features/voice/utils/voice-media-pipeline';
import type { VoiceSettingsState } from '@/features/voice/presentation/hooks/voice-settings-storage';

interface UseMicTestOptions {
  liveSettingsRef: React.MutableRefObject<VoiceSettingsState>;
  outputVolume: number;
}

export function useMicTest({ liveSettingsRef, outputVolume }: UseMicTestOptions) {
  const [isMicTesting, setIsMicTesting] = useState(false);
  const [isLoopbackEnabled, setIsLoopbackEnabled] = useState(false);
  const [micVolumeLevel, setMicVolumeLevel] = useState(0);

  const audioContextRef = useRef<AudioContext | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const micProcessedRef = useRef<ProcessedAudioHandle | null>(null);
  const loopbackGainRef = useRef<GainNode | null>(null);
  const animFrameRef = useRef<number | null>(null);

  const stopMicTest = useCallback(() => {
    if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    animFrameRef.current = null;
    if (micProcessedRef.current) {
      micProcessedRef.current.cleanup();
      micProcessedRef.current = null;
    }
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
    }
    if (loopbackGainRef.current) {
      try {
        loopbackGainRef.current.disconnect();
      } catch {}
      loopbackGainRef.current = null;
    }
    if (audioContextRef.current) {
      audioContextRef.current.close().catch(() => {});
      audioContextRef.current = null;
    }
    setIsMicTesting(false);
    setMicVolumeLevel(0);
  }, []);

  const startMicTest = useCallback(async () => {
    try {
      stopMicTest();
      const rawStream = await acquireMicrophoneStream(liveSettingsRef.current);
      micStreamRef.current = rawStream;

      const processed = createProcessedAudioStream(rawStream, liveSettingsRef.current);
      micProcessedRef.current = processed;

      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      const audioCtx = new AudioCtx();
      audioContextRef.current = audioCtx;
      if (audioCtx.state === 'suspended') {
        await audioCtx.resume().catch(() => {});
      }

      const targetSink =
        liveSettingsRef.current.outputDeviceId &&
        liveSettingsRef.current.outputDeviceId !== 'default'
          ? liveSettingsRef.current.outputDeviceId
          : '';
      if (typeof (audioCtx as any).setSinkId === 'function') {
        try {
          await (audioCtx as any).setSinkId(targetSink);
        } catch {}
      }

      const source = audioCtx.createMediaStreamSource(processed.stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);

      const loopbackGain = audioCtx.createGain();
      loopbackGain.gain.value = isLoopbackEnabled
        ? Math.max(0, Math.min(1, liveSettingsRef.current.outputVolume / 100))
        : 0;
      source.connect(loopbackGain);
      loopbackGain.connect(audioCtx.destination);
      loopbackGainRef.current = loopbackGain;

      const bufferLength = analyser.frequencyBinCount;
      const dataArray = new Uint8Array(bufferLength);
      setIsMicTesting(true);

      const checkVolume = () => {
        if (!audioContextRef.current) return;
        analyser.getByteFrequencyData(dataArray);
        let sum = 0;
        for (let i = 0; i < bufferLength; i++) {
          sum += dataArray[i];
        }
        const avg = sum / bufferLength;
        const volumeFactor = (liveSettingsRef.current.inputVolume ?? 100) / 100;
        const normalized = Math.min(100, Math.round((avg / 128) * 100 * volumeFactor));
        setMicVolumeLevel(normalized);
        animFrameRef.current = requestAnimationFrame(checkVolume);
      };
      animFrameRef.current = requestAnimationFrame(checkVolume);
    } catch (err: any) {
      console.error('Error starting mic test:', err);
      toast.error(
        err?.name === 'NotAllowedError'
          ? t('Izin mikrofon ditolak browser. Aktifkan izin mikrofon di pengaturan situs.')
          : t('Mikrofon tidak terdeteksi atau sedang digunakan aplikasi lain.'),
      );
      setIsMicTesting(false);
    }
  }, [isLoopbackEnabled, stopMicTest, liveSettingsRef]);

  const toggleLoopback = useCallback((nextVal?: boolean) => {
    setIsLoopbackEnabled((prev) => {
      const next = typeof nextVal === 'boolean' ? nextVal : !prev;
      if (loopbackGainRef.current && audioContextRef.current) {
        const vol = next
          ? Math.max(0, Math.min(1, (liveSettingsRef.current.outputVolume ?? 100) / 100))
          : 0;
        loopbackGainRef.current.gain.setTargetAtTime(
          vol,
          audioContextRef.current.currentTime,
          0.02,
        );
      }
      return next;
    });
  }, [liveSettingsRef]);

  useEffect(() => {
    if (loopbackGainRef.current && audioContextRef.current && isLoopbackEnabled) {
      const vol = Math.max(0, Math.min(1, (outputVolume ?? 100) / 100));
      loopbackGainRef.current.gain.setTargetAtTime(
        vol,
        audioContextRef.current.currentTime,
        0.02,
      );
    }
  }, [outputVolume, isLoopbackEnabled]);

  useEffect(() => {
    return () => {
      stopMicTest();
    };
  }, [stopMicTest]);

  const updateProcessedSettings = useCallback((next: VoiceSettingsState) => {
    micProcessedRef.current?.updateSettings(next);
  }, []);

  return {
    isMicTesting,
    isLoopbackEnabled,
    micVolumeLevel,
    toggleLoopback,
    startMicTest,
    stopMicTest,
    setIsLoopbackEnabled,
    updateProcessedSettings,
  };
}
