import type { RefObject } from 'react';
import { Gift, Send } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/shared/utils/index';
import { MediaPickerPopover } from '@/shared/ui/chat-input/media-picker-popover.tsx';
import { ChatAppsPopover } from '@/shared/ui/chat-input/chat-apps-popover.tsx';
import type { ColonyChannel, Colony } from '@/core/types';
import type { DiscordEmoji, DiscordSticker, DiscordGifItem } from '@/shared/contracts/media/anticeil-media-data';

interface ChatInputActionsProps {
  inputText: string;
  maxMessageChars: number;
  attachmentsCount: number;
  activeChannel: ColonyChannel | null;
  activeColony: Colony | null;
  currentUser?: any;
  requireAuth?: (action: () => void, title?: string, desc?: string) => void;
  onOpenGiftModal: () => void;
  onSendMessage: () => void;
  isMediaPickerOpen: boolean;
  setIsMediaPickerOpen: (open: boolean) => void;
  activeMediaTab: 'gifs' | 'stickers' | 'emojis';
  setActiveMediaTab: (tab: 'gifs' | 'stickers' | 'emojis') => void;
  mediaSearchQuery: string;
  setMediaSearchQuery: (q: string) => void;
  selectedGifCategory: string | null;
  setSelectedGifCategory: (cat: string | null) => void;
  serverDbEmojis: DiscordEmoji[];
  serverDbStickers: DiscordSticker[];
  onSelectEmoji: (emoji: DiscordEmoji) => void;
  onSendSticker: (sticker: DiscordSticker) => void;
  onSendGif: (gif: DiscordGifItem) => void;
  onOpenQuickAddEmoji: () => void;
  onOpenQuickAddSticker: () => void;
  hideGifsAndStickers: boolean;
  actionsRef: RefObject<HTMLDivElement | null>;
  isMultiline: boolean;
  isTemplatePopoverOpen: boolean;
  setIsTemplatePopoverOpen: (open: boolean) => void;
  appsSearchQuery: string;
  setAppsSearchQuery: (q: string) => void;
  onLaunchAntApp: (id: string) => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function ChatInputActions({
  inputText,
  maxMessageChars,
  attachmentsCount,
  activeChannel,
  activeColony,
  currentUser,
  requireAuth,
  onOpenGiftModal,
  onSendMessage,
  isMediaPickerOpen,
  setIsMediaPickerOpen,
  activeMediaTab,
  setActiveMediaTab,
  mediaSearchQuery,
  setMediaSearchQuery,
  selectedGifCategory,
  setSelectedGifCategory,
  serverDbEmojis,
  serverDbStickers,
  onSelectEmoji,
  onSendSticker,
  onSendGif,
  onOpenQuickAddEmoji,
  onOpenQuickAddSticker,
  hideGifsAndStickers,
  actionsRef,
  isMultiline,
  isTemplatePopoverOpen,
  setIsTemplatePopoverOpen,
  appsSearchQuery,
  setAppsSearchQuery,
  onLaunchAntApp,
  t,
}: ChatInputActionsProps) {
  return (
    <div ref={actionsRef} className={cn("flex items-center gap-2 shrink-0 mb-1", isMultiline && "ml-auto")}>
      {inputText.length > maxMessageChars && (
        <span
          className="text-xs font-mono font-bold text-destructive px-1 select-none transition-colors animate-pulse"
          title={`${inputText.length} / ${maxMessageChars} ${t('karakter')}`}
        >
          -{inputText.length - maxMessageChars}
        </span>
      )}

      <button
        type="button"
        onClick={() => {
          if (!currentUser && requireAuth) {
            requireAuth(
              () => onOpenGiftModal(),
              t('Kirim Hadiah'),
              t('Masuk ke Anticeil untuk mengirim hadiah ke teman atau anggota saluran.'),
            );
            return;
          }
          onOpenGiftModal();
        }}
        className="flex size-6 text-muted-foreground/90 hover:text-foreground items-center justify-center transition-colors cursor-pointer"
        title={t('Kirim Hadiah (Send a Gift)')}
      >
        <Gift className="size-5" />
      </button>

      <MediaPickerPopover
        open={isMediaPickerOpen}
        onOpenChange={(open) => {
          if (open && !currentUser && requireAuth) {
            requireAuth(
              () => setIsMediaPickerOpen(true),
              t('Stiker & Emoji'),
              t('Masuk ke Anticeil untuk mengirim stiker, GIF, dan emoji kustom.'),
            );
            return;
          }
          setIsMediaPickerOpen(open);
        }}
        activeMediaTab={activeMediaTab}
        setActiveMediaTab={setActiveMediaTab}
        mediaSearchQuery={mediaSearchQuery}
        setMediaSearchQuery={setMediaSearchQuery}
        selectedGifCategory={selectedGifCategory}
        setSelectedGifCategory={setSelectedGifCategory}
        activeColony={activeColony}
        serverDbEmojis={serverDbEmojis}
        serverDbStickers={serverDbStickers}
        onSelectEmoji={onSelectEmoji}
        onSendSticker={onSendSticker}
        onSendGif={onSendGif}
        onOpenQuickAddEmoji={onOpenQuickAddEmoji}
        onOpenQuickAddSticker={onOpenQuickAddSticker}
        hideGifsAndStickers={hideGifsAndStickers}
      />

      <div className="flex items-center">
        <ChatAppsPopover
          open={isTemplatePopoverOpen}
          onOpenChange={(open) => {
            if (open && !currentUser && requireAuth) {
              requireAuth(
                () => setIsTemplatePopoverOpen(true),
                t('Aplikasi'),
                t('Masuk ke Anticeil untuk meluncurkan aktivitas bersama.'),
              );
              return;
            }
            setIsTemplatePopoverOpen(open);
          }}
          appsSearchQuery={appsSearchQuery}
          setAppsSearchQuery={setAppsSearchQuery}
          onLaunchAntApp={onLaunchAntApp}
          isVoiceChannel={false}
        />
      </div>

      {(inputText.trim() || attachmentsCount > 0) && (
        <button
          type="button"
          onClick={() => {
            if (!currentUser && requireAuth) {
              requireAuth(
                () => onSendMessage(),
                t('Kirim Pesan'),
                t('Masuk ke Anticeil untuk mengirim pesan di saluran ini.'),
              );
              return;
            }
            if (inputText.length > maxMessageChars) {
              toast.error(
                t('Pesan melebihi batas karakter! Upgrade ke Anticeil Pollen / Nectar / Royal untuk mengirim hingga 4.000 karakter.'),
              );
              return;
            }
            onSendMessage();
          }}
          disabled={!activeChannel || inputText.length > maxMessageChars}
          className={cn(
            'size-6 ml-1 flex items-center justify-center transition-colors cursor-pointer animate-in zoom-in-75 duration-150',
            inputText.length > maxMessageChars
              ? 'text-muted-foreground/30 cursor-not-allowed'
              : 'text-primary hover:text-primary/80 disabled:opacity-40',
          )}
          title={
            inputText.length > maxMessageChars
              ? t('Pesan melebihi batas karakter')
              : t('Kirim Pesan (Enter)')
          }
        >
          <Send className="size-4 fill-current" />
        </button>
      )}
    </div>
  );
}

export type { ChatInputActionsProps };

