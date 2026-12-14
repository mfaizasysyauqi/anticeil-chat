import type { Dispatch, SetStateAction } from 'react';
import type { RailFolder } from '@/shared/hooks/folders/use-rail-folder-store';

export type { RailFolder } from '@/shared/hooks/folders/use-rail-folder-store';

interface UseRailFoldersStateOptions {
  colonyFolders: RailFolder[];
  friendFolders: RailFolder[];
  isFriendsMode: boolean;
  setColonyFolders: Dispatch<SetStateAction<RailFolder[]>>;
  setFriendFolders: Dispatch<SetStateAction<RailFolder[]>>;
}

export function useRailFoldersState({
  colonyFolders,
  friendFolders,
  isFriendsMode,
  setColonyFolders,
  setFriendFolders,
}: UseRailFoldersStateOptions) {
  const currentFolders = isFriendsMode ? friendFolders : colonyFolders;
  const updateCurrentFolders = isFriendsMode ? setFriendFolders : setColonyFolders;

  return {
    currentFolders,
    updateCurrentFolders,
  };
}
