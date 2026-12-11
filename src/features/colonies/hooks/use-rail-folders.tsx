
import { useEffect, useMemo, useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import { Pencil } from 'lucide-react';
import { Popover, PopoverAnchor, PopoverContent } from '@/components/ui/popover';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { useTranslation } from '@/core/i18n';
import type { Colony } from '@/chat/chat-types';
import type { RailFriendItem } from '../utils/derive-rail-friends';
import { formatUnreadBadge } from '../utils/rail-utils';

export interface RailFolder {
  id: string;
  name?: string;
  color?: string;
  itemIds: string[];
  expanded?: boolean;
}

export interface UseRailFoldersOptions {
  colonyFolders: RailFolder[];
  friendFolders: RailFolder[];
  friendList: RailFriendItem[];
  isFriendsMode: boolean;
  otherServers: Colony[];
  unreadCounts?: Record<string, number | string>;
  setColonyFolders: Dispatch<SetStateAction<RailFolder[]>>;
  setFriendFolders: Dispatch<SetStateAction<RailFolder[]>>;
}

export function useRailFolders({
  colonyFolders,
  friendFolders,
  friendList,
  isFriendsMode,
  otherServers,
  unreadCounts,
  setColonyFolders,
  setFriendFolders,
}: UseRailFoldersOptions) {
  const { t } = useTranslation();
  const updateColonyFolders = (newFolders: RailFolder[]) => {
    setColonyFolders(newFolders);
    try {
      localStorage.setItem('anticeil_colony_folders', JSON.stringify(newFolders));
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('anticeil_colony_folders_changed', { detail: newFolders }));
      }
    } catch {}
  };

  const updateFriendFolders = (newFolders: RailFolder[]) => {
    setFriendFolders(newFolders);
    try {
      localStorage.setItem('anticeil_friend_folders', JSON.stringify(newFolders));
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('anticeil_friend_folders_changed', { detail: newFolders }));
      }
    } catch {}
  };

  const currentFolders = isFriendsMode ? friendFolders : colonyFolders;
  const updateCurrentFolders = isFriendsMode ? updateFriendFolders : updateColonyFolders;

  const [renamingFolderId, setRenamingFolderId] = useState<string | null>(null);
  const [folderNameDraft, setFolderNameDraft] = useState('');

  useEffect(() => {
    const handleColonyFoldersChanged = (e: any) => {
      if (Array.isArray(e?.detail)) {
        setColonyFolders(e.detail);
      }
    };
    const handleFriendFoldersChanged = (e: any) => {
      if (Array.isArray(e?.detail)) {
        setFriendFolders(e.detail);
      }
    };
    window.addEventListener('anticeil_colony_folders_changed', handleColonyFoldersChanged);
    window.addEventListener('anticeil_friend_folders_changed', handleFriendFoldersChanged);
    return () => {
      window.removeEventListener('anticeil_colony_folders_changed', handleColonyFoldersChanged);
      window.removeEventListener('anticeil_friend_folders_changed', handleFriendFoldersChanged);
    };
  }, []);

  const handleSaveFolderName = (folderId: string) => {
    const trimmed = folderNameDraft.trim();
    if (trimmed) {
      updateCurrentFolders(
        currentFolders.map((f) => (f.id === folderId ? { ...f, name: trimmed } : f)),
      );
    }
    setRenamingFolderId(null);
  };

  const renderFolderRenameControls = (folder: RailFolder, children: React.ReactNode) => (
    <Popover
      open={renamingFolderId === folder.id}
      onOpenChange={(open) => {
        if (!open) setRenamingFolderId(null);
      }}
    >
      <PopoverAnchor asChild>
        <div className="relative group/folder flex items-center justify-center">
          {children}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setFolderNameDraft(folder.name || '');
              setRenamingFolderId(folder.id);
            }}
            title={t('Ubah Nama Folder')}
            aria-label={t('Ubah Nama Folder')}
            className="absolute -top-1 -right-1 z-20 size-4 rounded-full bg-background border border-border text-muted-foreground hover:text-foreground hover:border-primary/60 shadow-xs flex items-center justify-center opacity-0 group-hover/folder:opacity-100 transition-opacity cursor-pointer"
          >
            <Pencil className="size-2.5" />
          </button>
        </div>
      </PopoverAnchor>
      <PopoverContent side="right" align="start" sideOffset={10} className="w-56 p-2.5">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSaveFolderName(folder.id);
          }}
          className="space-y-2"
        >
          <div className="text-2xs font-semibold text-muted-foreground">
            {t('Ubah Nama Folder')}
          </div>
          <Input
            value={folderNameDraft}
            onChange={(e) => setFolderNameDraft(e.target.value)}
            placeholder={t('Nama folder...')}
            autoFocus
            className="h-7 text-xs"
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.stopPropagation();
                setRenamingFolderId(null);
              }
            }}
          />
          <div className="flex justify-end gap-1.5">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-6 px-2 text-2xs"
              onClick={() => setRenamingFolderId(null)}
            >
              {t('Batal')}
            </Button>
            <Button type="submit" size="sm" className="h-6 px-2 text-2xs">
              {t('Simpan')}
            </Button>
          </div>
        </form>
      </PopoverContent>
    </Popover>
  );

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
    renderFolderRenameControls,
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
