import { useState, useEffect } from 'react';
import { Smile, TrendingUp, Plus, Compass } from 'lucide-react';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/shared/ui/popover';
import { cn } from '@/shared/utils';
import { useTranslation } from '@/core/i18n';
import {
  DiscordEmoji,
  DiscordSticker,
  DiscordGifItem,
} from '@/chat/anticeil-media-data';
import type { Colony } from '@/chat/chat-types';
import { colonyApi } from '@/chat/chat-api';
import { MediaPickerEmojiTab } from './media-picker-emoji-tab';
import { MediaPickerGifTab } from './media-picker-gif-tab';

export interface MediaPickerPopoverProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  activeMediaTab: 'gifs' | 'stickers' | 'emojis';
  setActiveMediaTab: (tab: 'gifs' | 'stickers' | 'emojis') => void;
  mediaSearchQuery: string;
  setMediaSearchQuery: (query: string) => void;
  selectedGifCategory: string | null;
  setSelectedGifCategory: (cat: string | null) => void;
  activeColony: Colony | null;
  serverDbEmojis: DiscordEmoji[];
  serverDbStickers: DiscordSticker[];
  onSelectEmoji: (emoji: DiscordEmoji) => void;
  onSendSticker: (sticker: DiscordSticker) => void;
  onSendGif: (gif: DiscordGifItem) => void;
  onOpenQuickAddEmoji: () => void;
  onOpenQuickAddSticker: () => void;
  hideGifsAndStickers?: boolean;
}

