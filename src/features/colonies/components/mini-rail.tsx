import React from 'react';
import { Folder, FolderOpen } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/ui/tooltip';
import { CountBadge } from '@/shared/ui/badge';
import { cn } from '@/shared/utils';
import { useTranslation } from '@/core/i18n';
import { type Colony } from '@/features/colonies/domain/entities/colony';
import { RailFriendItem } from './rail-friend-item';
import { ColonyNotificationsDialog } from './colony-notifications-dialog';
import { ColonyAvatar, ServerIcon } from './colony-icon';
import { MiniRailTopButtons } from './mini-rail-top-buttons';
import { MiniRailSwitcher } from './mini-rail-switcher';
import { RailServerItem } from './rail-server-item';
import { useMiniRail } from '../hooks/use-mini-rail';

export type { RailFolder } from '../hooks/use-rail-folders';

export interface MiniRailProps {
  currentUser?: any;
  servers?: Colony[];
  colonies?: Colony[];
  activeServerId?: string;
  activeColonyId?: string;
  unreadCounts?: Record<string, number | string>;
  onSelectServer?: (serverId: string) => void;
  onSelectHub?: (colonyId: string) => void;
  onOpenCreateServer?: () => void;
  onOpenCreateHub?: () => void;
  platformName?: string;
  renderServerIcon?: (server: Colony) => React.ReactNode;
  renderHubIcon?: (hub: Colony) => React.ReactNode;
  railMode?: 'colonies' | 'servers' | 'friends';
  onToggleRailMode?: () => void;
  friends?: any[];
  dmChannels?: any[];
  members?: any[];
  activeChannelId?: string;
  onSelectFriend?: (friend: any) => void;
  onOpenAddFriend?: () => void;
  isAiActive?: boolean;
  onSelectAiCenter?: () => void;
  homeView?: string;
  isSidebarCollapsed?: boolean;
  onToggleCollapseSidebar?: () => void;
  pendingFriendsCount?: number;
  messageRequestsCount?: number;
}

export type ColonyRailProps = MiniRailProps;
export type ServerRailProps = MiniRailProps;

