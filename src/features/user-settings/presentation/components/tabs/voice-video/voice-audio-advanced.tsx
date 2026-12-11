import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { Switch } from '@/shared/ui/switch';
import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import type { VoiceSettingsState } from '@/features/voice/presentation/hooks/use-voice-settings';

interface VoiceAudioAdvancedProps {
  settings: VoiceSettingsState;
  updateSetting: <K extends keyof VoiceSettingsState>(key: K, val: VoiceSettingsState[K]) => void;
}

export function VoiceAudioAdvanced({
  settings,
  updateSetting,
}: VoiceAudioAdvancedProps) {
  const { t } = useTranslation();
  const [showAdvancedVoice, setShowAdvancedVoice] = useState(false);

  return (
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
          <div className="text-2xs text-muted-foreground mt-0.5">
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
              <div className="text-2xs text-muted-foreground">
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
              <div className="text-2xs text-muted-foreground">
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
              <div className="text-2xs text-muted-foreground">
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
              <div className="text-2xs text-muted-foreground">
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
  );
}
