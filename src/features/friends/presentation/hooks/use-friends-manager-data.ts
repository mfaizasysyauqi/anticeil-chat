import { useCallback, useEffect, useState } from 'react';
import type { FriendMember, FriendRequest } from '@/features/friends/domain/entities/index';
import { friendsApi } from '@/features/friends/data/datasources/friends-api';

export function useFriendsManagerData({ currentUser }: { currentUser: any }) {
  const [friendRequests, setFriendRequests] = useState<FriendRequest[]>([]);
  const [persistedFriends, setPersistedFriends] = useState<any[]>([]);
  const [blockedUsers, setBlockedUsers] = useState<FriendMember[]>([]);
  const [pinnedFriendIds, setPinnedFriendIds] = useState<string[]>([]);

  const fetchFriendRequests = useCallback(async () => {
    if (!currentUser?.id) {
      setFriendRequests([]);
      setPersistedFriends([]);
      setBlockedUsers([]);
      setPinnedFriendIds([]);
      return;
    }
    try {
      const uid = currentUser.id;
      const [reqs, friends, blocked, pinned] = await Promise.all([
        friendsApi.getFriendRequests(uid),
        friendsApi.getFriends(uid),
        friendsApi.getBlockedUsers(uid),
        friendsApi.getPinnedFriends(uid),
      ]);
      setFriendRequests(reqs);
      setPersistedFriends(friends);
      setBlockedUsers(blocked);
      setPinnedFriendIds(Array.isArray(pinned) ? pinned.slice(0, 3) : []);
      if (typeof window !== 'undefined' && Array.isArray(friends)) {
        window.dispatchEvent(new CustomEvent('anticeil_friends_updated', { detail: friends }));
      }
      if (typeof window !== 'undefined' && Array.isArray(pinned)) {
        window.dispatchEvent(new CustomEvent('anticeil_pinned_friends_updated', { detail: pinned.slice(0, 3) }));
      }
    } catch {
      // Keep optimistic state
    }
  }, [currentUser?.id]);

  useEffect(() => {
    const handleLogout = () => {
      setFriendRequests([]);
      setPersistedFriends([]);
      setBlockedUsers([]);
    };
    const handleFriendRemoved = (e: any) => {
      const removedId = e?.detail?.friendId;
      if (!removedId) return;
      setPersistedFriends((prev) => prev.filter((f) => f.id !== removedId));
      setFriendRequests((prev) => prev.filter((r) => r.id !== removedId));
    };
    window.addEventListener('anticeil_logout', handleLogout);
    window.addEventListener('anticeil_friend_removed', handleFriendRemoved);
    return () => {
      window.removeEventListener('anticeil_logout', handleLogout);
      window.removeEventListener('anticeil_friend_removed', handleFriendRemoved);
    };
  }, []);

  useEffect(() => {
    fetchFriendRequests();
    const handleSocketSync = () => {
      fetchFriendRequests();
    };
    window.addEventListener('anticeil_friends_socket_sync', handleSocketSync);
    return () => window.removeEventListener('anticeil_friends_socket_sync', handleSocketSync);
  }, [fetchFriendRequests]);

  return {
    friendRequests,
    setFriendRequests,
    persistedFriends,
    setPersistedFriends,
    blockedUsers,
    setBlockedUsers,
    pinnedFriendIds,
    setPinnedFriendIds,
    fetchFriendRequests,
  };
}
