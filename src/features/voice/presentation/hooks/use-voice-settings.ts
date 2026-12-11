import { useState, useEffect, useCallback, useRef } from 'react';
import {
  DEFAULT_USER_SETTINGS,
  userSettingsApi,
  type VoiceVideoSettings,
} from '@/features/user-settings/data/datasources/user-settings-api';
import {
  STORAGE_KEY_VOICE_SETTINGS,
  loadVoiceSettings,
  normalizeVoiceSettings,
  saveVoiceSettings,
  type VoiceSettingsState,
} from '@/features/voice/presentation/hooks/voice-settings-storage';
import { useMicTest } from '@/features/voice/presentation/hooks/use-mic-test';

export * from '@/features/voice/presentation/hooks/voice-settings-storage';

export function useVoiceSettings() {
  const [settings, setSettingsState] = useState<VoiceSettingsState>(loadVoiceSettings);
  const liveSettingsRef = useRef<VoiceSettingsState>(settings);
  liveSettingsRef.current = settings;

  const [audioInputDevices, setAudioInputDevices] = useState<MediaDeviceInfo[]>([]);
  const [audioOutputDevices, setAudioOutputDevices] = useState<MediaDeviceInfo[]>([]);
  const [videoInputDevices, setVideoInputDevices] = useState<MediaDeviceInfo[]>([]);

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

  const {
    isMicTesting,
    isLoopbackEnabled,
    micVolumeLevel,
    toggleLoopback,
    startMicTest,
    stopMicTest,
    setIsLoopbackEnabled,
    updateProcessedSettings,
  } = useMicTest({ liveSettingsRef, outputVolume: settings.outputVolume });

  const applyPatch = useCallback((patch: Partial<VoiceSettingsState>) => {
    setSettingsState((prev) => {
      const next = normalizeVoiceSettings({ ...prev, ...patch });
      liveSettingsRef.current = next;
      updateProcessedSettings(next);
      saveVoiceSettings(next);
      userSettingsApi
        .updateSettings({ voiceVideo: patch as Partial<VoiceVideoSettings> })
        .catch(() => {});
      return next;
    });
  }, [updateProcessedSettings]);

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
  }, [stopMicTest, setIsLoopbackEnabled]);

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
