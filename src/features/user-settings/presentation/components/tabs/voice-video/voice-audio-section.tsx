import { useTranslation } from '@/core/i18n/index';
import type { VoiceSettingsState } from '@/features/voice/presentation/hooks/use-voice-settings';
import { VoiceAudioDevices } from '@/features/user-settings/presentation/components/tabs/voice-video/voice-audio-devices';
import { VoiceAudioMicTest } from '@/features/user-settings/presentation/components/tabs/voice-video/voice-audio-mic-test';
import { VoiceAudioInputProfile } from '@/features/user-settings/presentation/components/tabs/voice-video/voice-audio-input-profile';
import { VoiceAudioSensitivity } from '@/features/user-settings/presentation/components/tabs/voice-video/voice-audio-sensitivity';
import { VoiceAudioProcessing } from '@/features/user-settings/presentation/components/tabs/voice-video/voice-audio-processing';
import { VoiceAudioPtt } from '@/features/user-settings/presentation/components/tabs/voice-video/voice-audio-ptt';
import { VoiceAudioAdvanced } from '@/features/user-settings/presentation/components/tabs/voice-video/voice-audio-advanced';

export interface VoiceAudioSectionProps {
  settings: VoiceSettingsState;
  updateSetting: <K extends keyof VoiceSettingsState>(key: K, val: VoiceSettingsState[K]) => void;
  audioInputDevices: MediaDeviceInfo[];
  audioOutputDevices: MediaDeviceInfo[];
  isMicTesting: boolean;
  isLoopbackEnabled?: boolean;
  toggleLoopback?: () => void;
  micVolumeLevel: number;
  startMicTest: () => void;
  stopMicTest: () => void;
}

export function VoiceAudioSection({
  settings,
  updateSetting,
  audioInputDevices,
  audioOutputDevices,
  isMicTesting,
  isLoopbackEnabled = false,
  toggleLoopback,
  micVolumeLevel,
  startMicTest,
  stopMicTest,
}: VoiceAudioSectionProps) {
  const { t } = useTranslation();

  return (
    <div id="voice-voice" className="scroll-mt-6 space-y-6">
      <div>
        <h2 className="text-xl font-bold text-foreground">{t('Voice')}</h2>
      </div>

      <VoiceAudioDevices
        settings={settings}
        updateSetting={updateSetting}
        audioInputDevices={audioInputDevices}
        audioOutputDevices={audioOutputDevices}
      />

      <VoiceAudioMicTest
        isMicTesting={isMicTesting}
        isLoopbackEnabled={isLoopbackEnabled}
        toggleLoopback={toggleLoopback}
        micVolumeLevel={micVolumeLevel}
        startMicTest={startMicTest}
        stopMicTest={stopMicTest}
      />

      <div className="h-px bg-border/60 my-6" />

      <VoiceAudioInputProfile settings={settings} updateSetting={updateSetting} />

      <VoiceAudioSensitivity
        settings={settings}
        updateSetting={updateSetting}
        isMicTesting={isMicTesting}
        micVolumeLevel={micVolumeLevel}
      />

      <VoiceAudioProcessing settings={settings} updateSetting={updateSetting} />

      <VoiceAudioPtt settings={settings} updateSetting={updateSetting} />

      <VoiceAudioAdvanced settings={settings} updateSetting={updateSetting} />
    </div>
  );
}
