import type { Dispatch, SetStateAction } from 'react';
import type { Colony } from '@/core/types';
import type { RailFriendItem } from '@/shared/utils/colonies/derive-rail-friends';
import { useRailFoldersState, type RailFolder } from '@/shared/hooks/colonies/use-rail-folders-state';
import { useRailFolderRename } from '@/shared/hooks/colonies/use-rail-folder-rename';
import { useRailFolderDnd } from '@/shared/hooks/colonies/use-rail-folder-dnd';

export type { RailFolder } from '@/shared/hooks/colonies/use-rail-folders-state';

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
  const { currentFolders, updateCurrentFolders } = useRailFoldersState({
    colonyFolders,
    friendFolders,
    isFriendsMode,
    setColonyFolders,
    setFriendFolders,
  });

  const { renderFolderRenameControls } = useRailFolderRename({
    currentFolders,
    updateCurrentFolders,
  });

  const folderDnd = useRailFolderDnd({
    currentFolders,
    updateCurrentFolders,
    isFriendsMode,
    friendList,
    otherServers,
    unreadCounts,
  });

  return {
    ...folderDnd,
    renderFolderRenameControls,
  };
}
