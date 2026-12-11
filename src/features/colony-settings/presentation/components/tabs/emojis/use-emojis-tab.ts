import type { Dispatch, SetStateAction } from 'react';
import { toast } from 'sonner';
import type { Colony, CommunityCustomEmoji } from '@/features/chat/domain/entities/chat-types';
import { colonyApi } from '@/features/colonies/api/colonies-api';

interface UseEmojisTabParams {
  activeColony: Colony;
  maxEmojiSlots: number;
  serverEmojis: CommunityCustomEmoji[];
  setServerEmojis: Dispatch<SetStateAction<CommunityCustomEmoji[]>>;
  onUpdateColony: (colonyId: string, updates: Partial<Colony>) => Promise<void>;
  t: (key: string, params?: Record<string, any>) => string;
  editingEmojiName: string;
  setEditingEmojiId: Dispatch<SetStateAction<string | null>>;
}

export function useEmojisTab({
  activeColony,
  maxEmojiSlots,
  serverEmojis,
  setServerEmojis,
  onUpdateColony,
  t,
  editingEmojiName,
  setEditingEmojiId,
}: UseEmojisTabParams) {
  const handleFileUpload = (files: FileList | null) => {
    if (!files || files.length === 0) return;

    const remainingSlots = maxEmojiSlots - serverEmojis.length;
    if (remainingSlots <= 0) {
      toast.error(t('Batas maksimal {{limit}} emoji telah tercapai.', { limit: maxEmojiSlots }));
      return;
    }

    const filesToProcess = Array.from(files).slice(0, remainingSlots);

    filesToProcess.forEach((file) => {
      if (file.size > 2 * 1024 * 1024) {
        toast.error(
          t('File {{file}} melebihi batas 256 KB / 2 MB. Dilewati.', { file: file.name }),
        );
        return;
      }

      const reader = new FileReader();
      reader.onload = async (e) => {
        const url = e.target?.result as string;
        if (url) {
          const rawName = file.name.split('.')[0] || 'custom_emoji';
          const cleanName = rawName
            .toLowerCase()
            .replace(/[^a-z0-9_]/g, '')
            .slice(0, 32);

          try {
            const created = await colonyApi.addServerEmoji(activeColony.id, {
              name: cleanName || 'emoji',
              code: `:${cleanName || 'emoji'}:`,
              url,
            });

            const emItem: CommunityCustomEmoji = {
              id: created?.id || `emoji_${Date.now()}`,
              name: cleanName || 'emoji',
              url,
              char: '',
            };

            setServerEmojis((prev) => {
              const next = [...prev, emItem];
              onUpdateColony(activeColony.id, { emojis: next }).catch(() => {});
              return next;
            });
            toast.success(t('Emoji :{{name}}: berhasil diunggah! ✨', { name: cleanName }));
          } catch {
            toast.error(t('Gagal mengunggah emoji ke colony.'));
          }
        }
      };
      reader.readAsDataURL(file);
    });
  };

  const handleAddPreset = async (name: string, char: string) => {
    if (serverEmojis.length >= maxEmojiSlots) {
      toast.error(t('Batas maksimal {{limit}} emoji telah tercapai.', { limit: maxEmojiSlots }));
      return;
    }
    try {
      const created = await colonyApi.addServerEmoji(activeColony.id, {
        name,
        code: `:${name}:`,
        url: '',
      });
      const newEm: CommunityCustomEmoji = {
        id: created?.id || `emoji_${Date.now()}`,
        name,
        char,
      };
      setServerEmojis((prev) => {
        const next = [...prev, newEm];
        onUpdateColony(activeColony.id, { emojis: next }).catch(() => {});
        return next;
      });
      toast.success(t('Emoji :{{name}}: berhasil ditambahkan!', { name }));
    } catch {
      toast.error(t('Gagal menambahkan preset emoji.'));
    }
  };

  const handleRenameEmoji = async (em: CommunityCustomEmoji) => {
    const clean = editingEmojiName.toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 32);
    if (!clean) {
      toast.error(t('Nama emoji tidak valid'));
      return;
    }
    try {
      await colonyApi.updateServerEmoji(activeColony.id, em.id, { name: clean });
      const next = serverEmojis.map((e) => (e.id === em.id ? { ...e, name: clean } : e));
      setServerEmojis(next);
      await onUpdateColony(activeColony.id, { emojis: next });
      setEditingEmojiId(null);
      toast.success(t('Emoji diubah menjadi :{{value}}:', { value: clean }));
    } catch {
      toast.error(t('Gagal mengubah nama emoji.'));
    }
  };

  const handleDeleteEmoji = async (em: CommunityCustomEmoji) => {
    try {
      await colonyApi.deleteServerEmoji(activeColony.id, em.id);
      const next = serverEmojis.filter((e) => e.id !== em.id);
      setServerEmojis(next);
      await onUpdateColony(activeColony.id, { emojis: next });
      toast.success(t('Emoji :{{name}}: berhasil dihapus.', { name: em.name }));
    } catch {
      toast.error(t('Gagal menghapus emoji.'));
    }
  };

  return {
    handleFileUpload,
    handleAddPreset,
    handleRenameEmoji,
    handleDeleteEmoji,
  };
}
