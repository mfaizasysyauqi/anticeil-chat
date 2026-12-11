import { TrendingUp, Plus, Compass } from 'lucide-react';
import { useTranslation } from '@/core/i18n/index';
import type { Colony } from '@/features/chat/domain/entities/chat-types';

export interface MediaPickerServerRailProps {
  activeColony: Colony | null;
  activeMediaTab: 'gifs' | 'stickers' | 'emojis';
  onOpenQuickAddEmoji: () => void;
  onOpenQuickAddSticker: () => void;
}

export function MediaPickerServerRail({
  activeColony,
  activeMediaTab,
  onOpenQuickAddEmoji,
  onOpenQuickAddSticker,
}: MediaPickerServerRailProps) {
  const { t } = useTranslation();

  return (
    <div className="w-12 bg-muted/40 border-r border-border py-2 flex flex-col items-center gap-2 overflow-y-auto shrink-0 scrollbar-none">
      <button
        type="button"
        className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center hover:rounded-2xl transition-all cursor-pointer"
        title={t('Sering Digunakan')}
      >
        <TrendingUp className="w-4 h-4" />
      </button>
      <div className="w-6 h-px bg-border my-0.5" />

      {/* Current Active Hub */}
      {activeColony && (
        <div
          className="w-8 h-8 rounded-full bg-gradient-to-br from-accent-indigo to-accent-purple border border-border/60 text-accent-indigo-foreground font-bold text-xs flex items-center justify-center shadow-xs cursor-pointer overflow-hidden"
          title={`Colony: ${activeColony.name}`}
        >
          {activeColony.iconUrl ? (
            <img src={activeColony.iconUrl} alt={activeColony.name || 'Colony'} className="w-full h-full object-cover" />
          ) : (
            (activeColony.name || 'C').slice(0, 2).toUpperCase()
          )}
        </div>
      )}

      {/* Standard Unicode / Discord Library */}
      <button
        type="button"
        className="w-8 h-8 rounded-full bg-muted/80 hover:bg-muted text-muted-foreground hover:text-foreground border border-border/50 flex items-center justify-center transition-all cursor-pointer"
        title={t('Koleksi Standar Anticeil')}
      >
        <Compass className="w-4 h-4" />
      </button>

      {/* Quick Add Media Shortcut Button */}
      <div className="mt-auto pt-2 border-t border-border flex flex-col gap-1.5">
        {activeMediaTab === 'emojis' && (
          <button
            type="button"
            onClick={onOpenQuickAddEmoji}
            className="w-8 h-8 rounded-full bg-primary hover:bg-primary/90 text-primary-foreground border border-primary/30 flex items-center justify-center transition-all cursor-pointer shadow-xs"
            title={t('Tambah emoji kustom baru ke colony ini (PostgreSQL)')}
          >
            <Plus className="w-4 h-4 stroke-[3]" />
          </button>
        )}
        {activeMediaTab === 'stickers' && (
          <button
            type="button"
            onClick={onOpenQuickAddSticker}
            className="w-8 h-8 rounded-full bg-primary hover:bg-primary/90 text-primary-foreground border border-primary/30 flex items-center justify-center transition-all cursor-pointer shadow-xs"
            title={t('Tambah stiker kustom baru ke colony ini (PostgreSQL)')}
          >
            <Plus className="w-4 h-4 stroke-[3]" />
          </button>
        )}
      </div>
    </div>
  );
}
