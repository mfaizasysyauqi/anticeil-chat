import React from 'react';
import { useTranslation } from '@/core/i18n';
import { type Colony } from '@/shared/contracts/colonies/colony';
import { RailFriendItem } from '@/shared/ui/colonies/rail-friend-item';
import { ColonyNotificationsDialog } from '@/shared/ui/colonies/colony-notifications-dialog';
import { ServerIcon } from '@/shared/ui/colony-icon';
import { MiniRailTopButtons } from '@/shared/ui/colonies/mini-rail-top-buttons';
import { MiniRailSwitcher } from '@/shared/ui/colonies/mini-rail-switcher';
import { RailServerItem } from '@/shared/ui/colonies/rail-server-item';
import { MiniRailFolderItem } from '@/shared/ui/colonies/mini-rail-folder-item';
import { useMiniRail } from '@/shared/hooks/colonies/use-mini-rail';

export type { RailFolder } from '@/shared/hooks/colonies/use-rail-folders';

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
  onOpenNotetaker?: () => void;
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
  onOpenNotetaker,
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
        onOpenNotetaker={onOpenNotetaker}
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

          return (
            <MiniRailFolderItem
              key={entry.folder.id}
              folder={entry.folder}
              items={entry.items}
              isFriendsMode={isFriendsMode}
              activeChannelId={activeChannelId}
              currentActiveId={currentActiveId}
              getFolderUnreadBadge={getFolderUnreadBadge}
              renderFolderRenameControls={renderFolderRenameControls}
              toggleFolderExpanded={toggleFolderExpanded}
              handleDissolveFolder={handleDissolveFolder}
              draggedItemId={draggedItemId}
              draggedFromFolderId={draggedFromFolderId}
              dragOverFolderId={dragOverFolderId}
              setDragOverFolderId={setDragOverFolderId}
              handleDropOnFolder={handleDropOnFolder}
              renderRailServerItem={renderRailServerItem}
              railFriendItemProps={railFriendItemProps}
              t={t}
            />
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
