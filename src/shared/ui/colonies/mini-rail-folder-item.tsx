import React from 'react';
import { Folder, FolderOpen } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/ui/tooltip';
import { CountBadge } from '@/shared/ui/badge';
import { cn } from '@/shared/utils';
import { type Colony } from '@/shared/contracts/colonies/colony';
import { RailFriendItem, type RailFriendItemProps } from '@/shared/ui/colonies/rail-friend-item';
import { ColonyAvatar } from '@/shared/ui/colony-icon';
import type { RailFolder } from '@/shared/hooks/colonies/use-rail-folders';

interface MiniRailFolderItemProps {
  folder: RailFolder;
  items: any[];
  isFriendsMode: boolean;
  activeChannelId?: string;
  currentActiveId: string;
  getFolderUnreadBadge: (itemIds: string[]) => string | null;
  renderFolderRenameControls: (folder: RailFolder, children: React.ReactNode) => React.ReactNode;
  toggleFolderExpanded: (folderId: string) => void;
  handleDissolveFolder: (folderId: string, e: React.MouseEvent) => void;
  draggedItemId: string | null;
  draggedFromFolderId: string | null;
  dragOverFolderId: string | null;
  setDragOverFolderId: (id: string | null) => void;
  handleDropOnFolder: (sourceId: string, folderId: string, sourceFolderId: string | null) => void;
  renderRailServerItem: (srv: Colony, parentFolderId?: string) => React.ReactNode;
  railFriendItemProps: Omit<RailFriendItemProps, 'f' | 'parentFolderId'>;
  t: (key: string, params?: Record<string, any>) => string;
}

