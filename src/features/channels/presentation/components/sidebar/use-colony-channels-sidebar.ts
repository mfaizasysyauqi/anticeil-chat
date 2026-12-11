import { useState, useEffect, useMemo } from 'react';
import type { Colony, ColonyChannel } from '@/features/chat/domain/entities/chat-types';
import { resolveChannelType } from '@/features/chat/domain/entities/chat-types';
import { userSettingsApi } from '@/features/user-settings/data/datasources/user-settings-api';
import type { ColonyCategory } from '@/features/channels/data/datasources/categories-api';

interface UseColonyChannelsSidebarParams {
  activeColony: Colony | null;
  channels: ColonyChannel[];
  categories: ColonyCategory[];
  setCollapsedCategories: any;
  onMoveChannelCategory?: (channelId: string, categoryId?: string, categoryName?: string) => Promise<void> | void;
}

export function useColonyChannelsSidebar({
  activeColony,
  channels,
  categories,
  setCollapsedCategories,
  onMoveChannelCategory,
}: UseColonyChannelsSidebarParams) {
  const [editingCategory, setEditingCategory] = useState<ColonyCategory | null>(null);
  const [hideMutedChannels, setHideMutedChannels] = useState<boolean>(() =>
    Boolean(userSettingsApi.getCachedSettings()?.appearance?.hideMutedChannels),
  );
  const [draggingChannelId, setDraggingChannelId] = useState<string | null>(null);
  const [dragOverCategoryId, setDragOverCategoryId] = useState<string | null>(null);

  useEffect(() => {
    userSettingsApi
      .getSettings()
      .then((s) => {
        if (s?.appearance?.hideMutedChannels !== undefined) {
          setHideMutedChannels(Boolean(s.appearance.hideMutedChannels));
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const handleGlobalDragEnd = () => {
      setDraggingChannelId(null);
      setDragOverCategoryId(null);
    };
    window.addEventListener('dragend', handleGlobalDragEnd);
    window.addEventListener('mouseup', handleGlobalDragEnd);
    return () => {
      window.removeEventListener('dragend', handleGlobalDragEnd);
      window.removeEventListener('mouseup', handleGlobalDragEnd);
    };
  }, []);

  const handleMoveChannel = async (channelId: string, targetCatId?: string, targetCatName?: string) => {
    setDraggingChannelId(null);
    setDragOverCategoryId(null);
    const channel = colonyChannels.find((c) => c.id === channelId);
    if (!channel) return;
    const currentCatId = channel.categoryId || '';
    const targetId = targetCatId || '';
    if (currentCatId === targetId) return;

    if (onMoveChannelCategory) {
      await onMoveChannelCategory(channelId, targetCatId || undefined, targetCatName || undefined);
    }
  };

  const colonyChannels = useMemo(() => {
    const targetId = activeColony?.id || 'anticeil';
    const seen = new Set<string>();
    return channels
      .filter((c) => {
        const matches = (c.colonyId || 'anticeil') === targetId && !c.isDirectMessage;
        if (!matches) return false;
        if (seen.has(c.id)) return false;
        seen.add(c.id);
        return true;
      })
      .filter((c) => !hideMutedChannels || !c.isMuted)
      .map((c) => ({
        ...c,
        type: resolveChannelType(c),
      }));
  }, [channels, activeColony?.id, hideMutedChannels]);

  const colonyCategories = (categories || []).filter(
    (cat) => cat.colonyId === (activeColony?.id || 'anticeil'),
  );

  const getCategoryChannels = (cat: ColonyCategory) => {
    return colonyChannels.filter((c) => {
      if (c.categoryId === cat.id) return true;
      if (c.categoryName && c.categoryName.toUpperCase() === cat.name.toUpperCase()) return true;
      if (!c.categoryId || c.categoryId === '') {
        const defaultTextId = `cat_text_${activeColony?.id || 'anticeil'}`;
        const defaultVoiceId = `cat_voice_${activeColony?.id || 'anticeil'}`;
        const defaultForumId = `cat_forum_${activeColony?.id || 'anticeil'}`;
        const defaultKanbanId = `cat_kanban_${activeColony?.id || 'anticeil'}`;

        if (cat.id === defaultTextId && (c.type === 'text' || c.type === 'announcement' || c.isAnnouncement)) return true;
        if (cat.id === defaultVoiceId && (c.type === 'voice' || c.type === 'stage')) return true;
        if (cat.id === defaultForumId && c.type === 'forum') return true;
        if (cat.id === defaultKanbanId && c.type === 'kanban') return true;
      }
      return false;
    });
  };

  const uncategorizedChannels = colonyChannels.filter((c) => {
    const isClaimed = colonyCategories.some((cat) => {
      if (c.categoryId === cat.id) return true;
      if (c.categoryName && c.categoryName.toUpperCase() === cat.name.toUpperCase()) return true;
      if (!c.categoryId || c.categoryId === '') {
        const defaultTextId = `cat_text_${activeColony?.id || 'anticeil'}`;
        const defaultVoiceId = `cat_voice_${activeColony?.id || 'anticeil'}`;
        const defaultForumId = `cat_forum_${activeColony?.id || 'anticeil'}`;
        const defaultKanbanId = `cat_kanban_${activeColony?.id || 'anticeil'}`;

        if (cat.id === defaultTextId && (c.type === 'text' || c.type === 'announcement' || c.isAnnouncement)) return true;
        if (cat.id === defaultVoiceId && (c.type === 'voice' || c.type === 'stage')) return true;
        if (cat.id === defaultForumId && c.type === 'forum') return true;
        if (cat.id === defaultKanbanId && c.type === 'kanban') return true;
      }
      return false;
    });
    return !isClaimed;
  });

  const handleCollapseAll = () => {
    setCollapsedCategories((_prev: any) => {
      const next: any = { uncategorized: true };
      colonyCategories.forEach((c) => {
        next[c.id] = true;
      });
      return next;
    });
  };

  return {
    editingCategory,
    setEditingCategory,
    hideMutedChannels,
    setHideMutedChannels,
    draggingChannelId,
    setDraggingChannelId,
    dragOverCategoryId,
    setDragOverCategoryId,
    handleMoveChannel,
    colonyChannels,
    colonyCategories,
    getCategoryChannels,
    uncategorizedChannels,
    handleCollapseAll,
  };
}
