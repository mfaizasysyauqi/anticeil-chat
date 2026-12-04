import type { VoiceSettingsState } from '../hooks/use-voice-settings';
import { resolveCssVarHex } from '@/lib/color-utils';

export interface VideoBackgroundPreset {
  id: string;
  labelKey: string;
  grad?: string;
  colors?: [string, string, string];
  isVideo?: boolean;
  isNew?: boolean;
  icon?: string;
}

export const VIDEO_BACKGROUND_PRESETS: VideoBackgroundPreset[] = [
  { id: 'none', labelKey: 'None', icon: '⊘' },
  {
    id: 'blur',
    labelKey: 'Blur',
    grad: 'from-muted via-card to-surface-elevated',
    icon: '👤',
  },
  {
    id: 'custom',
    labelKey: 'Custom',
    grad: 'from-accent-purple via-accent-indigo to-primary',
    icon: '🖼️+',
  },
  {
    id: 'lilac-nebula',
    labelKey: 'Lilac Planet',
    isVideo: true,
    grad: 'from-violet-900 via-purple-700 to-indigo-800',
    colors: ['#4c1d95', '#7e22ce', '#3730a3'],
  },
  {
    id: 'cosmic-world',
    labelKey: 'Cosmic World',
    isNew: true,
    isVideo: true,
    grad: 'from-indigo-950 via-purple-900 to-pink-900',
    colors: ['#1e1b4b', '#581c87', '#831843'],
  },
  {
    id: 'hacker-terminal',
    labelKey: 'Hacker Grid',
    isVideo: true,
    grad: 'from-emerald-950 via-green-900 to-teal-950',
    colors: ['#022c22', '#14532d', '#042f2e'],
  },
  {
    id: 'lofi-room',
    labelKey: 'Lofi Room',
    isVideo: true,
    grad: 'from-blue-950 via-indigo-950 to-slate-900',
    colors: ['#172554', '#1e1b4b', '#0f172a'],
  },
  {
    id: 'neon-cityscape',
    labelKey: 'Neon Skyline',
    isVideo: true,
    grad: 'from-purple-950 via-fuchsia-900 to-indigo-950',
    colors: ['#3b0764', '#701a75', '#1e1b4b'],
  },
  {
    id: 'sunny-cafe',
    labelKey: 'Sunny Cafe',
    grad: 'from-amber-700 via-orange-800 to-yellow-900',
    colors: ['#b45309', '#9a3412', '#713f12'],
  },
  {
    id: 'tropical-beach',
    labelKey: 'Tropical Beach',
    grad: 'from-cyan-800 via-teal-700 to-blue-900',
    colors: ['#155e75', '#0f766e', '#1e3a8a'],
  },
  {
    id: 'synthwave',
    labelKey: 'Retro Wave',
    grad: 'from-pink-900 via-purple-900 to-indigo-950',
    colors: ['#831843', '#581c87', '#1e1b4b'],
  },
];

export function buildAudioCaptureConstraints(
  vs: Partial<VoiceSettingsState>,
  useIdealDevice = true,
): MediaTrackConstraints {
  const isRawBypass = Boolean(vs.bypassSystemAudio) || vs.inputProfile === 'studio';
  const constraints: MediaTrackConstraints = {
    echoCancellation: isRawBypass ? false : (vs.echoCancellation ?? true),
    noiseSuppression: isRawBypass ? false : (vs.noiseSuppression !== 'none'),
    autoGainControl: isRawBypass ? false : (vs.automaticGainControl ?? true),
  };

  if (vs.inputDeviceId && vs.inputDeviceId !== 'default' && !vs.inputDeviceId.startsWith('hw-')) {
    constraints.deviceId = useIdealDevice
      ? { ideal: vs.inputDeviceId }
      : { exact: vs.inputDeviceId };
  }
  return constraints;
}

export async function acquireMicrophoneStream(
  vs: Partial<VoiceSettingsState>,
): Promise<MediaStream> {
  try {
    return await navigator.mediaDevices.getUserMedia({
      video: false,
      audio: buildAudioCaptureConstraints(vs, false),
    });
  } catch (err: any) {
    if (
      err?.name === 'OverconstrainedError' ||
      err?.name === 'NotFoundError' ||
      (vs.inputDeviceId && vs.inputDeviceId !== 'default')
    ) {
      return navigator.mediaDevices.getUserMedia({
        video: false,
        audio: buildAudioCaptureConstraints({ ...vs, inputDeviceId: 'default' }, true),
      });
    }
    throw err;
  }
}

export function buildVideoCaptureConstraints(
  vs: Partial<VoiceSettingsState>,
  useIdealDevice = true,
): MediaTrackConstraints {
  const res = vs.streamResolution || '720p';
  const width = res === '1440p' ? 2560 : res === '1080p' ? 1920 : 1280;
  const height = res === '1440p' ? 1440 : res === '1080p' ? 1080 : 720;
  const constraints: MediaTrackConstraints = {
    width: { ideal: width },
    height: { ideal: height },
    frameRate: { ideal: vs.streamFps === 15 ? 15 : vs.streamFps === 60 ? 60 : 30 },
  };
  if (vs.cameraDeviceId && vs.cameraDeviceId !== 'default') {
    constraints.deviceId = useIdealDevice
      ? { ideal: vs.cameraDeviceId }
      : { exact: vs.cameraDeviceId };
  }
  return constraints;
}

