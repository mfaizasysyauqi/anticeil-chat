import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { useTranslation } from '@/core/i18n';
import type { Colony } from '@/core/types';
import type { RailFriendItem } from '@/shared/utils/colonies/derive-rail-friends';
import { formatUnreadBadge } from '@/shared/utils/rail-utils';
import type { RailFolder } from '@/shared/hooks/colonies/use-rail-folders-state';

interface UseRailFolderDndOptions {
  currentFolders: RailFolder[];
  updateCurrentFolders: (folders: RailFolder[]) => void;
  isFriendsMode: boolean;
  friendList: RailFriendItem[];
  otherServers: Colony[];
  unreadCounts?: Record<string, number | string>;
}

export function useRailFolderDnd({
  currentFolders,
  updateCurrentFolders,
  isFriendsMode,
  friendList,
  otherServers,
  unreadCounts,
}: UseRailFolderDndOptions) {
  const { t } = useTranslation();

  // Drag and drop state
  const [draggedItemId, setDraggedItemId] = useState<string | null>(null);
  const [draggedFromFolderId, setDraggedFromFolderId] = useState<string | null>(null);
  const [dragOverTargetId, setDragOverTargetId] = useState<string | null>(null);
  const [dragOverFolderId, setDragOverFolderId] = useState<string | null>(null);

  const allCurrentItems = isFriendsMode ? friendList : otherServers;

  const validFolders = useMemo(() => {
    return currentFolders
      .map((f) => ({
        ...f,
        itemIds: f.itemIds.filter((id) => allCurrentItems.some((it) => it.id === id)),
      }))
      .filter((f) => f.itemIds.length > 0);
  }, [currentFolders, allCurrentItems]);

  const handleDropOnItem = (sourceId: string, targetId: string, sourceFolderId: string | null) => {
    setDragOverTargetId(null);
    setDragOverFolderId(null);
    setDraggedItemId(null);
    setDraggedFromFolderId(null);
    if (!sourceId || !targetId || sourceId === targetId) return;

    // Check if target is inside an existing folder
    const targetFolder = currentFolders.find((f) => f.itemIds.includes(targetId));
    if (targetFolder) {
      handleDropOnFolder(sourceId, targetFolder.id, sourceFolderId);
      return;
    }

    // Both are standalone or source is from folder
    let nextFolders = currentFolders
      .map((f) => {
        if (sourceFolderId && f.id === sourceFolderId) {
          return { ...f, itemIds: f.itemIds.filter((id) => id !== sourceId) };
        }
        return f;
      })
      .filter((f) => f.itemIds.length > 0);

    const sourceItem = allCurrentItems.find((x) => x.id === sourceId);
    const targetItem = allCurrentItems.find((x) => x.id === targetId);
    const folderName = targetItem && sourceItem ? `${targetItem.name}, ${sourceItem.name}` : t('Folder');

    const newFolder: RailFolder = {
      id: `folder-${Date.now()}`,
      name: folderName,
      itemIds: [targetId, sourceId],
      expanded: false,
    };

    nextFolders.push(newFolder);
    updateCurrentFolders(nextFolders);
    toast.success(isFriendsMode ? t('Folder Teman dibuat') : t('Folder Colony dibuat'));
  };

  const handleDropOnFolder = (sourceId: string, folderId: string, sourceFolderId: string | null) => {
    setDragOverTargetId(null);
    setDragOverFolderId(null);
    setDraggedItemId(null);
    setDraggedFromFolderId(null);
    if (!sourceId || !folderId) return;

    let nextFolders = currentFolders
      .map((f) => {
        if (sourceFolderId && f.id === sourceFolderId && f.id !== folderId) {
          return { ...f, itemIds: f.itemIds.filter((id) => id !== sourceId) };
        }
        if (f.id === folderId) {
          const nextIds = f.itemIds.includes(sourceId) ? f.itemIds : [...f.itemIds, sourceId];
          return { ...f, itemIds: nextIds };
        }
        return f;
      })
      .filter((f) => f.itemIds.length > 0);

    updateCurrentFolders(nextFolders);
    toast.success(t('Ditambahkan ke folder'));
  };

  const handleRemoveFromFolder = (sourceId: string, folderId: string) => {
    const nextFolders = currentFolders
      .map((f) => {
        if (f.id === folderId) {
          return { ...f, itemIds: f.itemIds.filter((id) => id !== sourceId) };
        }
        return f;
      })
      .filter((f) => f.itemIds.length > 0);

    updateCurrentFolders(nextFolders);
    toast.info(t('Dikeluarkan dari folder'));
  };

  const toggleFolderExpanded = (folderId: string) => {
    const nextFolders = currentFolders.map((f) =>
      f.id === folderId ? { ...f, expanded: !f.expanded } : f
    );
    updateCurrentFolders(nextFolders);
  };

  const handleDissolveFolder = (folderId: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const nextFolders = currentFolders.filter((f) => f.id !== folderId);
    updateCurrentFolders(nextFolders);
    toast.success(t('Folder dibongkar'));
  };

  const getFolderUnreadBadge = (itemIds: string[]) => {
    if (!unreadCounts) return null;
    let total = 0;
    for (const id of itemIds) {
      const v = unreadCounts[id] ?? unreadCounts[`dm-${id}`];
      if (v) {
        const n = typeof v === 'string' ? parseInt(v, 10) || 0 : v;
        total += n;
      }
    }
    return formatUnreadBadge(total);
  };

  const railEntries = useMemo(() => {
    const folderByItemId = new Map<string, RailFolder>();
    validFolders.forEach((f) => {
      f.itemIds.forEach((id) => folderByItemId.set(id, f));
    });

    const emittedFolderIds = new Set<string>();
    const entries: (
      | { type: 'item'; item: any }
      | { type: 'folder'; folder: RailFolder; items: any[] }
    )[] = [];

    for (const it of allCurrentItems) {
      const folder = folderByItemId.get(it.id);
      if (folder) {
        if (!emittedFolderIds.has(folder.id)) {
          emittedFolderIds.add(folder.id);
          const fItems = folder.itemIds
            .map((id) => allCurrentItems.find((x) => x.id === id))
            .filter(Boolean);
          entries.push({ type: 'folder', folder, items: fItems });
        }
      } else {
        entries.push({ type: 'item', item: it });
      }
    }

    for (const f of validFolders) {
      if (!emittedFolderIds.has(f.id)) {
        emittedFolderIds.add(f.id);
        const fItems = f.itemIds
          .map((id) => allCurrentItems.find((x) => x.id === id))
          .filter(Boolean);
        if (fItems.length > 0) {
          entries.push({ type: 'folder', folder: f, items: fItems });
        }
      }
    }

    return entries;
  }, [allCurrentItems, validFolders]);

  return {
    getFolderUnreadBadge,
    handleDissolveFolder,
    handleDropOnFolder,
    handleDropOnItem,
    handleRemoveFromFolder,
    railEntries,
    toggleFolderExpanded,
    draggedItemId,
    draggedFromFolderId,
    dragOverTargetId,
    dragOverFolderId,
    setDraggedItemId,
    setDraggedFromFolderId,
    setDragOverTargetId,
    setDragOverFolderId,
  };
}
