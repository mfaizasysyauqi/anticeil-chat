import type { VoiceSettingsState } from '@/features/voice/presentation/hooks/voice-settings-storage';
import { resolveEffectiveStreamQuality } from '@/features/billing/lib/plan-entitlements';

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
  const quality = resolveEffectiveStreamQuality(vs.streamResolution || '720p', vs.streamFps || 30);
  const constraints: MediaTrackConstraints = {
    width: { ideal: quality.width },
    height: { ideal: quality.height },
    frameRate: { ideal: quality.fps },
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
  const quality = resolveEffectiveStreamQuality(vs.streamResolution || '1080p', vs.streamFps || 60);
  const videoConstraints: any = {
    cursor: 'always',
    frameRate: { ideal: quality.fps },
  };
  if (quality.resolution !== 'source') {
    videoConstraints.width = { max: quality.width };
    videoConstraints.height = { max: quality.height };
  }
  return {
    video: videoConstraints,
    audio: true,
  };
}
