import { useState } from 'react';
import { useTranslation } from '@/core/i18n/index';
import { useVoiceSettings } from '@/features/voice/presentation/hooks/use-voice-settings';
import { toast } from 'sonner';
import { playPreviewSound } from '@/features/user-settings/utils/sound-preview';
import {
  VoiceAudioSection,
  VoiceCameraSection,
  VoiceStreamingSection,
  VoiceSoundsSection,
  VoiceSoundboardSection,
  VoiceDiagnosticsSection,
} from '@/features/user-settings/presentation/components/tabs/voice-video/index';

export interface VoiceVideoTabProps {
  onNavigateSection?: (section: string) => void;
}

export function VoiceVideoTab({ onNavigateSection }: VoiceVideoTabProps) {
  const { t } = useTranslation();
  const {
    settings,
    updateSetting,
    updateSettings,
    resetSettings,
    audioInputDevices,
    audioOutputDevices,
    videoInputDevices,
    isMicTesting,
    isLoopbackEnabled,
    toggleLoopback,
    micVolumeLevel,
    startMicTest,
    stopMicTest,
  } = useVoiceSettings();

  const [showMoreSounds, setShowMoreSounds] = useState(false);
  const [isChoosingEntranceSound, setIsChoosingEntranceSound] = useState(false);
  const [showDiagnostics, setShowDiagnostics] = useState(false);
  const [resetSignal, setResetSignal] = useState(0);

  const selectedEntranceServer = settings.entranceServer || 'all';
  const activeEntranceSound =
    selectedEntranceServer === 'all'
      ? settings.entranceSound || 'none'
      : settings.entranceSoundsByColony?.[selectedEntranceServer] ?? 'none';

  const handleSetEntranceSound = (soundId: string) => {
    if (selectedEntranceServer === 'all') {
      updateSetting('entranceSound', soundId);
      return;
    }
    updateSetting('entranceSoundsByColony', {
      ...(settings.entranceSoundsByColony || {}),
      [selectedEntranceServer]: soundId,
    });
  };

  const handleResetAll = () => {
    resetSettings();
    setShowMoreSounds(false);
    setIsChoosingEntranceSound(false);
    setResetSignal((n) => n + 1);
    toast.success(t('Semua pengaturan Voice & Video telah diatur ulang ke default'));
  };

  return (
    <div className="space-y-12">
      {/* 1: Voice / Audio Settings */}
      <VoiceAudioSection
        settings={settings}
        updateSetting={updateSetting}
        audioInputDevices={audioInputDevices}
        audioOutputDevices={audioOutputDevices}
        isMicTesting={isMicTesting}
        isLoopbackEnabled={isLoopbackEnabled}
        toggleLoopback={toggleLoopback}
        micVolumeLevel={micVolumeLevel}
        startMicTest={startMicTest}
        stopMicTest={stopMicTest}
      />

      {/* 2: Video / Camera Settings */}
      <VoiceCameraSection
        settings={settings}
        updateSetting={updateSetting}
        updateSettings={updateSettings}
        videoInputDevices={videoInputDevices}
        resetSignal={resetSignal}
      />

      {/* 3: Streaming Settings */}
      <VoiceStreamingSection settings={settings} updateSetting={updateSetting} />

      {/* 4: Sounds */}
      <VoiceSoundsSection
        t={t}
        soundDeafen={settings.soundDeafen}
        setSoundDeafen={(val) => updateSetting('soundDeafen', val)}
        soundUndeafen={settings.soundUndeafen}
        setSoundUndeafen={(val) => updateSetting('soundUndeafen', val)}
        soundMute={settings.soundMute}
        setSoundMute={(val) => updateSetting('soundMute', val)}
        soundUnmute={settings.soundUnmute}
        setSoundUnmute={(val) => updateSetting('soundUnmute', val)}
        playPreviewSound={(snd) => void playPreviewSound(snd)}
        showMoreSounds={showMoreSounds}
        setShowMoreSounds={setShowMoreSounds}
        moreSoundsState={settings.moreSoundsState}
        setMoreSoundsState={(next) => {
          const resolved =
            typeof next === 'function' ? next(settings.moreSoundsState) : next;
          updateSetting('moreSoundsState', resolved);
        }}
        onNavigateSection={onNavigateSection}
      />

      {/* 5: Soundboard */}
      <VoiceSoundboardSection
        t={t}
        soundboardVolume={settings.soundboardVolume}
        setSoundboardVolume={(val) => updateSetting('soundboardVolume', val)}
        entranceServer={selectedEntranceServer}
        setEntranceServer={(val) => updateSetting('entranceServer', val)}
        entranceSound={activeEntranceSound}
        setEntranceSound={handleSetEntranceSound}
        isChoosingEntranceSound={isChoosingEntranceSound}
        setIsChoosingEntranceSound={setIsChoosingEntranceSound}
        playPreviewSound={(snd) => void playPreviewSound(snd, { isSoundboard: true })}
      />

      {/* 6: Advanced & Diagnostics */}
      <VoiceDiagnosticsSection
        t={t}
        showDiagnostics={showDiagnostics}
        setShowDiagnostics={setShowDiagnostics}
        debugLogging={settings.debugLogging}
        setDebugLogging={(val) => updateSetting('debugLogging', val)}
        audioSubsystem={settings.audioSubsystem}
        setAudioSubsystem={(val) => updateSetting('audioSubsystem', val)}
        webrtcQos={settings.webrtcQos}
        setWebrtcQos={(val) => updateSetting('webrtcQos', val)}
        diagnosticPacketCapture={settings.diagnosticPacketCapture}
        setDiagnosticPacketCapture={(val) => updateSetting('diagnosticPacketCapture', val)}
        onResetAll={handleResetAll}
        settings={settings}
      />
    </div>
  );
}
export default VoiceVideoTab;
