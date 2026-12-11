import { useState, useEffect } from 'react';
import type { Colony } from '@/features/chat/domain/entities/chat-types';
import type { DiscordEmoji, DiscordSticker } from '@/features/chat/domain/entities/anticeil-media-data';
import { colonyApi } from '@/features/chat/data/datasources/chat-api';
import { toast } from 'sonner';
import { translate as t } from '@/core/i18n/index';
import { hasCrossColonyEmojiAccess } from '@/features/billing/lib/plan-entitlements';
import { mergeServerEmojis } from '@/features/media/domain/usecases/merge-server-emojis';
import { resolveEmojiCode } from '@/features/media/domain/usecases/resolve-emoji-code';

interface UseMediaModalsOptions {
  activeColony: Colony | undefined;
}

export function useMediaModals({ activeColony }: UseMediaModalsOptions) {
  // Media Picker state
  const [isMediaPickerOpen, setIsMediaPickerOpen] = useState(false);
  const [activeMediaTab, setActiveMediaTab] = useState<'gifs' | 'stickers' | 'emojis'>('emojis');
  const [mediaSearchQuery, setMediaSearchQuery] = useState('');
  const [selectedGifCategory, setSelectedGifCategory] = useState<string | null>(null);

  // Server Media DB state
  const [serverDbEmojis, setServerDbEmojis] = useState<DiscordEmoji[]>([]);
  const [serverDbStickers, setServerDbStickers] = useState<DiscordSticker[]>([]);
  const [isLoadingServerMedia, setIsLoadingServerMedia] = useState(false);

  // Quick Add Emoji state
  const [isQuickAddEmojiOpen, setIsQuickAddEmojiOpen] = useState(false);
  const [quickEmojiName, setQuickEmojiName] = useState('');
  const [quickEmojiUrl, setQuickEmojiUrl] = useState('');
  const [quickEmojiCode, setQuickEmojiCode] = useState('');

  // Quick Add Sticker state
  const [isQuickAddStickerOpen, setIsQuickAddStickerOpen] = useState(false);
  const [quickStickerName, setQuickStickerName] = useState('');
  const [quickStickerUrl, setQuickStickerUrl] = useState('');

  const [isSubmittingServerMedia, setIsSubmittingServerMedia] = useState(false);

  // Load Server Emojis and Stickers from DB for active server (+ Cross-Colony Emojis for Pollen+)
  useEffect(() => {
    if (!activeColony?.id) {
      setServerDbEmojis([]);
      setServerDbStickers([]);
      return;
    }
    let mounted = true;
    const loadServerMedia = async () => {
      try {
        setIsLoadingServerMedia(true);
        const [emojis, usable, stickers] = await Promise.all([
          colonyApi.getServerEmojis(activeColony.id),
          colonyApi.getUsableEmojis(),
          colonyApi.getServerStickers(activeColony.id),
        ]);
        if (mounted) {
          const canCross = hasCrossColonyEmojiAccess() || usable.crossColonyUnlocked;
          setServerDbEmojis(
            mergeServerEmojis({
              activeEmojis: emojis,
              usableEmojis: usable.emojis,
              canCrossColony: canCross,
            }),
          );
          setServerDbStickers(stickers || []);
        }
      } catch (err) {
        console.warn('Failed to load colony emojis/stickers', activeColony.id, err);
      } finally {
        if (mounted) setIsLoadingServerMedia(false);
      }
    };
    loadServerMedia();
    return () => {
      mounted = false;
    };
  }, [activeColony?.id, isMediaPickerOpen]);

  const handleQuickAddEmoji = async () => {
    if (!activeColony?.id || !quickEmojiName.trim() || !quickEmojiUrl.trim()) return;
    try {
      setIsSubmittingServerMedia(true);
      const code = resolveEmojiCode({ explicitCode: quickEmojiCode, name: quickEmojiName });
      const created = await colonyApi.addServerEmoji(activeColony.id, {
        name: quickEmojiName.trim(),
        code,
        url: quickEmojiUrl.trim(),
      });
      if (created) {
        setServerDbEmojis((prev) => [...prev, created]);
        toast.success(t('Emoji {{code}} berhasil disimpan ke database colony! ✨', { code }));
        setQuickEmojiName('');
        setQuickEmojiUrl('');
        setQuickEmojiCode('');
        setIsQuickAddEmojiOpen(false);
      }
    } catch {
      toast.error(t('Gagal menambahkan emoji colony'));
    } finally {
      setIsSubmittingServerMedia(false);
    }
  };

  const handleQuickAddSticker = async () => {
    if (!activeColony?.id || !quickStickerName.trim() || !quickStickerUrl.trim()) return;
    try {
      setIsSubmittingServerMedia(true);
      const created = await colonyApi.addServerSticker(activeColony.id, {
        name: quickStickerName.trim(),
        url: quickStickerUrl.trim(),
      });
      if (created) {
        setServerDbStickers((prev) => [...prev, created]);
        toast.success(t('Stiker {{name}} berhasil disimpan ke database colony! 🏷️', { name: quickStickerName }));
        setQuickStickerName('');
        setQuickStickerUrl('');
        setIsQuickAddStickerOpen(false);
      }
    } catch {
      toast.error(t('Gagal menambahkan stiker colony'));
    } finally {
      setIsSubmittingServerMedia(false);
    }
  };

  return {
    // Media Picker
    isMediaPickerOpen,
    setIsMediaPickerOpen,
    activeMediaTab,
    setActiveMediaTab,
    mediaSearchQuery,
    setMediaSearchQuery,
    selectedGifCategory,
    setSelectedGifCategory,

    // Server Media DB
    serverDbEmojis,
    setServerDbEmojis,
    serverDbStickers,
    setServerDbStickers,
    isLoadingServerMedia,

    // Quick Add Emoji
    isQuickAddEmojiOpen,
    setIsQuickAddEmojiOpen,
    quickEmojiName,
    setQuickEmojiName,
    quickEmojiUrl,
    setQuickEmojiUrl,
    quickEmojiCode,
    setQuickEmojiCode,
    handleQuickAddEmoji,

    // Quick Add Sticker
    isQuickAddStickerOpen,
    setIsQuickAddStickerOpen,
    quickStickerName,
    setQuickStickerName,
    quickStickerUrl,
    setQuickStickerUrl,
    handleQuickAddSticker,

    isSubmittingServerMedia,
  };
}
