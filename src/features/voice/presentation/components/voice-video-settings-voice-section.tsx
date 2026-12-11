import { Button } from '@/shared/ui/button';
import { FormDropdown } from '@/shared/ui/form-dropdown';
import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import type { VoiceSettingsState } from '@/features/voice/presentation/hooks/use-voice-settings';

export interface VoiceVideoSettingsVoiceSectionProps {
  settings: VoiceSettingsState;
  updateSetting: <K extends keyof VoiceSettingsState>(key: K, value: VoiceSettingsState[K]) => void;
  audioInputDevices: MediaDeviceInfo[];
  audioOutputDevices: MediaDeviceInfo[];
  isMicTesting: boolean;
  micVolumeLevel: number;
  startMicTest: () => void;
  stopMicTest: () => void;
}

export function VoiceVideoSettingsVoiceSection({
  settings,
  updateSetting,
  audioInputDevices,
  audioOutputDevices,
  isMicTesting,
  micVolumeLevel,
  startMicTest,
  stopMicTest,
}: VoiceVideoSettingsVoiceSectionProps) {
  const { t } = useTranslation();

  return (
    <>
      {/* Section: Device Dropdowns */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Input Device (Microphone) */}
        <div className="space-y-2">
          <FormDropdown
            label={t('Microphone')}
            value={settings.inputDeviceId}
            onChange={(val) => updateSetting('inputDeviceId', val)}
            options={[
              { value: 'default', label: t('Default Microphone (System)') },
              ...audioInputDevices
                .filter((d) => d.deviceId && d.deviceId !== 'default')
                .map((d, i) => ({
                  value: d.deviceId,
                  label: d.label || `${t('Microphone')} ${i + 1}`,
                })),
            ]}
          />

          {/* Input Volume */}
          <div className="pt-2 space-y-1.5">
            <div className="flex justify-between text-xs text-muted-foreground">
              <span className="font-semibold text-foreground">{t('Microphone Volume')}</span>
              <span className="font-mono">{settings.inputVolume}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="100"
              value={settings.inputVolume}
              onChange={(e) => updateSetting('inputVolume', Number(e.target.value))}
              className="w-full h-1.5 bg-secondary rounded-lg appearance-none cursor-pointer accent-primary"
            />
          </div>
        </div>

        {/* Output Device (Speaker) */}
        <div className="space-y-2">
          <FormDropdown
            label={t('Output Speaker')}
            value={settings.outputDeviceId}
            onChange={(val) => updateSetting('outputDeviceId', val)}
            options={[
              { value: 'default', label: t('Default Speaker (System)') },
              ...audioOutputDevices
                .filter((d) => d.deviceId && d.deviceId !== 'default')
                .map((d, i) => ({
                  value: d.deviceId,
                  label: d.label || `${t('Output Speaker')} ${i + 1}`,
                })),
            ]}
          />

          {/* Output Volume */}
          <div className="pt-2 space-y-1.5">
            <div className="flex justify-between text-xs text-muted-foreground">
              <span className="font-semibold text-foreground">{t('Speaker Volume')}</span>
              <span className="font-mono">{settings.outputVolume}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="100"
              value={settings.outputVolume}
              onChange={(e) => updateSetting('outputVolume', Number(e.target.value))}
              className="w-full h-1.5 bg-secondary rounded-lg appearance-none cursor-pointer accent-primary"
            />
          </div>
        </div>
      </div>

      {/* Real Mic Test Bar */}
      <div className="p-4 bg-card rounded-xl border border-border space-y-3 shadow-xs">
        <div className="flex items-center justify-between">
          <div>
            <h4 className="text-xs font-bold text-foreground">{t('Mic Test')}</h4>
            <p className="text-2xs text-muted-foreground">
              {t('Having mic issues? Test your microphone directly in real-time.')}
            </p>
          </div>
          <Button
            type="button"
            size="sm"
            onClick={isMicTesting ? stopMicTest : startMicTest}
            className={cn(
              "font-bold text-xs h-8 px-4 cursor-pointer transition-colors shadow-xs",
              isMicTesting
                ? "bg-destructive hover:bg-destructive/90 text-destructive-foreground"
                : "bg-primary hover:bg-primary/90 text-primary-foreground"
            )}
          >
            {isMicTesting ? t('Stop Testing') : t('Mic Test')}
          </Button>
        </div>

        {/* Level indicator meter */}
        <div className="flex items-center gap-1 h-3.5 bg-muted p-1 rounded-md border border-border overflow-hidden">
          {Array.from({ length: 48 }).map((_, idx) => {
            const threshold = (idx / 48) * 100;
            const isLit = isMicTesting && micVolumeLevel >= threshold;
            return (
              <div
                key={idx}
                className={cn(
                  "flex-1 h-full rounded-2xs transition-colors duration-75",
                  isLit
                    ? idx > 36
                      ? "bg-destructive"
                      : idx > 24
                      ? "bg-warning"
                      : "bg-success"
                    : "bg-muted-foreground/20"
                )}
              />
            );
          })}
        </div>
      </div>

      {/* Input Profile (Voice Isolation, Studio, Custom) */}
      <div className="space-y-3">
        <label className="text-2xs font-bold uppercase tracking-wider text-muted-foreground">
          {t('Input Profile')}
        </label>
        <div className="space-y-2">
          <div
            onClick={() => updateSetting('inputProfile', 'voice-isolation')}
            className={cn(
              "p-3 rounded-xl border transition-all cursor-pointer flex items-start justify-between",
              settings.inputProfile === 'voice-isolation'
                ? "bg-primary/10 border-primary"
                : "bg-card border-border hover:border-border/80"
            )}
          >
            <div>
              <div className="text-xs font-bold text-foreground">{t('Voice Isolation')}</div>
              <div className="text-2xs text-muted-foreground">
                {t('Just your beautiful voice: let Anticeil cut through background noise.')}
              </div>
            </div>
            <div className={cn(
              "size-4 rounded-full border flex items-center justify-center shrink-0 ml-3 mt-0.5",
              settings.inputProfile === 'voice-isolation' ? "border-primary bg-primary" : "border-muted-foreground/40"
            )}>
              {settings.inputProfile === 'voice-isolation' && <div className="size-1.5 rounded-full bg-primary-foreground" />}
            </div>
          </div>

          <div
            onClick={() => updateSetting('inputProfile', 'studio')}
            className={cn(
              "p-3 rounded-xl border transition-all cursor-pointer flex items-start justify-between",
              settings.inputProfile === 'studio'
                ? "bg-primary/10 border-primary"
                : "bg-card border-border hover:border-border/80"
            )}
          >
            <div>
              <div className="text-xs font-bold text-foreground">{t('Studio')}</div>
              <div className="text-2xs text-muted-foreground">
                {t('Pure audio: open mic with lossless processing for podcasts & instruments.')}
              </div>
            </div>
            <div className={cn(
              "size-4 rounded-full border flex items-center justify-center shrink-0 ml-3 mt-0.5",
              settings.inputProfile === 'studio' ? "border-primary bg-primary" : "border-muted-foreground/40"
            )}>
              {settings.inputProfile === 'studio' && <div className="size-1.5 rounded-full bg-primary-foreground" />}
            </div>
          </div>

          <div
            onClick={() => updateSetting('inputProfile', 'custom')}
            className={cn(
              "p-3 rounded-xl border transition-all cursor-pointer flex items-start justify-between",
              settings.inputProfile === 'custom'
                ? "bg-primary/10 border-primary"
                : "bg-card border-border hover:border-border/80"
            )}
          >
            <div>
              <div className="text-xs font-bold text-foreground">{t('Custom')}</div>
              <div className="text-2xs text-muted-foreground">
                {t('Advanced mode: give me all the sliders, sensitivity dials, and toggles.')}
              </div>
            </div>
            <div className={cn(
              "size-4 rounded-full border flex items-center justify-center shrink-0 ml-3 mt-0.5",
              settings.inputProfile === 'custom' ? "border-primary bg-primary" : "border-muted-foreground/40"
            )}>
              {settings.inputProfile === 'custom' && <div className="size-1.5 rounded-full bg-primary-foreground" />}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