export function MiniRailFolderItem({
  folder,
  items,
  isFriendsMode,
  activeChannelId,
  currentActiveId,
  getFolderUnreadBadge,
  renderFolderRenameControls,
  toggleFolderExpanded,
  handleDissolveFolder,
  draggedItemId,
  draggedFromFolderId,
  dragOverFolderId,
  setDragOverFolderId,
  handleDropOnFolder,
  renderRailServerItem,
  railFriendItemProps,
  t,
}: MiniRailFolderItemProps) {
  const isAnyChildActive = items.some((it) =>
    isFriendsMode
      ? activeChannelId === `dm-${it.id}` ||
        activeChannelId === it.id ||
        (Boolean(activeChannelId?.startsWith('dm-')) && Boolean(activeChannelId?.includes(it.id)))
      : currentActiveId === it.id,
  );
  const folderUnread = getFolderUnreadBadge(folder.itemIds);
  const folderTooltipText = folder.name?.trim() || items.map((it) => it.name).join(', ');

  if (!folder.expanded) {
    return (
      <div
        key={folder.id}
        className="relative group w-full flex items-center justify-center"
        onDragOver={(e) => {
          if (!draggedItemId || folder.itemIds.includes(draggedItemId)) return;
          e.preventDefault();
          e.dataTransfer.dropEffect = 'move';
          if (dragOverFolderId !== folder.id) setDragOverFolderId(folder.id);
        }}
        onDragLeave={() => {
          if (dragOverFolderId === folder.id) setDragOverFolderId(null);
        }}
        onDrop={(e) => {
          e.preventDefault();
          if (!draggedItemId) return;
          handleDropOnFolder(draggedItemId, folder.id, draggedFromFolderId);
        }}
      >
        <span
          className={cn(
            'absolute left-0 w-[4px] bg-foreground rounded-r-full transition-all duration-200',
            isAnyChildActive
              ? 'h-10'
              : folderUnread
              ? 'h-2 group-hover:h-5'
              : 'h-0 group-hover:h-3.5 opacity-80',
          )}
        />

        {renderFolderRenameControls(
          folder,
          <Tooltip delayDuration={150}>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={() => toggleFolderExpanded(folder.id)}
                onContextMenu={(e) => handleDissolveFolder(folder.id, e)}
                className={cn(
                  'relative size-10 flex items-center justify-center font-bold text-xs transition-all duration-200 cursor-pointer shrink-0 rounded-[14px]',
                  dragOverFolderId === folder.id
                    ? 'ring-2 ring-primary ring-offset-2 ring-offset-sidebar bg-primary/20 scale-105 shadow-md'
                    : isAnyChildActive
                    ? 'bg-primary/20 text-primary border border-primary/30 shadow-xs'
                    : 'bg-sidebar-accent text-sidebar-foreground hover:bg-sidebar-accent/80 hover:text-foreground',
                )}
              >
                {items.length > 0 ? (
                  <div className="grid grid-cols-2 grid-rows-2 gap-[3px] p-[5px] w-full h-full">
                    {items.slice(0, 4).map((child: any) =>
                      isFriendsMode ? (
                        <div
                          key={child.id}
                          className="w-full h-full rounded-full bg-sidebar flex items-center justify-center overflow-hidden text-[8px] font-bold text-foreground"
                        >
                          {child.imageUrl ? (
                            <img src={child.imageUrl} alt={child.name} className="w-full h-full object-cover" />
                          ) : (
                            <span>{(child.name || 'F').slice(0, 1).toUpperCase()}</span>
                          )}
                        </div>
                      ) : (
                        <ColonyAvatar
                          key={child.id}
                          hub={child}
                          size="sm"
                          className="w-full h-full rounded-[4px] text-[8px]"
                        />
                      ),
                    )}
                  </div>
                ) : (
                  <Folder className="size-5 fill-primary text-primary transition-transform duration-200 group-hover:scale-110" />
                )}

                <CountBadge count={folderUnread} placement="corner" className="animate-in zoom-in-75" />
              </button>
            </TooltipTrigger>
            <TooltipContent side="right" sideOffset={10} className="font-semibold text-xs max-w-[220px]">
              <div>
                <div className="font-bold line-clamp-3">{folderTooltipText}</div>
                {folderUnread && (
                  <div className="text-xss text-destructive-text">{folderUnread} {t('Belum dibaca')}</div>
                )}
                <div className="text-xss text-muted-foreground mt-0.5">
                  {t('Klik untuk membuka, klik kanan untuk membongkar')}
                </div>
              </div>
            </TooltipContent>
          </Tooltip>,
        )}
      </div>
    );
  }

  return (
    <div
      key={folder.id}
      className={cn(
        'w-12 py-1.5 px-0.5 rounded-[14px] bg-transparent border border-border flex flex-col items-center gap-2 transition-all duration-200 animate-in fade-in zoom-in-95',
        dragOverFolderId === folder.id && 'ring-2 ring-primary ring-offset-2 ring-offset-sidebar bg-primary/10',
      )}
      onDragOver={(e) => {
        if (!draggedItemId || folder.itemIds.includes(draggedItemId)) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        if (dragOverFolderId !== folder.id) setDragOverFolderId(folder.id);
      }}
      onDragLeave={() => {
        if (dragOverFolderId === folder.id) setDragOverFolderId(null);
      }}
      onDrop={(e) => {
        e.preventDefault();
        if (!draggedItemId) return;
        handleDropOnFolder(draggedItemId, folder.id, draggedFromFolderId);
      }}
    >
      {renderFolderRenameControls(
        folder,
        <Tooltip delayDuration={150}>
          <TooltipTrigger asChild>
            <button
              type="button"
              onClick={() => toggleFolderExpanded(folder.id)}
              onContextMenu={(e) => handleDissolveFolder(folder.id, e)}
              className="relative size-10 rounded-[14px] flex items-center justify-center cursor-pointer transition-all duration-200 hover:bg-sidebar-accent/80 text-primary"
            >
              <FolderOpen className="size-5 fill-primary/40 text-primary transition-transform duration-200 hover:scale-110" />
            </button>
          </TooltipTrigger>
          <TooltipContent side="right" sideOffset={10} className="font-semibold text-xs">
            <div>
              <div className="font-bold">{folder.name || t('Folder')}</div>
              <div className="text-xss text-muted-foreground">
                {t('Klik untuk menutup folder, klik kanan untuk membongkar')}
              </div>
            </div>
          </TooltipContent>
        </Tooltip>,
      )}

      {items.map((it) =>
        isFriendsMode
          ? <RailFriendItem key={it.id} f={it} parentFolderId={folder.id} {...railFriendItemProps} />
          : renderRailServerItem(it, folder.id),
      )}
    </div>
  );
}
