import { useState } from 'react';
import type { ColonyChannel, ColonyChannelType } from '@/core/types';

import { channelsApi as channelApi } from '@/shared/api/channels/channels-api';
import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';

interface UseChannelEditModalOptions {
  channels: ColonyChannel[];
  setChannels: React.Dispatch<React.SetStateAction<ColonyChannel[]>>;
  activeChannelId: string;
  setActiveChannelId: (id: string) => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function useChannelEditModal({
  channels,
  setChannels,
  activeChannelId,
  setActiveChannelId,
  t,
}: UseChannelEditModalOptions) {

  const { mutateAsync: updateChannelAsync } = useMutation({
    mutationFn: (params: {
      channelId: string;
      updates: Parameters<typeof channelApi.updateChannel>[1];
    }) => channelApi.updateChannel(params.channelId, params.updates),
  });
  const updateChannel = (
    channelId: string,
    updates: Parameters<typeof channelApi.updateChannel>[1],
  ) => updateChannelAsync({ channelId, updates });

  const { mutateAsync: deleteChannelAsync } = useMutation({
    mutationFn: (id: string) => channelApi.deleteChannel(id),
  });
  const deleteChannel = (id: string) => deleteChannelAsync(id);
  // Edit Channel Modal
  const [channelToEdit, setChannelToEdit] = useState<ColonyChannel | null>(null);
  const [editChannelName, setEditChannelName] = useState('');
  const [editChannelDesc, setEditChannelDesc] = useState('');
  const [editChannelType, setEditChannelType] = useState<ColonyChannelType>('text');

  // Delete Channel Modal
  const [channelToDelete, setChannelToDelete] = useState<ColonyChannel | null>(null);

  // Channel Settings Dialog
  const [channelForSettings, setChannelForSettings] = useState<ColonyChannel | null>(null);

  // Webhook Dialog
  const [isWebhookDialogOpen, setIsWebhookDialogOpen] = useState(false);

  // Open Edit Channel
  const handleOpenEditChannel = (channel: ColonyChannel, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setChannelForSettings(channel);
  };

  // Update Channel Settings (from Settings dialog)
  const handleUpdateChannelSettings = async (channelId: string, updates: Partial<ColonyChannel>) => {
    try {
      const updated = await updateChannel(channelId, {
        name: updates.name,
        description: updates.description,
        type: updates.type,
        slowmode: updates.slowmode,
        contentVisibility: updates.contentVisibility,
        categoryId: updates.categoryId,
        categoryName: updates.categoryName,
        isAnnouncement: updates.isAnnouncement,
        defaultAutoArchiveDuration: updates.defaultAutoArchiveDuration,
        userLimit: updates.userLimit,
        bitrate: updates.bitrate,
        isPrivate: updates.isPrivate,
        permissionOverwrites: updates.permissionOverwrites,
        avatar: updates.avatar,
        iconUrl: (updates as any).iconUrl,
      } as any);
      const merged = { ...updated, ...updates };
      setChannels((prev) => {
        const next = prev.map((c) => (c.id === channelId ? { ...c, ...merged } : c));
        try {
          const dms = next.filter((c) => c.category === 'DIRECT MESSAGES');
          localStorage.setItem('anticeil_dm_channels_v2', JSON.stringify(dms));
        } catch {}
        return next;
      });
      setChannelForSettings((prev) =>
        prev && prev.id === channelId ? { ...prev, ...merged } : prev,
      );
      toast.success(t('Pengaturan channel berhasil disimpan!'));
    } catch (err) {
      console.error('Failed to update channel settings', err);
      toast.error(t('Gagal menyimpan perubahan channel'));
      throw err;
    }
  };

  // Move Channel Category (via Drag & Drop)
  const handleMoveChannelCategory = async (channelId: string, categoryId?: string, categoryName?: string) => {
    const before = channels.find((c) => c.id === channelId);
    try {
      setChannels((prev) =>
        prev.map((c) =>
          c.id === channelId
            ? { ...c, categoryId: categoryId || undefined, categoryName: categoryName || undefined }
            : c,
        ),
      );
      await updateChannel(channelId, {
        categoryId: categoryId || undefined,
        categoryName: categoryName || undefined,
      });
      toast.success(
        categoryName
          ? t('Channel dipindahkan ke {{category}}', { category: categoryName })
          : t('Channel dipindahkan ke Tanpa Kategori'),
      );
    } catch (err) {
      console.error('Failed to move channel category', err);
      if (before) {
        setChannels((prev) =>
          prev.map((c) =>
            c.id === channelId
              ? { ...c, categoryId: before.categoryId, categoryName: before.categoryName }
              : c,
          ),
        );
      }
      toast.error(t('Gagal memindahkan channel'));
    }
  };

  // Edit Channel Submit
  const handleEditChannelSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!channelToEdit || !editChannelName.trim()) return;

    try {
      const updated = await updateChannel(channelToEdit.id, {
        name: editChannelName.trim(),
        description: editChannelDesc.trim(),
        type: editChannelType,
      });
      setChannels((prev) =>
        prev.map((c) => (c.id === channelToEdit.id ? { ...c, ...updated, type: editChannelType } : c)),
      );
      setChannelToEdit(null);
      toast.success(t('Channel berhasil diperbarui!'));
    } catch (err) {
      console.error('Failed to edit channel', err);
      toast.error(t('Gagal memperbarui channel'));
    }
  };

  // Open Delete Channel Modal
  const handleOpenDeleteChannel = (channel: ColonyChannel, e: React.MouseEvent) => {
    e.stopPropagation();
    setChannelToDelete(channel);
  };

  // Delete Channel Confirm
  const handleDeleteChannelConfirm = async () => {
    if (!channelToDelete) return;
    const id = channelToDelete.id;
    try {
      await deleteChannel(id);
    } catch (err) {
      console.error('Failed to delete channel', err);
      toast.error(t('Gagal menghapus channel'));
      return;
    }
    setChannels((prev) => prev.filter((c) => c.id !== id));
    if (activeChannelId === id) {
      setActiveChannelId('');
    }
    setChannelToDelete(null);

    // Cascade clean local kanban storage & assignments
    try {
      localStorage.removeItem(`anticeil_kanban_${id}`);
      window.dispatchEvent(new CustomEvent('anticeil_channel_deleted', { detail: { channelId: id } }));
    } catch {}
  };

  return {
    // Edit
    channelToEdit,
    setChannelToEdit,
    editChannelName,
    setEditChannelName,
    editChannelDesc,
    setEditChannelDesc,
    editChannelType,
    setEditChannelType,
    handleOpenEditChannel,
    handleEditChannelSubmit,

    // Delete
    channelToDelete,
    setChannelToDelete,
    handleOpenDeleteChannel,
    handleDeleteChannelConfirm,

    // Settings
    channelForSettings,
    setChannelForSettings,
    handleUpdateChannelSettings,
    handleMoveChannelCategory,

    // Webhooks
    isWebhookDialogOpen,
    setIsWebhookDialogOpen,
  };
}
