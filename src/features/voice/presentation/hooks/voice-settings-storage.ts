import {
  DEFAULT_MORE_SOUNDS_STATE,
  userSettingsApi,
} from '@/features/user-settings/data/datasources/user-settings-api';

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

export const STORAGE_KEY_VOICE_SETTINGS = 'anticeil_voice_settings_v1';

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