export function MiniRail({
  currentUser,
  servers,
  colonies,
  activeServerId,
  activeColonyId,
  unreadCounts,
  onSelectServer,
  onSelectHub,
  onOpenCreateServer,
  onOpenCreateHub,
  platformName: _platformName,
  renderServerIcon,
  renderHubIcon,
  railMode,
  onToggleRailMode,
  friends = [],
  dmChannels = [],
  members = [],
  activeChannelId,
  onSelectFriend,
  onOpenAddFriend,
  isAiActive,
  onSelectAiCenter,
  homeView,
  isSidebarCollapsed,
  onToggleCollapseSidebar,
  pendingFriendsCount = 0,
  messageRequestsCount = 0,
}: ColonyRailProps) {
  const { t } = useTranslation();

  const {
    isFriendsMode,
    handleToggleMode,
    currentAppIcon,
    handleSelect,
    handleCreate,
    showUnreadBadges,
    pinnedFriendIds,
    mainUnread,
    serverModeBadge,
    friendModeBadge,
    isAiCurrentlyActive,
    isDirectMessagesActive,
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
    notifDialogColony,
    setNotifDialogColony,
    colonyNotifForm,
    setColonyNotifForm,
    savingColonyNotif,
    setSavingColonyNotif,
    openColonyNotifModal,
  } = useMiniRail({
    currentUser,
    servers,
    colonies,
    activeServerId,
    activeColonyId,
    unreadCounts,
    onSelectServer,
    onSelectHub,
    onOpenCreateServer,
    onOpenCreateHub,
    railMode,
    onToggleRailMode,
    friends,
    dmChannels,
    members,
    activeChannelId,
    homeView,
    isAiActive,
    pendingFriendsCount,
    messageRequestsCount,
  });

  const currentActiveId = activeServerId || activeColonyId || '';

  const renderIcon = (srv: Colony, active?: boolean) => {
    if (renderServerIcon) return renderServerIcon(srv);
    if (renderHubIcon) return renderHubIcon(srv);
    return <ServerIcon hub={srv} isActive={active} />;
  };

  const renderRailServerItem = (srv: Colony, parentFolderId?: string) => (
    <RailServerItem
      key={srv.id}
      srv={srv}
      parentFolderId={parentFolderId}
      currentActiveId={currentActiveId}
      showUnreadBadges={showUnreadBadges}
      unreadCounts={unreadCounts}
      draggedItemId={draggedItemId}
      draggedFromFolderId={draggedFromFolderId}
      dragOverTargetId={dragOverTargetId}
      setDraggedItemId={setDraggedItemId}
      setDraggedFromFolderId={setDraggedFromFolderId}
      setDragOverTargetId={setDragOverTargetId}
      setDragOverFolderId={setDragOverFolderId}
      handleDropOnItem={handleDropOnItem}
      handleSelect={handleSelect}
      renderIcon={renderIcon}
      openColonyNotifModal={openColonyNotifModal}
    />
  );

  const railFriendItemProps = {
    activeChannelId,
    currentUser,
    unreadCounts,
    showUnreadBadges,
    pinnedFriendIds,
    draggedItemId,
    draggedFromFolderId,
    dragOverTargetId,
    setDraggedItemId,
    setDraggedFromFolderId,
    setDragOverTargetId,
    setDragOverFolderId,
    handleDropOnItem,
    onSelectFriend,
  };
  return (
    <div id="anticeil-mini-rail" className="w-14 shrink-0 bg-sidebar border-r border-sidebar-border flex flex-col items-center select-none z-10 h-full overflow-hidden">
      <MiniRailTopButtons
        currentAppIcon={currentAppIcon}
        isDirectMessagesActive={isDirectMessagesActive}
        mainUnread={mainUnread}
        handleSelect={handleSelect}
        isAiCurrentlyActive={isAiCurrentlyActive}
        onSelectAiCenter={onSelectAiCenter}
        isSidebarCollapsed={isSidebarCollapsed}
        onToggleCollapseSidebar={onToggleCollapseSidebar}
      />

      <div
        className="flex-1 min-h-0 w-full overflow-y-auto overflow-x-hidden scrollbar-none [&::-webkit-scrollbar]:hidden flex flex-col items-center gap-2 pt-2 pb-16"
        onDragOver={(e) => {
          if (draggedItemId && draggedFromFolderId) {
            e.preventDefault();
            e.dataTransfer.dropEffect = 'move';
          }
        }}
        onDrop={(e) => {
          if (draggedItemId && draggedFromFolderId) {
            e.preventDefault();
            handleRemoveFromFolder(draggedItemId, draggedFromFolderId);
            setDraggedItemId(null);
            setDraggedFromFolderId(null);
          }
        }}
      >
        <MiniRailSwitcher
          isFriendsMode={isFriendsMode}
          friendModeBadge={friendModeBadge}
          serverModeBadge={serverModeBadge}
          onToggleMode={handleToggleMode}
          onOpenAddFriend={onOpenAddFriend}
          handleCreate={handleCreate}
        />

        {railEntries.length > 0 && (
          <div className="w-8 h-[2px] bg-border rounded-full my-0.5 shrink-0" />
        )}

        {railEntries.map((entry) => {
          if (entry.type === 'item') {
            return isFriendsMode
              ? <RailFriendItem f={entry.item} {...railFriendItemProps} />
              : renderRailServerItem(entry.item);
          }

          const folder = entry.folder;
          const items = entry.items;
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
        })}
      </div>

      <ColonyNotificationsDialog
        colonyNotifForm={colonyNotifForm}
        setColonyNotifForm={setColonyNotifForm}
        notifDialogColony={notifDialogColony}
        setNotifDialogColony={setNotifDialogColony}
        savingColonyNotif={savingColonyNotif}
        setSavingColonyNotif={setSavingColonyNotif}
      />
    </div>
  );
}

export const ColonyRail = MiniRail;
export const ServerRail = MiniRail;
