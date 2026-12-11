import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import type {
  InputProfile,
  VoiceSettingsState,
} from '@/features/voice/presentation/hooks/use-voice-settings';

interface VoiceAudioInputProfileProps {
  settings: VoiceSettingsState;
  updateSetting: <K extends keyof VoiceSettingsState>(key: K, val: VoiceSettingsState[K]) => void;
}

export function VoiceAudioInputProfile({
  settings,
  updateSetting,
}: VoiceAudioInputProfileProps) {
  const { t } = useTranslation();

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
    <div className="space-y-3">
      <label className="text-2xs font-bold uppercase tracking-wider text-muted-foreground block">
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
                <div className="text-2xs text-muted-foreground mt-0.5">{prof.desc}</div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
