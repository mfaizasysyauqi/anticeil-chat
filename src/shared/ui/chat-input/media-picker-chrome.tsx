import { Smile, X } from 'lucide-react';
import { PopoverTrigger } from '@/shared/ui/popover';
import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import type { DiscordEmoji, DiscordSticker } from '@/shared/contracts/media/anticeil-media-data';

export interface MediaPickerTriggerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  activeMediaTab: 'gifs' | 'stickers' | 'emojis';
  setActiveMediaTab: (tab: 'gifs' | 'stickers' | 'emojis') => void;
  setMediaSearchQuery: (query: string) => void;
  setSelectedGifCategory: (cat: string | null) => void;
  hideGifsAndStickers?: boolean;
}

export function MediaPickerTrigger({
  open,
  onOpenChange,
  activeMediaTab,
  setActiveMediaTab,
  setMediaSearchQuery,
  setSelectedGifCategory,
  hideGifsAndStickers = false,
}: MediaPickerTriggerProps) {
  const { t } = useTranslation();

  return (
    <PopoverTrigger asChild>
      <div className="flex items-center gap-2">
        {/* GIF Button (Desktop only, hidden on mobile/tablet or when hideGifsAndStickers is true) */}
        {!hideGifsAndStickers && (
          <button
            type="button"
            onClick={() => {
              setActiveMediaTab('gifs');
              setMediaSearchQuery('');
              setSelectedGifCategory(null);
              onOpenChange(true);
            }}
            className={cn(
              "hidden lg:flex h-6 px-0.5 items-center justify-center transition-colors cursor-pointer",
              open && activeMediaTab === 'gifs' ? 'text-primary font-bold' : 'text-muted-foreground hover:text-foreground'
            )}
            title={t('Buka pemilih GIF')}
          >
            <span className="text-3xs font-black tracking-tight border-[1.5px] border-current px-1 py-0.5 rounded-chip leading-none select-none">
              GIF
            </span>
          </button>
        )}

        {/* Sticker Button (Desktop only, hidden on mobile/tablet or when hideGifsAndStickers is true) */}
        {!hideGifsAndStickers && (
          <button
            type="button"
            onClick={() => {
              setActiveMediaTab('stickers');
              setMediaSearchQuery('');
              onOpenChange(true);
            }}
            className={cn(
              "hidden lg:flex size-6 items-center justify-center transition-colors cursor-pointer",
              open && activeMediaTab === 'stickers' ? 'text-primary' : 'text-muted-foreground hover:text-foreground'
            )}
            title={t('Buka pemilih stiker')}
          >
            <svg className="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h8l6-6V4a2 2 0 0 0-2-2z" />
              <path d="M14 2v6h6" />
              <circle cx="9" cy="11" r="1" fill="currentColor" />
              <circle cx="13" cy="11" r="1" fill="currentColor" />
              <path d="M8 15s1.5 1.5 3 1.5 3-1.5 3-1.5" />
            </svg>
          </button>
        )}

        {/* Emoji Button (Visible on mobile, tablet, and desktop) */}
        <button
          type="button"
          onClick={() => {
            setActiveMediaTab('emojis');
            setMediaSearchQuery('');
            onOpenChange(true);
          }}
          className={cn(
            "flex size-6 items-center justify-center transition-colors cursor-pointer",
            open && activeMediaTab === 'emojis' ? 'text-primary' : 'text-muted-foreground hover:text-foreground'
          )}
          title={t('Pilih emoji')}
        >
          <Smile className="size-5" />
        </button>
      </div>
    </PopoverTrigger>
  );
}

export interface MediaPickerHeaderProps {
  activeMediaTab: 'gifs' | 'stickers' | 'emojis';
  setActiveMediaTab: (tab: 'gifs' | 'stickers' | 'emojis') => void;
  mediaSearchQuery: string;
  setMediaSearchQuery: (query: string) => void;
  selectedGifCategory: string | null;
  setSelectedGifCategory: (cat: string | null) => void;
  hideGifsAndStickers?: boolean;
}

