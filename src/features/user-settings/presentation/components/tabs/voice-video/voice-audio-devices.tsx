import React from 'react';
import { FormDropdown } from '@/shared/ui/form-dropdown';
import { useTranslation } from '@/core/i18n/index';
import type { VoiceSettingsState } from '@/features/voice/presentation/hooks/use-voice-settings';

interface VoiceAudioDevicesProps {
  settings: VoiceSettingsState;
  updateSetting: <K extends keyof VoiceSettingsState>(key: K, val: VoiceSettingsState[K]) => void;
  audioInputDevices: MediaDeviceInfo[];
  audioOutputDevices: MediaDeviceInfo[];
}

export function VoiceAudioDevices({
  settings,
  updateSetting,
  audioInputDevices,
  audioOutputDevices,
}: VoiceAudioDevicesProps) {
  const { t } = useTranslation();

  const inputOptions = React.useMemo(() => {
    const filtered = audioInputDevices.filter(
      (d) => d.deviceId && d.deviceId !== 'default',
    );
    return [
      { value: 'default', label: t('Default Microphone (System)') },
      ...filtered.map((d, idx) => ({
        value: d.deviceId,
        label:
          d.label ||
          `${t('Microphone')} ${idx + 1} (${d.deviceId.slice(0, 5)})`,
      })),
    ];
  }, [audioInputDevices, t]);

  const outputOptions = React.useMemo(() => {
    const filtered = audioOutputDevices.filter(
      (d) => d.deviceId && d.deviceId !== 'default',
    );
    return [
      { value: 'default', label: t('Default Speaker (System)') },
      ...filtered.map((d, idx) => ({
        value: d.deviceId,
        label:
          d.label ||
          `${t('Output Speaker')} ${idx + 1} (${d.deviceId.slice(0, 5)})`,
      })),
    ];
  }, [audioOutputDevices, t]);

  return (
    <>
      {/* Input & Output Devices */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <FormDropdown
            label={t('Microphone')}
            value={settings.inputDeviceId}
            onChange={(val) => updateSetting('inputDeviceId', val)}
            options={inputOptions}
          />
        </div>

        <div>
          <FormDropdown
            label={t('Output Speaker')}
            value={settings.outputDeviceId}
            onChange={(val) => updateSetting('outputDeviceId', val)}
            options={outputOptions}
          />
        </div>
      </div>

      {/* Volume Sliders */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-foreground">
              {t('Microphone Volume')}
            </span>
            <span className="text-2xs text-muted-foreground font-mono">
              {settings.inputVolume}%
            </span>
          </div>
          <input
            type="range"
            min="0"
            max="100"
            value={settings.inputVolume}
            onChange={(e) => updateSetting('inputVolume', Number(e.target.value))}
            className="w-full h-2 bg-muted/60 rounded-lg appearance-none cursor-pointer accent-primary"
          />
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-foreground">
              {t('Speaker Volume')}
            </span>
            <span className="text-2xs text-muted-foreground font-mono">
              {settings.outputVolume}%
            </span>
          </div>
          <input
            type="range"
            min="0"
            max="100"
            value={settings.outputVolume}
            onChange={(e) => updateSetting('outputVolume', Number(e.target.value))}
            className="w-full h-2 bg-muted/60 rounded-lg appearance-none cursor-pointer accent-primary"
          />
        </div>
      </div>
    </>
  );
}
