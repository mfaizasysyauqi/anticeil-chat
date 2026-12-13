import React, { useMemo } from 'react';
import { Check, Pencil, Volume2 } from 'lucide-react';
import { FormDropdown } from '@/shared/ui/form-dropdown';
import { loadStoredColonies } from '@/shared/contracts/colonies/colony';
import { cn } from '@/shared/utils/index';
import { toast } from 'sonner';

export interface VoiceSoundboardSectionProps {
  t: (key: string, params?: Record<string, any>) => string;
  soundboardVolume: number;
  setSoundboardVolume: (val: number) => void;
  entranceServer: string;
  setEntranceServer: (val: string) => void;
  entranceSound: string;
  setEntranceSound: (val: string) => void;
  isChoosingEntranceSound: boolean;
  setIsChoosingEntranceSound: (val: boolean) => void;
  playPreviewSound: (soundType: string) => void;
}

const SOUND_OPTIONS = [
  { id: 'none', emoji: '', labelKey: 'None', sound: '' },
  { id: 'quack', emoji: '🦆', labelKey: 'Quack', sound: 'quack' },
  { id: 'airhorn', emoji: '🎺', labelKey: 'Airhorn', sound: 'airhorn' },
  { id: 'badum', emoji: '🥁', labelKey: 'Ba-Dum-Tss', sound: 'badum' },
  { id: 'golfclap', emoji: '👏', labelKey: 'Golf Clap', sound: 'golfclap' },
];

export const VoiceSoundboardSection: React.FC<VoiceSoundboardSectionProps> = ({
  t,
  soundboardVolume,
  setSoundboardVolume,
  entranceServer,
  setEntranceServer,
  entranceSound,
  setEntranceSound,
  isChoosingEntranceSound,
  setIsChoosingEntranceSound,
  playPreviewSound,
}) => {
  const activeOption =
    SOUND_OPTIONS.find((s) => s.id === entranceSound) || SOUND_OPTIONS[0];
  const activeSoundLabel = activeOption.emoji
    ? `${activeOption.emoji} ${t(activeOption.labelKey)}`
    : t(activeOption.labelKey);

  const colonyOptions = useMemo(() => {
    const stored = loadStoredColonies().filter(
      (c) =>
        c &&
        c.id &&
        c.id !== 'direct-messages' &&
        c.id !== '@me' &&
        c.id !== 'anticeil',
    );
    return [
      { value: 'all', label: t('All Colonies') },
      ...stored.map((c) => ({ value: c.id, label: c.name })),
    ];
  }, [t]);

  return (
    <div id="voice-soundboard" className="scroll-mt-6 space-y-6 pt-6">
      <div>
        <h2 className="text-xl font-bold text-foreground">{t('Soundboard')}</h2>
      </div>

      {/* Soundboard Volume Slider */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="font-bold text-foreground">{t('Soundboard Volume')}</span>
          <span className="text-2xs text-muted-foreground font-mono">
            {soundboardVolume}%
          </span>
        </div>
        <input
          type="range"
          min="0"
          max="100"
          value={soundboardVolume}
          onChange={(e) => setSoundboardVolume(Number(e.target.value))}
          className="w-full h-2 bg-muted/60 rounded-lg appearance-none cursor-pointer accent-primary"
        />
        <p className="text-2xs text-muted-foreground">
          {t('Control how loud sounds are for you personally.')}{' '}
          <a
            href="https://docs.anticeil.com/docs/features/voice"
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary hover:underline cursor-pointer font-medium"
          >
            {t('Learn more about Soundboard volume.')}
          </a>
        </p>
      </div>

      {/* Entrance Sounds */}
      <div className="space-y-3 pt-2">
        <div>
          <div className="text-xs font-bold text-foreground">{t('Entrance Sounds')}</div>
          <p className="text-2xs text-muted-foreground mt-0.5 leading-relaxed">
            {t(
              'Choose a Soundboard sound to automatically play whenever you join a voice channel. Right-click on a voice channel to join without playing your entrance sound.',
            )}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <div>
            <FormDropdown
              label={t('Select Colony Scope')}
              value={entranceServer}
              onChange={(val) => setEntranceServer(val)}
              options={colonyOptions}
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xss font-bold uppercase tracking-wider text-muted-foreground block">
              {t('Choose a sound')}
            </label>
            <button
              type="button"
              onClick={() => setIsChoosingEntranceSound(!isChoosingEntranceSound)}
              className="w-full flex items-center justify-between px-3 py-2.5 rounded-lg bg-card border border-border/80 hover:border-border text-foreground cursor-pointer transition-colors"
            >
              <div className="flex items-center gap-2 text-xs font-semibold">
                <Volume2 className="size-3.5" />
                <span>{activeSoundLabel}</span>
              </div>
              <Pencil className="size-3.5 text-muted-foreground hover:text-foreground" />
            </button>
          </div>
        </div>

        {isChoosingEntranceSound && (
          <div className="p-3 rounded-xl border border-border/80 bg-card space-y-2 shadow-md">
            <div className="text-2xs font-bold text-muted-foreground">
              {t('Pilih Suara Masuk (Entrance Sound):')}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {SOUND_OPTIONS.map((snd) => {
                const label = snd.emoji
                  ? `${snd.emoji} ${t(snd.labelKey)}`
                  : t(snd.labelKey);
                return (
                  <button
                    key={snd.id}
                    type="button"
                    onClick={() => {
                      setEntranceSound(snd.id);
                      setIsChoosingEntranceSound(false);
                      if (snd.sound) playPreviewSound(snd.sound);
                      toast.success(
                        t('Entrance sound changed to {{label}}', { label }),
                      );
                    }}
                    className={cn(
                      'px-3 py-2 rounded-lg text-xs font-bold border transition-all text-left flex items-center justify-between cursor-pointer',
                      entranceSound === snd.id
                        ? 'bg-primary/10 border-primary text-primary'
                        : 'bg-card border-border/60 text-muted-foreground hover:text-foreground',
                    )}
                  >
                    <span className="truncate">{label}</span>
                    {entranceSound === snd.id && (
                      <Check className="size-3 text-primary shrink-0 ml-1" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

