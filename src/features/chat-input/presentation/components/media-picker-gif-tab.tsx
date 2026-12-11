import { Loader2 } from 'lucide-react';
import {
  DISCORD_GIF_CATEGORIES,
  DISCORD_GIF_ITEMS,
  DiscordGifItem,
} from '@/features/chat/domain/entities/anticeil-media-data';

interface MediaPickerGifTabProps {
  selectedGifCategory: string | null;
  setSelectedGifCategory: (cat: string | null) => void;
  apiGifs: DiscordGifItem[];
  isLoadingGifs: boolean;
  mediaSearchQuery: string;
  onSendGif: (gif: DiscordGifItem) => void;
  onOpenChange: (open: boolean) => void;
}

export function MediaPickerGifTab({
  selectedGifCategory,
  setSelectedGifCategory,
  apiGifs,
  isLoadingGifs,
  mediaSearchQuery,
  onSendGif,
  onOpenChange,
}: MediaPickerGifTabProps) {
  if (selectedGifCategory) {
    return (
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-foreground capitalize flex items-center gap-1.5">
            #{selectedGifCategory}
            {isLoadingGifs && <Loader2 className="w-3 h-3 animate-spin text-muted-foreground" />}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {(apiGifs.length > 0
            ? apiGifs
            : DISCORD_GIF_ITEMS.filter((g) => g.category === selectedGifCategory)
          ).map((gif) => (
            <button
              key={gif.id}
              type="button"
              onClick={() => {
                onSendGif(gif);
                onOpenChange(false);
              }}
              className="rounded-xl overflow-hidden aspect-video bg-muted/60 relative group hover:ring-2 hover:ring-ring transition-all cursor-pointer"
            >
              <img src={gif.url} alt={gif.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
              <div className="absolute inset-0 bg-gradient-to-t from-scrim via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end p-2">
                <span className="text-xss font-semibold text-scrim-foreground truncate">{gif.title}</span>
              </div>
            </button>
          ))}
        </div>
      </div>
    );
  }

  if (mediaSearchQuery) {
    return (
      <div className="space-y-2">
        {isLoadingGifs && (
          <div className="flex items-center justify-center py-4">
            <Loader2 className="w-5 h-5 animate-spin text-primary" />
          </div>
        )}
        <div className="grid grid-cols-2 gap-2">
          {(apiGifs.length > 0
            ? apiGifs
            : DISCORD_GIF_ITEMS.filter(
                (g) =>
                  g.title.toLowerCase().includes(mediaSearchQuery.toLowerCase()) ||
                  g.category.toLowerCase().includes(mediaSearchQuery.toLowerCase()),
              )
          ).map((gif) => (
            <button
              key={gif.id}
              type="button"
              onClick={() => {
                onSendGif(gif);
                onOpenChange(false);
              }}
              className="rounded-xl overflow-hidden aspect-video bg-muted/60 relative group hover:ring-2 hover:ring-ring transition-all cursor-pointer"
            >
              <img src={gif.url} alt={gif.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
              <div className="absolute inset-0 bg-gradient-to-t from-scrim via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end p-2">
                <span className="text-xss font-semibold text-scrim-foreground truncate">{gif.title}</span>
              </div>
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-2.5">
      {DISCORD_GIF_CATEGORIES.map((cat) => (
        <button
          key={cat.id}
          type="button"
          onClick={() => setSelectedGifCategory(cat.id)}
          className="rounded-xl overflow-hidden aspect-[16/9] relative group hover:ring-2 hover:ring-ring transition-all cursor-pointer shadow-md"
        >
          {cat.coverUrl ? (
            <img
              src={cat.coverUrl}
              alt={cat.name}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform filter brightness-75 group-hover:brightness-90"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-tier-pollen/40 via-accent-orange/30 to-accent-pink/40 flex items-center justify-center">
              <svg className="w-8 h-8 text-tier-pollen fill-current opacity-80" viewBox="0 0 24 24">
                <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
              </svg>
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-scrim via-scrim/35 to-transparent flex items-end p-2.5">
            <span className="text-xs font-black text-scrim-foreground tracking-wide uppercase drop-shadow-md">
              {cat.name}
            </span>
          </div>
        </button>
      ))}
    </div>
  );
}

export type { MediaPickerGifTabProps };
