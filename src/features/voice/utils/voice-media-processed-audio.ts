import type { VoiceSettingsState } from '@/features/voice/presentation/hooks/voice-settings-storage';

export interface ProcessedAudioHandle {
  stream: MediaStream;
  updateSettings: (next: Partial<VoiceSettingsState>) => void;
  cleanup: () => void;
}

/**
 * Applies live microphone gain (inputVolume) and optional Krisp-mode
 * high-pass vocal clarity filtering via Web Audio API.
 */
export function createProcessedAudioStream(
  rawStream: MediaStream,
  initialSettings: Partial<VoiceSettingsState>,
): ProcessedAudioHandle {
  if (typeof window === 'undefined') {
    return {
      stream: rawStream,
      updateSettings: () => {},
      cleanup: () => {},
    };
  }

  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) {
      return { stream: rawStream, updateSettings: () => {}, cleanup: () => {} };
    }

    const ctx = new AudioCtx();
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    const source = ctx.createMediaStreamSource(rawStream);
    const highpass = ctx.createBiquadFilter();
    highpass.type = 'highpass';

    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -24;
    compressor.ratio.value = 3;

    const gainNode = ctx.createGain();
    const dest = ctx.createMediaStreamDestination();

    const applyParams = (vs: Partial<VoiceSettingsState>) => {
      const vol = typeof vs.inputVolume === 'number' ? vs.inputVolume : 100;
      gainNode.gain.setTargetAtTime(Math.max(0, Math.min(2, vol / 100)), ctx.currentTime, 0.02);
      const isKrisp = vs.noiseSuppression === 'krisp' && !vs.bypassSystemAudio && vs.inputProfile !== 'studio';
      highpass.frequency.setTargetAtTime(isKrisp ? 95 : 10, ctx.currentTime, 0.02);
    };

    applyParams(initialSettings);

    source.connect(highpass);
    highpass.connect(compressor);
    compressor.connect(gainNode);
    gainNode.connect(dest);

    const processedStream = new MediaStream([
      ...dest.stream.getAudioTracks(),
      ...rawStream.getVideoTracks(),
    ]);

    return {
      stream: processedStream,
      updateSettings: applyParams,
      cleanup: () => {
        try {
          source.disconnect();
          highpass.disconnect();
          compressor.disconnect();
          gainNode.disconnect();
          dest.stream.getTracks().forEach((t) => t.stop());
          ctx.close().catch(() => {});
        } catch {}
      },
    };
  } catch {
    return { stream: rawStream, updateSettings: () => {}, cleanup: () => {} };
  }
}
