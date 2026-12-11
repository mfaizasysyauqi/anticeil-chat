import type { ColonyChannel, Colony, ColonyMember, ColonyCustomRole } from '@/features/chat/domain/entities/chat-types';
import type { DiscordEmoji, DiscordSticker, DiscordGifItem } from '@/features/chat/domain/entities/anticeil-media-data';

export interface ChatInputBarProps {
  activeChannel: ColonyChannel | null;
  activeColony: Colony | null;
  members?: ColonyMember[];
  roles?: ColonyCustomRole[];
  currentUser?: any;
  channelPaddingClass?: string;
  stagedAttachment: { name: string; size?: string; url?: string; type?: string } | null;
  setStagedAttachment: (attachment: any) => void;
  stagedAttachments?: any[];
  setStagedAttachments?: React.Dispatch<React.SetStateAction<any[]>>;
  inputText: string;
  setInputText: (text: string) => void;
  onSendMessage: () => void;
  onFileSelect: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onOpenGiftModal: () => void;
  onOpenSubscriptionModal?: () => void;
  onOpenCreateThreadModal?: () => void;
  onScheduleMessage?: (scheduledDate: Date, customText?: string) => Promise<void> | void;
  onSubmitPoll?: (
    question: string,
    options: Array<{ text: string; emoji?: string }> | string[],
    allowMultiple?: boolean,
    durationHours?: number,
  ) => void;
  // Media Picker props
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
  // Apps props
  isTemplatePopoverOpen: boolean;
  setIsTemplatePopoverOpen: (open: boolean) => void;
  replyingTo?: { id: string; senderName: string; content: string; senderId?: string; senderUsername?: string } | null;
  onCancelReply?: () => void;
  appsSearchQuery: string;
  setAppsSearchQuery: (q: string) => void;
  onLaunchActivity: (id: string) => void;
  onSendVoiceNote?: (blob: Blob, durationSeconds: number) => void;
  hideGifsAndStickers?: boolean;
  requireAuth?: (action: () => void, title?: string, desc?: string) => void;
  t: (key: string, params?: Record<string, any>) => string;
}