export function MediaPickerHeader({
  activeMediaTab,
  setActiveMediaTab,
  mediaSearchQuery,
  setMediaSearchQuery,
  selectedGifCategory,
  setSelectedGifCategory,
  hideGifsAndStickers = false,
}: MediaPickerHeaderProps) {
  const { t } = useTranslation();

  return (
    <div className="p-3 pb-2.5 border-b border-border bg-background">
      <div className="flex items-center gap-1.5 mb-2.5">
        {!hideGifsAndStickers ? (
          <div className="flex items-center p-1 rounded-lg bg-muted text-xs font-semibold">
            <button
              type="button"
              onClick={() => setActiveMediaTab('gifs')}
              className={cn(
                "px-3 py-1 rounded-md transition-all text-xs font-bold cursor-pointer",
                activeMediaTab === 'gifs' ? 'bg-card text-card-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {t('GIFs')}
            </button>
            <button
              type="button"
              onClick={() => setActiveMediaTab('stickers')}
              className={cn(
                "px-3 py-1 rounded-md transition-all text-xs font-bold cursor-pointer",
                activeMediaTab === 'stickers' ? 'bg-card text-card-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {t('Stickers')}
            </button>
            <button
              type="button"
              onClick={() => setActiveMediaTab('emojis')}
              className={cn(
                "px-3 py-1 rounded-md transition-all text-xs font-bold cursor-pointer",
                activeMediaTab === 'emojis' ? 'bg-card text-card-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {t('Emoji')}
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-1.5 px-1 py-0.5 text-xs font-bold text-foreground">
            <Smile className="size-4 text-primary" />
            <span>{t('Pilih Emoji')}</span>
          </div>
        )}
      </div>

      {/* Search Bar */}
      <div className="relative w-full">
        <input
          type="text"
          value={mediaSearchQuery}
          onChange={(e) => setMediaSearchQuery(e.target.value)}
          placeholder={
            activeMediaTab === 'gifs'
              ? selectedGifCategory
                ? `Cari di #${selectedGifCategory}...`
                : "Search Tenor GIFs..."
              : activeMediaTab === 'stickers'
              ? "Cari stiker di semua colony..."
              : "Cari emoji..."
          }
          className="w-full bg-muted border border-border rounded-lg px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring"
        />
        {mediaSearchQuery && (
          <button
            type="button"
            onClick={() => setMediaSearchQuery('')}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-muted-foreground hover:text-foreground cursor-pointer"
          >
            <X className="size-3" />
          </button>
        )}
        {selectedGifCategory && !mediaSearchQuery && (
          <button
            type="button"
            onClick={() => setSelectedGifCategory(null)}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xss bg-primary/10 hover:bg-primary/20 text-primary font-bold px-2 py-0.5 rounded cursor-pointer transition-colors"
            title={t('Kembali ke semua kategori')}
          >
            {t('← Semua')}
          </button>
        )}
      </div>
    </div>
  );
}

export interface MediaPickerPreviewBarProps {
  activeMediaTab: 'gifs' | 'stickers' | 'emojis';
  hoveredEmoji: DiscordEmoji | null;
  hoveredSticker: DiscordSticker | null;
  selectedGifCategory: string | null;
  setSelectedGifCategory: (cat: string | null) => void;
}

export function MediaPickerPreviewBar({
  activeMediaTab,
  hoveredEmoji,
  hoveredSticker,
  selectedGifCategory,
  setSelectedGifCategory,
}: MediaPickerPreviewBarProps) {
  const { t } = useTranslation();

  return (
    <div className="h-11 bg-muted/30 border-t border-border px-3 flex items-center justify-between text-xs text-muted-foreground shrink-0">
      {activeMediaTab === 'emojis' && (
        hoveredEmoji ? (
          <div className="flex items-center gap-2">
            {hoveredEmoji.url.startsWith('http') || hoveredEmoji.url.startsWith('data:') ? (
              <img src={hoveredEmoji.url} alt={hoveredEmoji.name} className="size-6 object-contain" />
            ) : (
              <span className="text-xl">{hoveredEmoji.url}</span>
            )}
            <span className="font-mono text-foreground font-semibold">{hoveredEmoji.code}</span>
            <span className="text-xss text-muted-foreground">({hoveredEmoji.server})</span>
          </div>
        ) : (
          <span className="text-2xs text-muted-foreground">{t('Arahkan kursor ke emoji untuk melihat preview')}</span>
        )
      )}
      {activeMediaTab === 'stickers' && (
        hoveredSticker ? (
          <div className="flex items-center gap-2">
            <img src={hoveredSticker.url} alt={hoveredSticker.name} className="size-6 object-contain" />
            <span className="text-foreground font-semibold">{hoveredSticker.name}</span>
            <span className="text-xss text-muted-foreground">({hoveredSticker.server})</span>
          </div>
        ) : (
          <span className="text-2xs text-muted-foreground">{t('Arahkan kursor ke stiker untuk melihat detail')}</span>
        )
      )}
      {activeMediaTab === 'gifs' && (
        <div className="flex items-center justify-between w-full text-2xs">
          <span>
            {t('Katalog')} <strong className="text-foreground">{t('GIF Anticeil')}</strong>
          </span>
          {selectedGifCategory && (
            <button
              type="button"
              onClick={() => setSelectedGifCategory(null)}
              className="text-foreground/80 hover:text-foreground hover:underline cursor-pointer font-medium"
            >
              {t('Kembali ke Semua Kategori')}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

