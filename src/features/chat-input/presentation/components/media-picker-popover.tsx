import { useState, useEffect } from 'react';
import { Plus } from 'lucide-react';
import {
  Popover,
  PopoverContent,
} from '@/shared/ui/popover';
import { useTranslation } from '@/core/i18n/index';
import {
  DiscordEmoji,
  DiscordSticker,
  DiscordGifItem,
} from '@/features/chat/domain/entities/anticeil-media-data';
import type { Colony } from '@/features/chat/domain/entities/chat-types';
import { colonyApi } from '@/features/chat/data/datasources/chat-api';
import { MediaPickerEmojiTab } from '@/features/chat-input/presentation/components/media-picker-emoji-tab';
import { MediaPickerGifTab } from '@/features/chat-input/presentation/components/media-picker-gif-tab';
import {
  MediaPickerTrigger,
  MediaPickerHeader,
  MediaPickerPreviewBar,
} from '@/features/chat-input/presentation/components/media-picker-chrome';
import { MediaPickerServerRail } from '@/features/chat-input/presentation/components/media-picker-server-rail';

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
      <MediaPickerTrigger
        open={open}
        onOpenChange={onOpenChange}
        activeMediaTab={activeMediaTab}
        setActiveMediaTab={setActiveMediaTab}
        setMediaSearchQuery={setMediaSearchQuery}
        setSelectedGifCategory={setSelectedGifCategory}
        hideGifsAndStickers={hideGifsAndStickers}
      />
      <PopoverContent
        side="top"
        align="end"
        sideOffset={14}
        className="w-[490px] max-w-[96vw] h-[480px] p-0 bg-background border border-border text-foreground shadow-2xl rounded-2xl select-none z-50 flex flex-col overflow-hidden"
      >
        {/* Header: Segmented Tabs & Search Bar */}
        <MediaPickerHeader
          activeMediaTab={activeMediaTab}
          setActiveMediaTab={setActiveMediaTab}
          mediaSearchQuery={mediaSearchQuery}
          setMediaSearchQuery={setMediaSearchQuery}
          selectedGifCategory={selectedGifCategory}
          setSelectedGifCategory={setSelectedGifCategory}
          hideGifsAndStickers={hideGifsAndStickers}
        />

        {/* Body: Left Server Rail & Right Media Grid */}
        <div className="flex-1 flex min-h-0 overflow-hidden bg-background">
          {/* Left Server Rail */}
          <MediaPickerServerRail
            activeColony={activeColony}
            activeMediaTab={activeMediaTab}
            onOpenQuickAddEmoji={onOpenQuickAddEmoji}
            onOpenQuickAddSticker={onOpenQuickAddSticker}
          />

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
        <MediaPickerPreviewBar
          activeMediaTab={activeMediaTab}
          hoveredEmoji={hoveredEmoji}
          hoveredSticker={hoveredSticker}
          selectedGifCategory={selectedGifCategory}
          setSelectedGifCategory={setSelectedGifCategory}
        />
      </PopoverContent>
    </Popover>
  );
}
