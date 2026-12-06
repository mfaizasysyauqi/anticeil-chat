import { useState, useEffect, useCallback, useRef } from 'react';
import { toast } from 'sonner';
import { translate as t } from '@/core/i18n';
import {
  DEFAULT_MORE_SOUNDS_STATE,
  DEFAULT_USER_SETTINGS,
  userSettingsApi,
  type VoiceVideoSettings,
} from '@/features/user-settings/api/user-settings-api';
import {
  acquireMicrophoneStream,
  createProcessedAudioStream,
  type ProcessedAudioHandle,
} from '../utils/voice-media-pipeline';

export type InputProfile = 'voice-isolation' | 'studio' | 'custom';
export type NoiseSuppressionType = 'krisp' | 'standard' | 'none';
export type StreamResolutionType = '720p' | '1080p' | '1440p' | '2160p' | 'source';
export type StreamFpsType = 15 | 30 | 60;

export interface VoiceSettingsState {
  inputDeviceId: string;
  outputDeviceId: string;
  inputVolume: number;
  outputVolume: number;
  inputProfile: InputProfile;
  autoSensitivity: boolean;
  sensitivityThreshold: number;
  noiseSuppression: NoiseSuppressionType;
  echoCancellation: boolean;
  automaticGainControl: boolean;
  advancedVoiceActivity: boolean;
  bypassSystemAudio: boolean;
  pushToTalk: boolean;
  pushToTalkKey: string;
  pttReleaseDelay: number;
  cameraDeviceId: string;
  alwaysPreviewVideo: boolean;
  videoBackground: string;
  customVideoBackgroundUrl: string;
  showStreamPreviews: boolean;
  streamResolution: StreamResolutionType;
  streamFps: StreamFpsType;
  streamAttenuation: boolean;
  streamAttenuationStrength: number;
  screenHardwareAccel: boolean;
  openH264: boolean;
  soundDeafen: boolean;
  soundUndeafen: boolean;
  soundMute: boolean;
  soundUnmute: boolean;
  moreSoundsState: Record<string, boolean>;
  soundboardVolume: number;
  entranceServer: string;
  entranceSound: string;
  entranceSoundsByColony: Record<string, string>;
  debugLogging: boolean;
  audioSubsystem: string;
  webrtcQos: boolean;
  diagnosticPacketCapture: boolean;
}

const STORAGE_KEY_VOICE_SETTINGS = 'anticeil_voice_settings_v1';

export const DEFAULT_VOICE_SETTINGS: VoiceSettingsState = {
  inputDeviceId: 'default',
  outputDeviceId: 'default',
  inputVolume: 100,
  outputVolume: 100,
  inputProfile: 'voice-isolation',
  autoSensitivity: true,
  sensitivityThreshold: 50,
  noiseSuppression: 'krisp',
  echoCancellation: true,
  automaticGainControl: true,
  advancedVoiceActivity: true,
  bypassSystemAudio: false,
  pushToTalk: false,
  pushToTalkKey: 'Space',
  pttReleaseDelay: 200,
  cameraDeviceId: 'default',
  alwaysPreviewVideo: false,
  videoBackground: 'none',
  customVideoBackgroundUrl: '',
  showStreamPreviews: true,
  streamResolution: '1080p',
  streamFps: 60,
  streamAttenuation: true,
  streamAttenuationStrength: 75,
  screenHardwareAccel: true,
  openH264: true,
  soundDeafen: true,
  soundUndeafen: true,
  soundMute: true,
  soundUnmute: true,
  moreSoundsState: { ...DEFAULT_MORE_SOUNDS_STATE },
  soundboardVolume: 100,
  entranceServer: 'all',
  entranceSound: 'none',
  entranceSoundsByColony: {},
  debugLogging: false,
  audioSubsystem: 'standard',
  webrtcQos: true,
  diagnosticPacketCapture: false,
};

export function normalizeVoiceSettings(
  raw: Record<string, any> | null | undefined,
): VoiceSettingsState {
  if (!raw || typeof raw !== 'object') {
    return {
      ...DEFAULT_VOICE_SETTINGS,
      moreSoundsState: { ...DEFAULT_MORE_SOUNDS_STATE },
      entranceSoundsByColony: {},
    };
  }
  const merged = { ...DEFAULT_VOICE_SETTINGS, ...raw } as any;
  if (typeof merged.noiseSuppression === 'boolean') {
    merged.noiseSuppression = merged.noiseSuppression ? 'standard' : 'none';
  }
  if (!['krisp', 'standard', 'none'].includes(merged.noiseSuppression)) {
    merged.noiseSuppression = DEFAULT_VOICE_SETTINGS.noiseSuppression;
  }
  if (!['voice-isolation', 'studio', 'custom'].includes(merged.inputProfile)) {
    merged.inputProfile = DEFAULT_VOICE_SETTINGS.inputProfile;
  }
  merged.moreSoundsState = {
    ...DEFAULT_MORE_SOUNDS_STATE,
    ...(raw.moreSoundsState || {}),
  };
  merged.entranceSoundsByColony = {
    ...(raw.entranceSoundsByColony || {}),
  };
  return merged as VoiceSettingsState;
}

