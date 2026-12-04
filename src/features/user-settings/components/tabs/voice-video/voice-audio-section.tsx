import React, { useState, useEffect } from 'react';
import { ChevronDown, Headphones, Keyboard } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { FormDropdown } from '@/components/ui/form-dropdown';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';
import { useTranslation } from '@/core/i18n';
import type {
  InputProfile,
  NoiseSuppressionType,
  VoiceSettingsState,
} from '@/features/voice/hooks/use-voice-settings';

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

const formatKeyLabel = (code: string) => {
  if (!code) return 'Space';
  if (code === 'Space' || code === ' ') return 'Space';
  return code.replace(/^Key/, '').replace(/^Digit/, '');
};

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
  const [showAdvancedVoice, setShowAdvancedVoice] = useState(false);
  const [isRecordingPttKey, setIsRecordingPttKey] = useState(false);

  useEffect(() => {
    if (!isRecordingPttKey) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.key === 'Escape') {
        setIsRecordingPttKey(false);
        return;
      }
      const normalizedKey = e.code || e.key;
      if (normalizedKey) {
        updateSetting('pushToTalkKey', normalizedKey);
        setIsRecordingPttKey(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [isRecordingPttKey, updateSetting]);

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

  const inputProfiles: {
    id: InputProfile;
    title: string;
    desc: string;
  }[] = [
    {
      id: 'voice-isolation',
      title: t('Voice Isolation'),
      desc: t('Just your beautiful voice: let Anticeil cut through the noise'),
    },
    {
      id: 'studio',
      title: t('Studio'),
      desc: t('Pure audio: open mic with no processing'),
    },
    {
      id: 'custom',
      title: t('Custom'),
      desc: t('Advanced mode: give me all the buttons and dials!'),
    },
  ];

  return (
    <div id="voice-voice" className="scroll-mt-6 space-y-6">
      <div>
        <h2 className="text-xl font-bold text-foreground">{t('Voice')}</h2>
      </div>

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
            <span className="text-[11px] text-muted-foreground font-mono">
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
            <span className="text-[11px] text-muted-foreground font-mono">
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

      {/* Mic Test Section */}
      <div className="space-y-2 pt-2">
        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="button"
            onClick={isMicTesting ? stopMicTest : startMicTest}
            className={cn(
              'px-5 py-2 h-9 text-xs font-bold rounded-md transition-all shrink-0 cursor-pointer shadow-sm',
              isMicTesting
                ? 'bg-destructive-solid hover:bg-destructive-solid/90 text-destructive-foreground'
                : 'bg-primary hover:bg-primary/90 text-primary-foreground',
            )}
          >
            {isMicTesting ? t('Stop Testing') : t('Mic Test')}
          </Button>

          {toggleLoopback && (
            <Button
              type="button"
              variant="outline"
              onClick={toggleLoopback}
              disabled={!isMicTesting}
              className={cn(
                'px-3 py-2 h-9 text-xs font-semibold rounded-md shrink-0 cursor-pointer gap-1.5',
                isLoopbackEnabled && isMicTesting && 'border-primary text-primary bg-primary/10',
              )}
            >
              <Headphones className="w-3.5 h-3.5" />
              <span>
                {isLoopbackEnabled && isMicTesting
                  ? t('Stop Monitor')
                  : t('Hear Yourself')}
              </span>
            </Button>
          )}

          <div className="flex-1 min-w-[180px] flex items-center gap-[3px] h-7 px-3 py-1 bg-card rounded-lg border border-border/60 overflow-hidden">
            {Array.from({ length: 48 }).map((_, i) => {
              const barThreshold = (i / 48) * 100;
              const isLit = isMicTesting && micVolumeLevel >= barThreshold;
              return (
                <span
                  key={i}
                  className={cn(
                    'flex-1 h-full rounded-[1px] transition-colors duration-75',
                    isLit
                      ? i > 36
                        ? 'bg-destructive'
                        : i > 24
                          ? 'bg-warning'
                          : 'bg-success'
                      : 'bg-muted/40',
                  )}
                />
              );
            })}
          </div>
        </div>
        <p className="text-[11px] text-muted-foreground">
          {t('Need help? Check out our')}{' '}
          <a
            href="https://docs.anticeil.com/docs/features/voice"
            target="_blank"
            rel="noopener noreferrer"
            title={t('Open Voice & Video troubleshooting docs')}
            className="text-primary hover:underline cursor-pointer font-medium"
          >
            {t('troubleshooting guide')}
          </a>
          .
        </p>
      </div>

      <div className="h-px bg-border/60 my-6" />

      {/* Input Profile */}
      <div className="space-y-3">
        <label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground block">
          {t('Input Profile')}
        </label>
        <div role="radiogroup" aria-label={t('Input Profile')} className="space-y-2.5">
          {inputProfiles.map((prof) => {
            const isSelected = settings.inputProfile === prof.id;
            return (
              <button
                key={prof.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => updateSetting('inputProfile', prof.id)}
                className={cn(
                  'w-full text-left flex items-start gap-3 p-3.5 rounded-xl border transition-all cursor-pointer',
                  isSelected
                    ? 'bg-primary/5 border-primary shadow-xs'
                    : 'bg-card border-border/70 hover:bg-muted/30',
                )}
              >
                <div className="mt-0.5 shrink-0">
                  <div
                    className={cn(
                      'size-4 rounded-full border-2 flex items-center justify-center transition-all',
                      isSelected ? 'border-primary' : 'border-muted-foreground/50',
                    )}
                  >
                    {isSelected && <div className="size-2 rounded-full bg-primary" />}
                  </div>
                </div>
                <div className="flex-1">
                  <div className="text-xs font-bold text-foreground">{prof.title}</div>
                  <div className="text-[11px] text-muted-foreground mt-0.5">{prof.desc}</div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Input Sensitivity & Real Threshold Control */}
      <div className="space-y-3 pt-2">
        <div className="flex items-center justify-between gap-4">
          <div>
            <div className="text-xs font-bold text-foreground">
              {t('Automatically Adjust Input Sensitivity')}
            </div>
            <div className="text-[11px] text-muted-foreground mt-0.5 max-w-xl leading-relaxed">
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
          <div className="flex items-center justify-between text-[11px]">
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

      {/* Noise Suppression (Krisp) */}
      <div className="flex items-center justify-between gap-4 p-4 rounded-xl border border-border/70 bg-card">
        <div>
          <div className="text-xs font-bold text-foreground">
            {t('Noise Suppression')}
          </div>
          <div className="text-[11px] text-muted-foreground mt-0.5">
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
          <div className="text-[11px] text-muted-foreground">
            {t('Mencegah feedback suara dari speaker masuk kembali ke mikrofon Anda.')}
          </div>
        </div>
        <Switch
          checked={settings.echoCancellation}
          onCheckedChange={(val) => updateSetting('echoCancellation', val)}
        />
      </div>

      {/* Push to Talk + Keybind + Release Delay */}
      <div className="space-y-3 py-2 border-b border-border/50">
        <div className="flex items-center justify-between gap-4">
          <div>
            <div className="text-xs font-bold text-foreground">
              {t('Push to Talk')}
            </div>
            <div className="text-[11px] text-muted-foreground">
              {t('Mikrofon hanya akan aktif saat tombol pintasan ditekan.')}
            </div>
          </div>
          <Switch
            checked={settings.pushToTalk}
            onCheckedChange={(val) => updateSetting('pushToTalk', val)}
          />
        </div>

        {settings.pushToTalk && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 p-3.5 rounded-xl bg-muted/20 border border-border/60">
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold text-foreground">
                {t('Push to Talk Keybind')}
              </div>
              <button
                type="button"
                onClick={() => setIsRecordingPttKey((prev) => !prev)}
                className={cn(
                  'w-full h-9 px-3 rounded-lg border text-xs font-mono font-semibold flex items-center justify-between cursor-pointer transition-colors',
                  isRecordingPttKey
                    ? 'border-primary bg-primary/15 text-primary'
                    : 'border-border bg-card text-foreground hover:border-primary/50',
                )}
              >
                <span className="inline-flex items-center gap-2">
                  <Keyboard className="w-3.5 h-3.5" />
                  <span>
                    {isRecordingPttKey
                      ? t('Press any key...')
                      : formatKeyLabel(settings.pushToTalkKey)}
                  </span>
                </span>
              </button>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-bold text-foreground">
                  {t('Release Delay')}
                </span>
                <span className="font-mono text-muted-foreground">
                  {settings.pttReleaseDelay ?? 200} ms
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="2000"
                step="50"
                value={settings.pttReleaseDelay ?? 200}
                onChange={(e) =>
                  updateSetting('pttReleaseDelay', Number(e.target.value))
                }
                className="w-full h-2 bg-muted/60 rounded-lg appearance-none cursor-pointer accent-primary"
              />
            </div>
          </div>
        )}
      </div>

      {/* Show Advanced Voice Settings Accordion (All Controls Wired & Persisted) */}
      <div className="border border-border/70 rounded-xl overflow-hidden bg-card">
        <button
          type="button"
          onClick={() => setShowAdvancedVoice(!showAdvancedVoice)}
          className="w-full flex items-center justify-between p-4 text-left hover:bg-muted/30 transition-colors cursor-pointer"
        >
          <div>
            <div className="text-xs font-bold text-foreground">
              {t('Show Advanced Voice Settings')}
            </div>
            <div className="text-[11px] text-muted-foreground mt-0.5">
              {t(
                'Automatic Gain Control, Advanced Voice Activity, Bypass System Audio Input Processing, and more',
              )}
            </div>
          </div>
          <ChevronDown
            className={cn(
              'w-4 h-4 text-muted-foreground transition-transform duration-200 shrink-0',
              showAdvancedVoice && 'rotate-180',
            )}
          />
        </button>

        {showAdvancedVoice && (
          <div className="p-4 pt-1 space-y-4 border-t border-border/60 bg-muted/10">
            <div className="flex items-center justify-between gap-4 py-1">
              <div>
                <div className="text-xs font-bold text-foreground">
                  {t('Automatic Gain Control')}
                </div>
                <div className="text-[11px] text-muted-foreground">
                  {t('Menstabilkan volume mikrofon secara dinamis')}
                </div>
              </div>
              <Switch
                checked={settings.automaticGainControl}
                onCheckedChange={(val) => updateSetting('automaticGainControl', val)}
              />
            </div>

            <div className="flex items-center justify-between gap-4 py-1">
              <div>
                <div className="text-xs font-bold text-foreground">
                  {t('Advanced Voice Activity')}
                </div>
                <div className="text-[11px] text-muted-foreground">
                  {t('Pendeteksian aktivitas suara cerdas')}
                </div>
              </div>
              <Switch
                checked={settings.advancedVoiceActivity}
                onCheckedChange={(val) => updateSetting('advancedVoiceActivity', val)}
              />
            </div>

            <div className="flex items-center justify-between gap-4 py-1">
              <div>
                <div className="text-xs font-bold text-foreground">
                  {t('Bypass System Audio Input Processing')}
                </div>
                <div className="text-[11px] text-muted-foreground">
                  {t('Langsung memproses audio mentah tanpa filter OS')}
                </div>
              </div>
              <Switch
                checked={settings.bypassSystemAudio}
                onCheckedChange={(val) => updateSetting('bypassSystemAudio', val)}
              />
            </div>

            <div className="flex items-center justify-between gap-4 py-1">
              <div>
                <div className="text-xs font-bold text-foreground">
                  {t('Quality of Service High Packet Priority')}
                </div>
                <div className="text-[11px] text-muted-foreground">
                  {t('Memprioritaskan paket suara WebRTC di jaringan router')}
                </div>
              </div>
              <Switch
                checked={settings.webrtcQos}
                onCheckedChange={(val) => updateSetting('webrtcQos', val)}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
