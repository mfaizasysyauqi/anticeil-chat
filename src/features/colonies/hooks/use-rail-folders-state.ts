import { useEffect } from 'react';
import type { Dispatch, SetStateAction } from 'react';

export interface RailFolder {
  id: string;
  name?: string;
  color?: string;
  itemIds: string[];
  expanded?: boolean;
}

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

  return {
    currentFolders,
    updateCurrentFolders,
  };
}
