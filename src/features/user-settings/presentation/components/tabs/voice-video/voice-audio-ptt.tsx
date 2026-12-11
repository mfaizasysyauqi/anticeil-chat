import { useState, useEffect } from 'react';
import { Keyboard } from 'lucide-react';
import { Switch } from '@/shared/ui/switch';
import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import type { VoiceSettingsState } from '@/features/voice/presentation/hooks/use-voice-settings';

interface VoiceAudioPttProps {
  settings: VoiceSettingsState;
  updateSetting: <K extends keyof VoiceSettingsState>(key: K, val: VoiceSettingsState[K]) => void;
}

const formatKeyLabel = (code: string) => {
  if (!code) return 'Space';
  if (code === 'Space' || code === ' ') return 'Space';
  return code.replace(/^Key/, '').replace(/^Digit/, '');
};

export function VoiceAudioPtt({ settings, updateSetting }: VoiceAudioPttProps) {
  const { t } = useTranslation();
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

  return (
    <div className="space-y-3 py-2 border-b border-border/50">
      <div className="flex items-center justify-between gap-4">
        <div>
          <div className="text-xs font-bold text-foreground">
            {t('Push to Talk')}
          </div>
          <div className="text-2xs text-muted-foreground">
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
            <div className="text-2xs font-bold text-foreground">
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
            <div className="flex items-center justify-between text-2xs">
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
  );
}
