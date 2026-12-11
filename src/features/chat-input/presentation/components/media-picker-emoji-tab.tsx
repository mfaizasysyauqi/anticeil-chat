import { Plus } from 'lucide-react';
import { STANDARD_UNICODE_EMOJIS, DiscordEmoji } from '@/features/chat/domain/entities/anticeil-media-data';
import type { Colony } from '@/features/chat/domain/entities/chat-types';

interface MediaPickerEmojiTabProps {
  activeColony: Colony | null;
  serverDbEmojis: DiscordEmoji[];
  mediaSearchQuery: string;
  onSelectEmoji: (emoji: DiscordEmoji) => void;
  onOpenChange: (open: boolean) => void;
  onOpenQuickAddEmoji: () => void;
  setHoveredEmoji: (emoji: DiscordEmoji | null) => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function MediaPickerEmojiTab({
  activeColony,
  serverDbEmojis,
  mediaSearchQuery,
  onSelectEmoji,
  onOpenChange,
  onOpenQuickAddEmoji,
  setHoveredEmoji,
  t,
}: MediaPickerEmojiTabProps) {
  return (
    <div className="space-y-4">
      <div>
        <div className="flex items-center justify-between mb-2">
          <span className="text-2xs font-bold uppercase tracking-wider text-muted-foreground">
            {t('{{colony}} — Kustom ({{count}})', {
              colony: activeColony?.name || 'Colony',
              count: serverDbEmojis.length,
            })}
          </span>
          <button
            type="button"
            onClick={onOpenQuickAddEmoji}
            className="text-xss text-foreground/80 hover:text-foreground hover:underline font-semibold flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3 h-3" /> {t('Tambah')}
          </button>
        </div>

        {serverDbEmojis.length === 0 ? (
          <div className="p-3 rounded-xl bg-muted/40 border border-border text-center text-xs text-muted-foreground">
            {t('Belum ada emoji kustom di colony ini.')}{' '}
            <button
              type="button"
              onClick={onOpenQuickAddEmoji}
              className="text-foreground hover:underline font-semibold"
            >
              {t('Klik untuk menambahkan!')}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-8 gap-1.5">
            {serverDbEmojis
              .filter((e) => !mediaSearchQuery || e.name.toLowerCase().includes(mediaSearchQuery.toLowerCase()))
              .map((emoji: any) => (
                <button
                  key={emoji.id}
                  type="button"
                  onClick={() => {
                    onSelectEmoji(emoji);
                    onOpenChange(false);
                  }}
                  onMouseEnter={() => setHoveredEmoji(emoji)}
                  className="w-10 h-10 rounded-lg hover:bg-accent/50 flex items-center justify-center transition-all hover:scale-110 active:scale-95 cursor-pointer relative group"
                  title={emoji.hubName ? `${emoji.code} • ${emoji.hubName}` : emoji.code}
                >
                  {emoji.url.startsWith('http') || emoji.url.startsWith('data:') ? (
                    <img src={emoji.url} alt={emoji.name} className="w-7 h-7 object-contain" />
                  ) : (
                    <span className="text-2xl">{emoji.url}</span>
                  )}
                </button>
              ))}
          </div>
        )}
      </div>

      <div>
        <span className="text-2xs font-bold uppercase tracking-wider text-muted-foreground block mb-2">
          {t('Standard Emojis')}
        </span>
        <div className="grid grid-cols-8 gap-1.5">
          {STANDARD_UNICODE_EMOJIS.filter(
            (e) => !mediaSearchQuery || e.name.toLowerCase().includes(mediaSearchQuery.toLowerCase()),
          ).map((emoji) => (
            <button
              key={emoji.id}
              type="button"
              onClick={() => {
                onSelectEmoji(emoji);
                onOpenChange(false);
              }}
              onMouseEnter={() => setHoveredEmoji(emoji)}
              className="w-10 h-10 rounded-lg hover:bg-accent/50 flex items-center justify-center transition-all hover:scale-110 active:scale-95 cursor-pointer text-2xl select-none"
              title={emoji.code}
            >
              {emoji.url}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export type { MediaPickerEmojiTabProps };
