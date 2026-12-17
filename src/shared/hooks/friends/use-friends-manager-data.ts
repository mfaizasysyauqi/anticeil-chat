import { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { FriendMember, FriendRequest } from '@/shared/contracts/friends/index';
import { friendsApi } from '@/shared/api/friends/friends-api';

const FRIENDS_MANAGER_KEY = ['friends-manager'] as const;

interface FriendsManagerData {
  friendRequests: FriendRequest[];
  persistedFriends: any[];
  blockedUsers: FriendMember[];
  pinnedFriendIds: string[];
}

const EMPTY_DATA: FriendsManagerData = {
  friendRequests: [],
  persistedFriends: [],
  blockedUsers: [],
  pinnedFriendIds: [],
};

export function useFriendsManagerData({ currentUser }: { currentUser: any }) {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: FRIENDS_MANAGER_KEY,
    queryFn: async (): Promise<FriendsManagerData> => {
      const uid = currentUser.id;
      const [reqs, friends, blocked, pinned] = await Promise.all([
        friendsApi.getFriendRequests(uid),
        friendsApi.getFriends(uid),
        friendsApi.getBlockedUsers(uid),
        friendsApi.getPinnedFriends(uid),
      ]);

      if (typeof window !== 'undefined' && Array.isArray(friends)) {
        window.dispatchEvent(new CustomEvent('anticeil_friends_updated', { detail: friends }));
      }
      if (typeof window !== 'undefined' && Array.isArray(pinned)) {
        window.dispatchEvent(
          new CustomEvent('anticeil_pinned_friends_updated', { detail: pinned.slice(0, 3) })
        );
      }

      return {
        friendRequests: Array.isArray(reqs) ? reqs : [],
        persistedFriends: Array.isArray(friends) ? friends : [],
        blockedUsers: Array.isArray(blocked) ? blocked : [],
        pinnedFriendIds: Array.isArray(pinned) ? pinned.slice(0, 3) : [],
      };
    },
    enabled: Boolean(currentUser?.id),
  });

  const data = query.data ?? EMPTY_DATA;
  const { refetch } = query;

  const updateField = <K extends keyof FriendsManagerData>(
    key: K,
    updater:
      | FriendsManagerData[K]
      | ((prev: FriendsManagerData[K]) => FriendsManagerData[K]),
  ): void => {
    queryClient.setQueryData<FriendsManagerData>(FRIENDS_MANAGER_KEY, (prev) => {
      const current = prev ?? EMPTY_DATA;
      const value =
        typeof updater === 'function'
          ? (updater as (p: FriendsManagerData[K]) => FriendsManagerData[K])(current[key])
          : updater;

      return { ...current, [key]: value };
    });
  };

  const fetchFriendRequests = async (): Promise<void> => {
    if (!currentUser?.id) {
      queryClient.setQueryData(FRIENDS_MANAGER_KEY, EMPTY_DATA);
      return;
    }
    await refetch();
  };

  useEffect(() => {
    const handleLogout = () => queryClient.setQueryData(FRIENDS_MANAGER_KEY, EMPTY_DATA);

    const handleFriendRemoved = (e: any) => {
      const removedId = e?.detail?.friendId;
      if (!removedId) return;

      queryClient.setQueryData<FriendsManagerData>(FRIENDS_MANAGER_KEY, (prev) => {
        const current = prev ?? EMPTY_DATA;
        return {
          ...current,
          persistedFriends: current.persistedFriends.filter((f) => f.id !== removedId),
          friendRequests: current.friendRequests.filter((r) => r.id !== removedId),
        };
      });
    };

    window.addEventListener('anticeil_logout', handleLogout);
    window.addEventListener('anticeil_friend_removed', handleFriendRemoved);
    return () => {
      window.removeEventListener('anticeil_logout', handleLogout);
      window.removeEventListener('anticeil_friend_removed', handleFriendRemoved);
    };
  }, [queryClient]);

  useEffect(() => {
    const handleSocketSync = () => {
      void refetch();
    };

    window.addEventListener('anticeil_friends_socket_sync', handleSocketSync);
    return () => window.removeEventListener('anticeil_friends_socket_sync', handleSocketSync);
  }, [refetch]);

  return {
    friendRequests: data.friendRequests,
    setFriendRequests: (
      updater: FriendRequest[] | ((prev: FriendRequest[]) => FriendRequest[])
    ) => updateField('friendRequests', updater),
    persistedFriends: data.persistedFriends,
    setPersistedFriends: (
      updater: any[] | ((prev: any[]) => any[])
    ) => updateField('persistedFriends', updater),
    blockedUsers: data.blockedUsers,
    setBlockedUsers: (
      updater: FriendMember[] | ((prev: FriendMember[]) => FriendMember[])
    ) => updateField('blockedUsers', updater),
    pinnedFriendIds: data.pinnedFriendIds,
    setPinnedFriendIds: (
      updater: string[] | ((prev: string[]) => string[])
    ) => updateField('pinnedFriendIds', updater),
    fetchFriendRequests,
  };
}
