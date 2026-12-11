import type { Dispatch, SetStateAction } from 'react';
import { Check, Pause, Pencil, Play, Trash2, Volume2, X } from 'lucide-react';
import {
  SettingsButton,
  SettingsInput,
} from '@/shared/ui/settings-ui';
import { cn } from '@/shared/utils/index';
import type { ColonySound } from '@/features/chat/domain/entities/chat-types';

interface SoundboardGridProps {
  allSounds: ColonySound[];
  playingSoundId: string | null;
  editingSoundId: string | null;
  editingSoundName: string;
  setEditingSoundName: Dispatch<SetStateAction<string>>;
  setEditingSoundId: Dispatch<SetStateAction<string | null>>;
  onPlay: (sound: ColonySound) => Promise<void>;
  onRename: (sound: ColonySound) => Promise<void>;
  onDelete: (sound: ColonySound) => Promise<void>;
  t: (key: string, params?: Record<string, any>) => string;
}

export function SoundboardGrid({
  allSounds,
  playingSoundId,
  editingSoundId,
  editingSoundName,
  setEditingSoundName,
  setEditingSoundId,
  onPlay,
  onRename,
  onDelete,
  t,
}: SoundboardGridProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      {allSounds.map((snd) => {
        const isPlaying = playingSoundId === snd.id;
        const isCustom = !snd.id.startsWith('def_');

        return (
          <div
            key={snd.id}
            className={cn(
              'flex items-center justify-between p-3 rounded-xl border bg-transparent transition-colors group',
              isPlaying
                ? 'border-primary ring-1 ring-primary/40'
                : 'border-border hover:border-foreground/45',
            )}
          >
            <div
              onClick={() => onPlay(snd)}
              className="flex items-center gap-3 min-w-0 flex-1 cursor-pointer"
            >
              <div className="size-10 rounded-xl border border-border bg-transparent flex items-center justify-center text-xl shrink-0 group-hover:scale-105 transition-transform">
                {snd.emoji || '🔊'}
              </div>

              <div className="min-w-0 flex-1">
                {editingSoundId === snd.id ? (
                  <div
                    className="flex items-center gap-1"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <SettingsInput
                      value={editingSoundName}
                      onChange={(e) => setEditingSoundName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') void onRename(snd);
                        if (e.key === 'Escape') setEditingSoundId(null);
                      }}
                      className="h-7 text-xs w-36"
                      autoFocus
                    />
                    <SettingsButton
                      variant="outline"
                      size="icon-sm"
                      onClick={() => void onRename(snd)}
                      title={t('Simpan')}
                    >
                      <Check className="w-3.5 h-3.5" />
                    </SettingsButton>
                    <SettingsButton
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => setEditingSoundId(null)}
                      title={t('Batal')}
                    >
                      <X className="w-3.5 h-3.5" />
                    </SettingsButton>
                  </div>
                ) : (
                  <>
                    <span className="text-xs font-bold text-foreground block truncate">
                      {snd.name}
                    </span>
                    <span className="text-xss text-muted-foreground flex items-center gap-1">
                      <Volume2 className="w-3 h-3" />
                      {isPlaying ? (
                        <span className="text-primary font-semibold">
                          {t('Playing...')}
                        </span>
                      ) : (
                        <span>{t('Click to play')}</span>
                      )}
                    </span>
                  </>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0 pl-2">
              <SettingsButton
                variant={isPlaying ? 'primary' : 'outline'}
                size="icon"
                onClick={() => onPlay(snd)}
                title={t('Putar Suara')}
              >
                {isPlaying ? (
                  <Pause className="w-3.5 h-3.5" />
                ) : (
                  <Play className="w-3.5 h-3.5" />
                )}
              </SettingsButton>

              {isCustom && (
                <>
                  <SettingsButton
                    variant="ghost"
                    size="icon"
                    onClick={() => {
                      setEditingSoundId(snd.id);
                      setEditingSoundName(snd.name);
                    }}
                    title={t('Ubah Nama Suara')}
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </SettingsButton>
                  <SettingsButton
                    variant="ghost"
                    size="icon"
                    onClick={() => onDelete(snd)}
                    className="hover:text-destructive hover:border-destructive/40"
                    title={t('Hapus Suara')}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </SettingsButton>
                </>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
