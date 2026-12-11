import { FormDropdown } from '@/shared/ui/form-dropdown';
import { Switch } from '@/shared/ui/switch';
import { useTranslation } from '@/core/i18n/index';
import type {
  NoiseSuppressionType,
  VoiceSettingsState,
} from '@/features/voice/presentation/hooks/use-voice-settings';

interface VoiceAudioProcessingProps {
  settings: VoiceSettingsState;
  updateSetting: <K extends keyof VoiceSettingsState>(key: K, val: VoiceSettingsState[K]) => void;
}

export function VoiceAudioProcessing({
  settings,
  updateSetting,
}: VoiceAudioProcessingProps) {
  const { t } = useTranslation();

  return (
    <>
      {/* Noise Suppression (Krisp) */}
      <div className="flex items-center justify-between gap-4 p-4 rounded-xl border border-border/70 bg-card">
        <div>
          <div className="text-xs font-bold text-foreground">
            {t('Noise Suppression')}
          </div>
          <div className="text-2xs text-muted-foreground mt-0.5">
            {t('Reduces background noise from your mic. Powered by')}{' '}
            <span className="text-primary font-semibold">Krisp</span>.
          </div>
          <div className="mt-1 font-black text-sm tracking-tight text-foreground lowercase flex items-center gap-1">
            krisp
          </div>
        </div>
        <div className="w-44 shrink-0">
          <FormDropdown
            size="sm"
            value={settings.noiseSuppression}
            onChange={(val) =>
              updateSetting('noiseSuppression', val as NoiseSuppressionType)
            }
            options={[
              { value: 'krisp', label: t('Krisp') },
              { value: 'standard', label: t('Standard') },
              { value: 'none', label: t('Off') },
            ]}
          />
        </div>
      </div>

      {/* Echo Cancellation */}
      <div className="flex items-center justify-between gap-4 py-2 border-b border-border/50">
        <div>
          <div className="text-xs font-bold text-foreground">
            {t('Echo Cancellation')}
          </div>
          <div className="text-2xs text-muted-foreground">
            {t('Mencegah feedback suara dari speaker masuk kembali ke mikrofon Anda.')}
          </div>
        </div>
        <Switch
          checked={settings.echoCancellation}
          onCheckedChange={(val) => updateSetting('echoCancellation', val)}
        />
      </div>
    </>
  );
}
