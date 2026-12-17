import React, { useState } from 'react';
import type { ColonyChannel, ColonyChannelType } from '@/core/types';
import { COLONY_LIMITS } from '@/core/types/index';

import { channelsApi as channelApi } from '@/shared/api/channels/channels-api';
import { useMutation } from '@tanstack/react-query';
import { categoriesApi, type ColonyCategory } from '@/shared/api/channels/categories-api.ts';
import { toast } from 'sonner';

interface UseChannelCreateModalOptions {
  activeColonyId: string;
  channels: ColonyChannel[];
  setChannels: React.Dispatch<React.SetStateAction<ColonyChannel[]>>;
  setActiveChannelId: (id: string) => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function useChannelCreateModal({
  activeColonyId,
  channels,
  setChannels,
  setActiveChannelId,
  t,
}: UseChannelCreateModalOptions) {

  const { mutateAsync: createChannelAsync } = useMutation({
    mutationFn: (payload: Parameters<typeof channelApi.createChannel>[0]) =>
      channelApi.createChannel(payload),
  });
  const createChannel = (payload: Parameters<typeof channelApi.createChannel>[0]) =>
    createChannelAsync(payload);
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
      const created = await createChannel({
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
  };
}
