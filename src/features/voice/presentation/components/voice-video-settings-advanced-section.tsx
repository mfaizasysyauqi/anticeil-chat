import { Sparkles } from 'lucide-react';
import { Switch } from '@/shared/ui/switch';
import { FormDropdown } from '@/shared/ui/form-dropdown';
import { useTranslation } from '@/core/i18n/index';
import type { NoiseSuppressionType, VoiceSettingsState } from '@/features/voice/presentation/hooks/use-voice-settings';

export interface VoiceVideoSettingsAdvancedSectionProps {
  settings: VoiceSettingsState;
  updateSetting: <K extends keyof VoiceSettingsState>(key: K, value: VoiceSettingsState[K]) => void;
  videoInputDevices: MediaDeviceInfo[];
}

export function VoiceVideoSettingsAdvancedSection({
  settings,
  updateSetting,
  videoInputDevices,
}: VoiceVideoSettingsAdvancedSectionProps) {
  const { t } = useTranslation();

  return (
    <div id="quick-vv-advanced" className="space-y-4 pt-2 border-t border-border">
      {/* Noise suppression dropdown */}
      <div className="flex items-center justify-between">
        <div>
          <h4 className="text-xs font-bold text-foreground flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-warning-text" />
            <span>{t('Noise Suppression')}</span>
          </h4>
          <p className="text-2xs text-muted-foreground">
            {t('Reduces background noise and keyboard clicks from your microphone. Powered by Krisp Engine.')}
          </p>
        </div>
        <div className="w-44 shrink-0">
          <FormDropdown
            size="sm"
            value={settings.noiseSuppression}
            onChange={(val) => updateSetting('noiseSuppression', val as NoiseSuppressionType)}
            options={[
              { value: 'krisp', label: t('Krisp (AI Isolation)') },
              { value: 'standard', label: t('Standard') },
              { value: 'none', label: t('Off') },
            ]}
          />
        </div>
      </div>

      {/* Echo cancellation toggle */}
      <div className="flex items-center justify-between">
        <div>
          <h4 className="text-xs font-bold text-foreground">{t('Echo Cancellation')}</h4>
          <p className="text-2xs text-muted-foreground">
            {t("Prevents speaker audio feedback loops when you aren't wearing headphones.")}
          </p>
        </div>
        <Switch
          checked={settings.echoCancellation}
          onCheckedChange={(val) => updateSetting('echoCancellation', val)}
        />
      </div>

      {/* Push to talk toggle */}
      <div className="flex items-center justify-between">
        <div>
          <h4 className="text-xs font-bold text-foreground">{t('Push to Talk')}</h4>
          <p className="text-2xs text-muted-foreground">
            {t('Hold a key to transmit your voice instead of automatic voice activation.')}
          </p>
        </div>
        <Switch
          checked={settings.pushToTalk}
          onCheckedChange={(val) => updateSetting('pushToTalk', val)}
        />
      </div>

      {/* Camera Preview Section */}
      <div id="quick-vv-camera" className="pt-3 border-t border-border">
        <FormDropdown
          label={t('Camera')}
          value={settings.cameraDeviceId}
          onChange={(val) => updateSetting('cameraDeviceId', val)}
          options={[
            { value: 'default', label: t('Default Camera (System)') },
            ...videoInputDevices
              .filter((d) => d.deviceId && d.deviceId !== 'default')
              .map((d, i) => ({
                value: d.deviceId,
                label: d.label || `${t('Camera')} ${i + 1}`,
              })),
          ]}
        />
      </div>
    </div>
  );
}