export async function acquireCameraStream(
  vs: Partial<VoiceSettingsState>,
): Promise<MediaStream> {
  try {
    return await navigator.mediaDevices.getUserMedia({
      video: buildVideoCaptureConstraints(vs, false),
    });
  } catch (err: any) {
    if (
      err?.name === 'OverconstrainedError' ||
      err?.name === 'NotFoundError' ||
      (vs.cameraDeviceId && vs.cameraDeviceId !== 'default')
    ) {
      return navigator.mediaDevices.getUserMedia({
        video: buildVideoCaptureConstraints({ ...vs, cameraDeviceId: 'default' }, true),
      });
    }
    throw err;
  }
}

export function buildDisplayCaptureConstraints(
  vs: Partial<VoiceSettingsState>,
): DisplayMediaStreamOptions {
  const res = vs.streamResolution || '1080p';
  const fps = vs.streamFps || 60;
  const videoConstraints: any = {
    cursor: 'always',
    frameRate: { ideal: fps },
  };
  if (res === '720p') {
    videoConstraints.width = { max: 1280 };
    videoConstraints.height = { max: 720 };
  } else if (res === '1080p') {
    videoConstraints.width = { max: 1920 };
    videoConstraints.height = { max: 1080 };
  } else if (res === '1440p') {
    videoConstraints.width = { max: 2560 };
    videoConstraints.height = { max: 1440 };
  }
  return {
    video: videoConstraints,
    audio: true,
  };
}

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

export interface VideoBackgroundHandle {
  stream: MediaStream;
  updateBackground: (bgId: string, customUrl?: string) => void;
  cleanup: () => void;
}

/**
 * Renders live camera tracks through a canvas compositor supporting blur,
 * themed studio backdrops, and uploaded custom background images.
 */
export function createVideoBackgroundStream(
  rawStream: MediaStream,
  initialBgId: string,
  customUrl?: string,
): VideoBackgroundHandle {
  let currentBg = initialBgId || 'none';
  let currentCustomUrl = customUrl || '';

  if (typeof document === 'undefined' || rawStream.getVideoTracks().length === 0) {
    return {
      stream: rawStream,
      updateBackground: () => {},
      cleanup: () => {},
    };
  }

  const videoEl = document.createElement('video');
  videoEl.srcObject = rawStream;
  videoEl.muted = true;
  videoEl.playsInline = true;
  videoEl.play().catch(() => {});

  const canvas = document.createElement('canvas');
  canvas.width = 1280;
  canvas.height = 720;
  const ctx = canvas.getContext('2d');

  let bgImage: HTMLImageElement | null = null;
  const loadCustomImage = (url: string) => {
    if (!url) {
      bgImage = null;
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      bgImage = img;
    };
    img.src = url;
  };
  if (currentCustomUrl) loadCustomImage(currentCustomUrl);

  let rafId = 0;
  let stopped = false;

  const drawFrame = () => {
    if (stopped || !ctx) return;
    if (videoEl.readyState >= 2) {
      const w = videoEl.videoWidth || 1280;
      const h = videoEl.videoHeight || 720;
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }

      if (currentBg === 'none') {
        ctx.filter = 'none';
        ctx.drawImage(videoEl, 0, 0, w, h);
      } else {
        // 1. Background layer (blurred frame or themed gradient/image)
        if (currentBg === 'blur') {
          ctx.filter = 'blur(18px) brightness(0.85)';
          ctx.drawImage(videoEl, 0, 0, w, h);
          ctx.filter = 'none';
        } else if (currentBg === 'custom' && bgImage) {
          ctx.filter = 'none';
          ctx.drawImage(bgImage, 0, 0, w, h);
        } else {
          const preset = VIDEO_BACKGROUND_PRESETS.find((p) => p.id === currentBg);
          const colors = preset?.colors || [
            resolveCssVarHex('--accent-indigo', '#1e1b4b'),
            resolveCssVarHex('--primary', '#312e81'),
            resolveCssVarHex('--background', '#0f172a'),
          ];
          const grad = ctx.createLinearGradient(0, 0, w, h);
          grad.addColorStop(0, colors[0]);
          grad.addColorStop(0.5, colors[1]);
          grad.addColorStop(1, colors[2]);
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, w, h);
        }

        // 2. Soft portrait spotlight composite of live subject frame
        ctx.save();
        ctx.beginPath();
        ctx.ellipse(w / 2, h * 0.54, w * 0.34, h * 0.44, 0, 0, Math.PI * 2);
        ctx.clip();
        ctx.filter = 'none';
        ctx.drawImage(videoEl, 0, 0, w, h);
        ctx.restore();
      }
    }
    rafId = requestAnimationFrame(drawFrame);
  };

  rafId = requestAnimationFrame(drawFrame);

  const canvasStream = canvas.captureStream(30);
  const combinedStream = new MediaStream([
    ...canvasStream.getVideoTracks(),
    ...rawStream.getAudioTracks(),
  ]);

  return {
    stream: combinedStream,
    updateBackground: (nextBgId: string, nextCustomUrl?: string) => {
      currentBg = nextBgId || 'none';
      if (nextCustomUrl !== undefined && nextCustomUrl !== currentCustomUrl) {
        currentCustomUrl = nextCustomUrl;
        loadCustomImage(currentCustomUrl);
      }
    },
    cleanup: () => {
      stopped = true;
      if (rafId) cancelAnimationFrame(rafId);
      canvasStream.getTracks().forEach((t) => t.stop());
      videoEl.srcObject = null;
    },
  };
}
