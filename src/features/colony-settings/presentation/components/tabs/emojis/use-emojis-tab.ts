import type { Dispatch, SetStateAction } from 'react';
import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';
import type { Colony, CommunityCustomEmoji } from '@/core/types';
import { colonyApi } from '@/shared/api/colonies/colonies-api';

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
  const addEmojiMutation = useMutation({
    mutationFn: (params: { colonyId: string; payload: { name: string; code: string; url: string } }) =>
      colonyApi.addServerEmoji(params.colonyId, params.payload),
  });

  const renameEmojiMutation = useMutation({
    mutationFn: (params: { colonyId: string; emojiId: string; name: string }) =>
      colonyApi.updateServerEmoji(params.colonyId, params.emojiId, { name: params.name }),
  });

  const deleteEmojiMutation = useMutation({
    mutationFn: (params: { colonyId: string; emojiId: string }) =>
      colonyApi.deleteServerEmoji(params.colonyId, params.emojiId),
  });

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
            const created = await addEmojiMutation.mutateAsync({
              colonyId: activeColony.id,
              payload: {
                name: cleanName || 'emoji',
                code: `:${cleanName || 'emoji'}:`,
                url,
              },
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
      const created = await addEmojiMutation.mutateAsync({
        colonyId: activeColony.id,
        payload: {
          name,
          code: `:${name}:`,
          url: '',
        },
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
      await renameEmojiMutation.mutateAsync({
        colonyId: activeColony.id,
        emojiId: em.id,
        name: clean,
      });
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
      await deleteEmojiMutation.mutateAsync({
        colonyId: activeColony.id,
        emojiId: em.id,
      });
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