export function MediaPickerPopover({
  open,
  onOpenChange,
  activeMediaTab,
  setActiveMediaTab,
  mediaSearchQuery,
  setMediaSearchQuery,
  selectedGifCategory,
  setSelectedGifCategory,
  activeColony,
  serverDbEmojis,
  serverDbStickers,
  onSelectEmoji,
  onSendSticker,
  onSendGif,
  onOpenQuickAddEmoji,
  onOpenQuickAddSticker,
  hideGifsAndStickers = false,
}: MediaPickerPopoverProps) {
  const { t } = useTranslation();
  const [hoveredEmoji, setHoveredEmoji] = useState<DiscordEmoji | null>(null);
  const [hoveredSticker, setHoveredSticker] = useState<DiscordSticker | null>(null);
  const [apiGifs, setApiGifs] = useState<DiscordGifItem[]>([]);
  const [isLoadingGifs, setIsLoadingGifs] = useState(false);

  useEffect(() => {
    if (!open || activeMediaTab !== 'gifs') return;

    const query = selectedGifCategory === 'trending' || selectedGifCategory === 'favorites'
      ? ''
      : (selectedGifCategory || mediaSearchQuery || '').trim();
    if (!selectedGifCategory && !mediaSearchQuery.trim()) {
      setApiGifs([]);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      setIsLoadingGifs(true);
      try {
        const results = await colonyApi.searchGifs(query, 30);
        if (!cancelled) {
          setApiGifs(results && results.length > 0 ? results : []);
        }
      } catch {
        if (!cancelled) setApiGifs([]);
      } finally {
        if (!cancelled) setIsLoadingGifs(false);
      }
    }, 200);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [open, activeMediaTab, mediaSearchQuery, selectedGifCategory]);

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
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
              <span className="text-[9px] font-black tracking-tight border-[1.5px] border-current px-1 py-0.5 rounded-[4px] leading-none select-none">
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
                "hidden lg:flex w-6 h-6 items-center justify-center transition-colors cursor-pointer",
                open && activeMediaTab === 'stickers' ? 'text-primary' : 'text-muted-foreground hover:text-foreground'
              )}
              title={t('Buka pemilih stiker')}
            >
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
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
              "flex w-6 h-6 items-center justify-center transition-colors cursor-pointer",
              open && activeMediaTab === 'emojis' ? 'text-primary' : 'text-muted-foreground hover:text-foreground'
            )}
            title={t('Pilih emoji')}
          >
            <Smile className="w-5 h-5" />
          </button>
        </div>
      </PopoverTrigger>
      <PopoverContent
        side="top"
        align="end"
        sideOffset={14}
        className="w-[490px] max-w-[96vw] h-[480px] p-0 bg-background border border-border text-foreground shadow-2xl rounded-2xl select-none z-50 flex flex-col overflow-hidden"
      >
        {/* Header: Segmented Tabs & Search Bar */}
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
                <Smile className="w-4 h-4 text-primary" />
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
                ✕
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

        {/* Body: Left Server Rail & Right Media Grid */}
        <div className="flex-1 flex min-h-0 overflow-hidden bg-background">
          {/* Left Server Rail */}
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

          {/* Right Content Area */}
          <div className="flex-1 overflow-y-auto p-3 custom-scrollbar">
            {activeMediaTab === 'emojis' && (
              <MediaPickerEmojiTab
                activeColony={activeColony}
                serverDbEmojis={serverDbEmojis}
                mediaSearchQuery={mediaSearchQuery}
                onSelectEmoji={onSelectEmoji}
                onOpenChange={onOpenChange}
                onOpenQuickAddEmoji={onOpenQuickAddEmoji}
                setHoveredEmoji={setHoveredEmoji}
                t={t}
              />
            )}

            {/* STICKERS TAB CONTENT */}
            {activeMediaTab === 'stickers' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-2xs font-bold uppercase tracking-wider text-muted-foreground">
                    {t('{{colony}} — Stiker ({{count}})', {
                      colony: activeColony?.name || 'Colony',
                      count: serverDbStickers.length,
                    })}
                  </span>
                  <button
                    type="button"
                    onClick={onOpenQuickAddSticker}
                    className="text-xss text-foreground/80 hover:text-foreground hover:underline font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3 h-3" /> {t('Tambah')}
                  </button>
                </div>

                {serverDbStickers.length === 0 ? (
                  <div className="p-4 rounded-xl bg-muted/40 border border-border text-center text-xs text-muted-foreground">
                    {t('Belum ada stiker di colony ini.')}{' '}
                    <button
                      type="button"
                      onClick={onOpenQuickAddSticker}
                      className="text-foreground hover:underline font-semibold"
                    >
                      {t('Unggah stiker pertamamu!')}
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-2.5">
                    {serverDbStickers
                      .filter((s) => !mediaSearchQuery || s.name.toLowerCase().includes(mediaSearchQuery.toLowerCase()))
                      .map((sticker) => (
                        <button
                          key={sticker.id}
                          type="button"
                          onClick={() => {
                            onSendSticker(sticker);
                            onOpenChange(false);
                          }}
                          onMouseEnter={() => setHoveredSticker(sticker)}
                          className="aspect-square rounded-xl bg-card hover:bg-accent/40 border border-border p-2 flex flex-col items-center justify-center gap-1 transition-all hover:scale-105 active:scale-95 cursor-pointer group shadow-xs"
                          title={sticker.name}
                        >
                          <img
                            src={sticker.url}
                            alt={sticker.name}
                            className="w-16 h-16 object-contain filter drop-shadow group-hover:scale-110 transition-transform"
                            loading="lazy"
                          />
                          <span className="text-xss font-medium text-foreground/90 truncate max-w-full">
                            {sticker.name}
                          </span>
                        </button>
                      ))}
                  </div>
                )}
              </div>
            )}

            {activeMediaTab === 'gifs' && (
              <MediaPickerGifTab
                selectedGifCategory={selectedGifCategory}
                setSelectedGifCategory={setSelectedGifCategory}
                apiGifs={apiGifs}
                isLoadingGifs={isLoadingGifs}
                mediaSearchQuery={mediaSearchQuery}
                onSendGif={onSendGif}
                onOpenChange={onOpenChange}
              />
            )}
          </div>
        </div>

        {/* Bottom Preview Bar */}
        <div className="h-11 bg-muted/30 border-t border-border px-3 flex items-center justify-between text-xs text-muted-foreground shrink-0">
          {activeMediaTab === 'emojis' && (
            hoveredEmoji ? (
              <div className="flex items-center gap-2">
                {hoveredEmoji.url.startsWith('http') || hoveredEmoji.url.startsWith('data:') ? (
                  <img src={hoveredEmoji.url} alt={hoveredEmoji.name} className="w-6 h-6 object-contain" />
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
                <img src={hoveredSticker.url} alt={hoveredSticker.name} className="w-6 h-6 object-contain" />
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
      </PopoverContent>
    </Popover>
  );
}
