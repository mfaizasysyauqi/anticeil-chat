import { Switch } from '@/shared/ui/switch';
import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import type { VoiceSettingsState } from '@/features/voice/presentation/hooks/use-voice-settings';

interface VoiceAudioSensitivityProps {
  settings: VoiceSettingsState;
  updateSetting: <K extends keyof VoiceSettingsState>(key: K, val: VoiceSettingsState[K]) => void;
  isMicTesting: boolean;
  micVolumeLevel: number;
}

export function VoiceAudioSensitivity({
  settings,
  updateSetting,
  isMicTesting,
  micVolumeLevel,
}: VoiceAudioSensitivityProps) {
  const { t } = useTranslation();

  return (
    <div className="space-y-3 pt-2">
      <div className="flex items-center justify-between gap-4">
        <div>
          <div className="text-xs font-bold text-foreground">
            {t('Automatically Adjust Input Sensitivity')}
          </div>
          <div className="text-2xs text-muted-foreground mt-0.5 max-w-xl leading-relaxed">
            {t(
              'Controls how much sound Anticeil transmits from your mic. Speak to test your mic — if the meter is filled, Anticeil is transmitting your beautiful voice.',
            )}
          </div>
        </div>
        <Switch
          checked={settings.autoSensitivity}
          onCheckedChange={(val) => updateSetting('autoSensitivity', val)}
        />
      </div>

      {/* Live Level Meter with Threshold Marker */}
      <div className="relative w-full h-3 bg-card rounded-full overflow-hidden border border-border/60">
        <div
          className="h-full bg-linear-to-r from-success via-accent-teal to-primary transition-all duration-75"
          style={{
            width: `${isMicTesting ? Math.min(100, micVolumeLevel) : 0}%`,
          }}
        />
        <div
          className="absolute top-0 bottom-0 w-1 bg-foreground shadow-sm"
          style={{ left: `${settings.sensitivityThreshold ?? 50}%` }}
        />
      </div>

      <div
        className={cn(
          'space-y-1.5 transition-opacity',
          settings.autoSensitivity && 'opacity-50 pointer-events-none',
        )}
      >
        <div className="flex items-center justify-between text-2xs">
          <span className="font-semibold text-muted-foreground">
            {t('Input Sensitivity Threshold')}
          </span>
          <span className="font-mono text-muted-foreground">
            {settings.sensitivityThreshold ?? 50}%
          </span>
        </div>
        <input
          type="range"
          min="0"
          max="100"
          disabled={settings.autoSensitivity}
          value={settings.sensitivityThreshold ?? 50}
          onChange={(e) =>
            updateSetting('sensitivityThreshold', Number(e.target.value))
          }
          className="w-full h-1.5 bg-muted/60 rounded-lg appearance-none cursor-pointer accent-primary"
        />
      </div>
    </div>
  );
}