export function loadVoiceSettings(): VoiceSettingsState {
  try {
    const raw =
      typeof window !== 'undefined'
        ? localStorage.getItem(STORAGE_KEY_VOICE_SETTINGS)
        : null;
    if (raw) {
      return normalizeVoiceSettings(JSON.parse(raw));
    }
    const cachedUser = userSettingsApi.getCachedSettings();
    if (cachedUser?.voiceVideo) {
      return normalizeVoiceSettings(cachedUser.voiceVideo as any);
    }
    return normalizeVoiceSettings(null);
  } catch {
    return normalizeVoiceSettings(null);
  }
}

export function saveVoiceSettings(
  settings: VoiceSettingsState,
  options?: { isHydration?: boolean },
): void {
  try {
    localStorage.setItem(STORAGE_KEY_VOICE_SETTINGS, JSON.stringify(settings));
    if (options?.isHydration) {
      userSettingsApi.syncVoiceBaseline();
    }
    window.dispatchEvent(
      new CustomEvent('anticeil_voice_settings_changed', { detail: settings }),
    );
  } catch (err) {
    console.error('Failed to save voice settings:', err);
  }
}

export function useVoiceSettings() {
  const [settings, setSettingsState] = useState<VoiceSettingsState>(loadVoiceSettings);
  const liveSettingsRef = useRef<VoiceSettingsState>(settings);
  liveSettingsRef.current = settings;

  const [audioInputDevices, setAudioInputDevices] = useState<MediaDeviceInfo[]>([]);
  const [audioOutputDevices, setAudioOutputDevices] = useState<MediaDeviceInfo[]>([]);
  const [videoInputDevices, setVideoInputDevices] = useState<MediaDeviceInfo[]>([]);
  const [isMicTesting, setIsMicTesting] = useState(false);
  const [isLoopbackEnabled, setIsLoopbackEnabled] = useState(false);
  const [micVolumeLevel, setMicVolumeLevel] = useState(0);

  const audioContextRef = useRef<AudioContext | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const micProcessedRef = useRef<ProcessedAudioHandle | null>(null);
  const loopbackGainRef = useRef<GainNode | null>(null);
  const animFrameRef = useRef<number | null>(null);

  const refreshDevices = useCallback(async (requestPermission = false) => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.enumerateDevices) return;
    try {
      if (requestPermission) {
        try {
          const s = await navigator.mediaDevices.getUserMedia({ audio: true });
          s.getTracks().forEach((t) => t.stop());
        } catch {}
      }

      let devices = await navigator.mediaDevices.enumerateDevices();
      if (
        !requestPermission &&
        devices.some((d) => (d.kind === 'audioinput' || d.kind === 'audiooutput') && !d.label)
      ) {
        try {
          const s = await navigator.mediaDevices.getUserMedia({ audio: true });
          s.getTracks().forEach((t) => t.stop());
          devices = await navigator.mediaDevices.enumerateDevices();
        } catch {}
      }

      let inputs = devices.filter((d) => d.kind === 'audioinput');
      let outputs = devices.filter((d) => d.kind === 'audiooutput');
      const videos = devices.filter((d) => d.kind === 'videoinput');

      if (inputs.length === 0 || inputs.every((d) => !d.label)) {
        inputs = [
          {
            deviceId: 'default',
            kind: 'audioinput',
            label: '',
            groupId: '1',
            toJSON: () => ({}),
          } as MediaDeviceInfo,
        ];
      }

      if (outputs.length === 0 || outputs.every((d) => !d.label)) {
        outputs = [
          {
            deviceId: 'default',
            kind: 'audiooutput',
            label: '',
            groupId: '2',
            toJSON: () => ({}),
          } as MediaDeviceInfo,
        ];
      }

      setAudioInputDevices(inputs);
      setAudioOutputDevices(outputs);
      setVideoInputDevices(videos);
    } catch (e) {
      console.warn('Failed to enumerate media devices:', e);
    }
  }, []);

  useEffect(() => {
    refreshDevices();
    userSettingsApi
      .getSettings()
      .then((s) => {
        if (!s?.voiceVideo) return;
        const merged = normalizeVoiceSettings({
          ...liveSettingsRef.current,
          ...(s.voiceVideo as any),
        });
        setSettingsState(merged);
        saveVoiceSettings(merged, { isHydration: true });
      })
      .catch(() => {});

    const handleDeviceChange = () => refreshDevices(false);
    const handleVoiceChanged = (e: Event) => {
      const detail = (e as CustomEvent<VoiceSettingsState>).detail;
      if (detail) {
        setSettingsState(normalizeVoiceSettings(detail));
      } else {
        setSettingsState(loadVoiceSettings());
      }
    };
    const handleUserSettingsUpdated = (e: Event) => {
      const detail = (e as CustomEvent<any>).detail;
      if (detail?.voiceVideo) {
        const next = normalizeVoiceSettings({
          ...liveSettingsRef.current,
          ...detail.voiceVideo,
        });
        setSettingsState(next);
        try {
          localStorage.setItem(STORAGE_KEY_VOICE_SETTINGS, JSON.stringify(next));
        } catch {}
      }
    };

    navigator.mediaDevices?.addEventListener?.('devicechange', handleDeviceChange);
    window.addEventListener('anticeil_voice_settings_changed', handleVoiceChanged);
    window.addEventListener('anticeil_user_settings_updated', handleUserSettingsUpdated);
    return () => {
      navigator.mediaDevices?.removeEventListener?.('devicechange', handleDeviceChange);
      window.removeEventListener('anticeil_voice_settings_changed', handleVoiceChanged);
      window.removeEventListener('anticeil_user_settings_updated', handleUserSettingsUpdated);
    };
  }, [refreshDevices]);

  const applyPatch = useCallback((patch: Partial<VoiceSettingsState>) => {
    setSettingsState((prev) => {
      const next = normalizeVoiceSettings({ ...prev, ...patch });
      liveSettingsRef.current = next;
      micProcessedRef.current?.updateSettings(next);
      saveVoiceSettings(next);
      userSettingsApi
        .updateSettings({ voiceVideo: patch as Partial<VoiceVideoSettings> })
        .catch(() => {});
      return next;
    });
  }, []);

  const updateSetting = useCallback(
    <K extends keyof VoiceSettingsState>(key: K, value: VoiceSettingsState[K]) => {
      if (key === 'inputProfile') {
        if (value === 'voice-isolation') {
          applyPatch({
            inputProfile: 'voice-isolation',
            noiseSuppression: 'krisp',
            echoCancellation: true,
            automaticGainControl: true,
            bypassSystemAudio: false,
          });
          return;
        }
        if (value === 'studio') {
          applyPatch({
            inputProfile: 'studio',
            noiseSuppression: 'none',
            echoCancellation: false,
            automaticGainControl: false,
            bypassSystemAudio: true,
          });
          return;
        }
      }

      if (
        (key === 'noiseSuppression' ||
          key === 'echoCancellation' ||
          key === 'automaticGainControl' ||
          key === 'bypassSystemAudio') &&
        liveSettingsRef.current.inputProfile !== 'custom'
      ) {
        applyPatch({ [key]: value, inputProfile: 'custom' } as Partial<VoiceSettingsState>);
        return;
      }

      applyPatch({ [key]: value } as Partial<VoiceSettingsState>);
    },
    [applyPatch],
  );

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
  }, [isLoopbackEnabled, stopMicTest]);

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
  }, []);

  useEffect(() => {
    if (loopbackGainRef.current && audioContextRef.current && isLoopbackEnabled) {
      const vol = Math.max(0, Math.min(1, (settings.outputVolume ?? 100) / 100));
      loopbackGainRef.current.gain.setTargetAtTime(
        vol,
        audioContextRef.current.currentTime,
        0.02,
      );
    }
  }, [settings.outputVolume, isLoopbackEnabled]);

  useEffect(() => {
    return () => {
      stopMicTest();
    };
  }, [stopMicTest]);

  const resetSettings = useCallback(() => {
    stopMicTest();
    setIsLoopbackEnabled(false);
    const resetState = normalizeVoiceSettings(DEFAULT_USER_SETTINGS.voiceVideo as any);
    setSettingsState(resetState);
    liveSettingsRef.current = resetState;
    saveVoiceSettings(resetState);
    userSettingsApi
      .updateSettings({ voiceVideo: resetState as Partial<VoiceVideoSettings> })
      .catch(() => {});
  }, [stopMicTest]);

  return {
    settings,
    updateSetting,
    updateSettings: applyPatch,
    resetSettings,
    audioInputDevices,
    audioOutputDevices,
    videoInputDevices,
    refreshDevices,
    isMicTesting,
    isLoopbackEnabled,
    toggleLoopback,
    micVolumeLevel,
    startMicTest,
    stopMicTest,
  };
}
