import React, { useState } from 'react';
import type { ColonyChannel, ColonyChannelType } from '@/chat/chat-types';
import { COLONY_LIMITS } from '@/core/types';
import { colonyApi } from '@/chat/chat-api';
import { categoriesApi, type ColonyCategory } from '../api/categories-api';
import { toast } from 'sonner';

interface UseChannelModalsOptions {
  activeColonyId: string;
  channels: ColonyChannel[];
  setChannels: React.Dispatch<React.SetStateAction<ColonyChannel[]>>;
  activeChannelId: string;
  setActiveChannelId: (id: string) => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function useChannelModals({
  activeColonyId,
  channels,
  setChannels,
  activeChannelId,
  setActiveChannelId,
  t,
}: UseChannelModalsOptions) {
  // Create Channel Modal
  const [isCreateChannelOpen, setIsCreateChannelOpen] = useState(false);
  const [newChannelName, setNewChannelName] = useState('');
  const [newChannelDesc, setNewChannelDesc] = useState('');
  const [newChannelCategory, setNewChannelCategory] = useState<'CHANNELS' | 'DIRECT MESSAGES'>('CHANNELS');
  const [newChannelType, setNewChannelType] = useState<ColonyChannelType>('text');
  const [newChannelIsPrivate, setNewChannelIsPrivate] = useState(false);
  const [targetCategoryId, setTargetCategoryId] = useState<string>('');

  // Category State & Modals
  const [categories, setCategories] = useState<ColonyCategory[]>(() => {
    return categoriesApi.getCategories(activeColonyId);
  });
  const [isCreateCategoryOpen, setIsCreateCategoryOpen] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');

  // Listen to category changes
  React.useEffect(() => {
    const refresh = () => setCategories(categoriesApi.getCategories(activeColonyId));
    refresh();
    window.addEventListener('anticeil_categories_changed', refresh);
    return () => window.removeEventListener('anticeil_categories_changed', refresh);
  }, [activeColonyId]);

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

  // Create Channel Submit
  const handleCreateChannelSubmit = async (e: React.FormEvent, stageModRoleIds?: string[]) => {
    e.preventDefault();
    if (!newChannelName.trim()) return;

    const colonyChannelCount = channels.filter((c) => !c.isDirectMessage && !c.isGroupDm).length;
    if (colonyChannelCount >= COLONY_LIMITS.MAX_CHANNELS) {
      toast.error(t('Maksimal {{limit}} channel per Colony telah tercapai.', { limit: COLONY_LIMITS.MAX_CHANNELS }));
      return;
    }

    const formattedName =
      newChannelType === 'voice'
        ? newChannelName.trim()
        : newChannelName.trim().toLowerCase().replace(/\s+/g, '-');

    const stageOverwrites =
      newChannelType === 'stage' && Array.isArray(stageModRoleIds) && stageModRoleIds.length > 0
        ? stageModRoleIds.map((roleId) => ({
            id: roleId,
            type: 'role' as const,
            name: roleId,
            allow: ['VIEW_CHANNEL', 'CONNECT', 'SPEAK', 'MANAGE_CHANNELS'],
            deny: [],
          }))
        : undefined;

    try {
      const created = await colonyApi.createChannel({
        name: formattedName,
        description: newChannelDesc.trim(),
        category: newChannelCategory,
        colonyId: activeColonyId === 'direct-messages' ? 'anticeil' : activeColonyId,
        type: newChannelType,
        isAnnouncement: newChannelType === 'announcement',
        isPrivate: newChannelIsPrivate,
        categoryId: targetCategoryId || undefined,
        categoryName: categories.find((c) => c.id === targetCategoryId)?.name || undefined,
        permissionOverwrites: stageOverwrites,
      });

      setChannels((prev) => {
        if (prev.some((c) => c.id === created.id)) return prev;
        return [...prev, created];
      });
      setActiveChannelId(created.id);
      setIsCreateChannelOpen(false);
      setNewChannelName('');
      setNewChannelDesc('');
      setNewChannelType('text');
      setNewChannelIsPrivate(false);
      setTargetCategoryId('');
      toast.success(t('Channel {{name}} berhasil dibuat!', { name: created.name }));
    } catch (err: any) {
      console.error('Failed to create channel', err);
      toast.error(err?.response?.data?.message || err?.message || t('Gagal membuat channel'));
    }
  };

  // Open Edit Channel
  const handleOpenEditChannel = (channel: ColonyChannel, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setChannelForSettings(channel);
  };

  // Update Channel Settings (from Settings dialog)
  const handleUpdateChannelSettings = async (channelId: string, updates: Partial<ColonyChannel>) => {
    try {
      const updated = await colonyApi.updateChannel(channelId, {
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
      await colonyApi.updateChannel(channelId, {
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
      const updated = await colonyApi.updateChannel(channelToEdit.id, {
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
      await colonyApi.deleteChannel(id);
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

  // Category Handlers
  const handleCreateCategorySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCategoryName.trim()) return;
    const cat = categoriesApi.createCategory(activeColonyId, newCategoryName.trim());
    setCategories((prev) => [...prev.filter((c) => c.id !== cat.id), cat]);
    setIsCreateCategoryOpen(false);
    setNewCategoryName('');
    toast.success(t('Kategori {{name}} berhasil dibuat!', { name: cat.name }));
  };

  const handleDeleteCategory = (categoryId: string) => {
    const deletedCat = categories.find((c) => c.id === categoryId);
    categoriesApi.deleteCategory(categoryId, activeColonyId);
    setCategories((prev) => prev.filter((c) => c.id !== categoryId));
    setChannels((prev) =>
      prev.map((c) => {
        const matchesId = c.categoryId === categoryId;
        const matchesName = deletedCat && c.categoryName && c.categoryName.toUpperCase() === deletedCat.name.toUpperCase();
        const matchesDefaultText = categoryId === `cat_text_${activeColonyId}` && (!c.categoryId || c.categoryId === categoryId) && c.type === 'text';
        const matchesDefaultVoice = categoryId === `cat_voice_${activeColonyId}` && (!c.categoryId || c.categoryId === categoryId) && c.type === 'voice';
        const matchesDefaultForum = categoryId === `cat_forum_${activeColonyId}` && (!c.categoryId || c.categoryId === categoryId) && c.type === 'forum';
        const matchesDefaultKanban = categoryId === `cat_kanban_${activeColonyId}` && (!c.categoryId || c.categoryId === categoryId) && c.type === 'kanban';

        if (matchesId || matchesName || matchesDefaultText || matchesDefaultVoice || matchesDefaultForum || matchesDefaultKanban) {
          return { ...c, categoryId: undefined, categoryName: undefined };
        }
        return c;
      })
    );
    toast.success(t('Kategori berhasil dihapus'));
  };

  const handleUpdateCategory = (categoryId: string, name: string) => {
    const cat = categories.find((c) => c.id === categoryId);
    if (!cat) return;
    const updated = { ...cat, name: name.trim().toUpperCase() };
    categoriesApi.updateCategory(updated);
    setCategories((prev) => prev.map((c) => (c.id === categoryId ? updated : c)));
    toast.success(t('Kategori berhasil diubah menjadi {{name}}', { name: updated.name }));
  };

  return {
    // Categories
    categories,
    isCreateCategoryOpen,
    setIsCreateCategoryOpen,
    newCategoryName,
    setNewCategoryName,
    targetCategoryId,
    setTargetCategoryId,
    handleCreateCategorySubmit,
    handleDeleteCategory,
    handleUpdateCategory,

    // Create
    isCreateChannelOpen,
    setIsCreateChannelOpen,
    newChannelName,
    setNewChannelName,
    newChannelDesc,
    setNewChannelDesc,
    newChannelCategory,
    setNewChannelCategory,
    newChannelType,
    setNewChannelType,
    newChannelIsPrivate,
    setNewChannelIsPrivate,
    handleCreateChannelSubmit,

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
