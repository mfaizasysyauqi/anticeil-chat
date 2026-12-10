import { useState, useMemo, useEffect, useCallback } from 'react';
import { toast } from 'sonner';
import type { ColonyMember, ColonyChannel } from '@/chat/chat-types';
import type { FriendMember, FriendRequest, FriendsTab } from '../types';
import { friendsApi } from '../api/friends-api';
import { clearFriendCache } from '@/chat/chat-defaults';

export interface UseFriendsManagerOptions {
  displayMembers: ColonyMember[];
  currentUser: any;
  members: ColonyMember[];
  dmChannels?: ColonyChannel[];
  t: (key: string, params?: Record<string, any>) => string;
}

export function useFriendsManager({
  displayMembers,
  currentUser,
  members,
  dmChannels: _dmChannels,
  t,
}: UseFriendsManagerOptions) {
  const [friendsTab, setFriendsTab] = useState<FriendsTab>('all');
  const [friendsSearchQuery, setFriendsSearchQuery] = useState('');
  const [addFriendInput, setAddFriendInput] = useState('');
  const [isAddingFriend, setIsAddingFriend] = useState(false);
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

  const allFriends = useMemo(() => {
    if (!currentUser?.id) return [];
    const friendMap = new Map<string, FriendMember>();

    // 1. Persisted friends from database (accepted friend relationships)
    persistedFriends
      .filter((f) => {
        const name = (f?.name || '').toLowerCase().trim();
        const username = (f?.username || '').toLowerCase().trim();
        const id = String(f?.id || '');

        // Exclude test mock seed and internal check probe accounts
        if (id === 'u1') return false;
        if (name.includes('probe x') || username.includes('apcheck')) return false;

        const isSelf =
          (currentUser?.id && f.id === currentUser.id) ||
          (currentUser?.email && f.email?.toLowerCase() === currentUser.email.toLowerCase()) ||
          (currentUser?.username && f.username?.toLowerCase() === currentUser.username.toLowerCase()) ||
          (currentUser?.name && f.name?.toLowerCase() === currentUser.name.toLowerCase());
        return !isSelf;
      })
      .forEach((f) => {
        const match = members
          .concat(displayMembers)
          .find(
            (m) =>
              (f.id && m.id === f.id) ||
              (f.email && m.email && m.email.toLowerCase() === f.email.toLowerCase()) ||
              (f.username && m.username && m.username.toLowerCase() === f.username.toLowerCase()) ||
              (f.name && m.name && m.name.toLowerCase() === f.name.toLowerCase()),
          );

        const name = f.name || match?.name || '';
        if (!name) return;

        const friendItem: FriendMember = {
          id: match?.id || f.id,
          name,
          username: match?.username || f.username || match?.email?.split('@')[0] || null,
          avatar: match?.avatar || f.avatar || null,
          email: match?.email || f.email || '',
          status: (f.status || match?.status || 'online') as any,
        };

        const key = friendItem.id || friendItem.email || friendItem.name;
        friendMap.set(key, friendItem);
      });

    const arr = Array.from(friendMap.values());
    if (pinnedFriendIds.length === 0) return arr;
    return arr.sort((a, b) => {
      const ia = pinnedFriendIds.indexOf(a.id);
      const ib = pinnedFriendIds.indexOf(b.id);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return 0;
    });
  }, [persistedFriends, pinnedFriendIds, currentUser, members, displayMembers]);

  const onlineFriends = useMemo(() => {
    return allFriends.filter((f) => f.status !== 'offline');
  }, [allFriends]);

  const effectiveMembers = useMemo(() => {
    return allFriends;
  }, [allFriends]);

  const filteredFriends = useMemo(() => {
    const list = friendsTab === 'online' ? onlineFriends : allFriends;
    if (!friendsSearchQuery.trim()) return list;
    const q = friendsSearchQuery.toLowerCase();
    return list.filter(
      (f) =>
        f.name.toLowerCase().includes(q) ||
        (f.username && f.username.toLowerCase().includes(q)),
    );
  }, [friendsTab, onlineFriends, allFriends, friendsSearchQuery]);

  const handleAddFriend = async (targetUsername?: string, targetUserId?: string, note?: string) => {
    const raw = typeof targetUsername === 'string' ? targetUsername : addFriendInput;
    if (!raw.trim()) return;
    setIsAddingFriend(true);
    try {
      const cleanInput = raw.trim().replace(/^@/, '');
      const found = members.find(
        (m) =>
          (targetUserId && m.id === targetUserId) ||
          (m.username && m.username.toLowerCase() === cleanInput.toLowerCase()) ||
          m.name.toLowerCase() === cleanInput.toLowerCase(),
      );

      const resolvedUserId = targetUserId || found?.id;

      if ((found && (found.id === currentUser?.id || found.email === currentUser?.email)) || (resolvedUserId && resolvedUserId === currentUser?.id)) {
        toast.error(t('Kamu tidak bisa menambahkan diri sendiri sebagai teman.'));
        return;
      }

      const trimmedNote = typeof note === 'string' && note.trim() ? note.trim().slice(0, 300) : undefined;
      await friendsApi.sendFriendRequest(cleanInput, resolvedUserId, {
        senderName: currentUser?.name,
        senderUsername: currentUser?.username || currentUser?.email?.split('@')[0],
        senderAvatar: currentUser?.imageUrl || currentUser?.avatar || null,
        ...(trimmedNote ? { note: trimmedNote } : {}),
      });

      // Optimistic update
      setFriendRequests((prev) => [
        ...prev.filter((r) => r.name.toLowerCase() !== cleanInput.toLowerCase()),
        {
          id: `freq_${Date.now()}`,
          name: found ? found.name : cleanInput,
          username: found?.username || cleanInput.toLowerCase(),
          avatar: found?.avatar || null,
          direction: 'outgoing' as const,
          status: 'pending' as const,
          ...(trimmedNote ? { note: trimmedNote } : {}),
        },
      ]);
      toast.success(t('Permintaan pertemanan terkirim ke') + ` ${found ? found.name : cleanInput}!`);
      setAddFriendInput('');
      fetchFriendRequests();
    } catch (err: any) {
      toast.error(err?.message || t('Gagal mengirim permintaan pertemanan.'));
    } finally {
      setIsAddingFriend(false);
    }
  };

  const handleAcceptRequest = async (req: FriendRequest) => {
    setFriendRequests((prev) => prev.filter((r) => r.id !== req.id));
    try {
      await friendsApi.acceptFriendRequest(req.id);
      toast.success(t('Permintaan pertemanan dari') + ` ${req.name} ` + t('diterima!'));
      fetchFriendRequests();
    } catch {
      toast.error(t('Gagal menerima permintaan.'));
    }
  };

  const handleRejectRequest = async (req: FriendRequest) => {
    setFriendRequests((prev) => prev.filter((r) => r.id !== req.id));
    try {
      await friendsApi.ignoreFriendRequest(req.id);
      toast(t('Permintaan pertemanan ditolak.'));
    } catch {
      // Ignored
    }
  };

  const handleCancelRequest = async (req: FriendRequest) => {
    setFriendRequests((prev) => prev.filter((r) => r.id !== req.id));
    try {
      await friendsApi.ignoreFriendRequest(req.id);
      toast(t('Permintaan pertemanan dibatalkan.'));
    } catch {
      // Ignored
    }
  };

  const handleDeleteFriend = async (friendId: string) => {
    setPersistedFriends((prev) => prev.filter((f) => f.id !== friendId));
    clearFriendCache(friendId, currentUser?.id);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('anticeil_friend_removed', { detail: { friendId } }));
    }
    try {
      await friendsApi.deleteFriend(friendId, currentUser?.id);
      toast.success(t('Teman dihapus.'));
    } catch {
      toast.error(t('Gagal menghapus teman.'));
      fetchFriendRequests();
    }
  };

  const handleBlockUser = async (targetUser: FriendMember | string) => {
    const targetId = typeof targetUser === 'string' ? targetUser : targetUser.id;
    if (!targetId) return;
    const existingMember =
      typeof targetUser === 'string'
        ? allFriends.find((f) => f.id === targetId) ||
          effectiveMembers.find((m) => m.id === targetId) || { id: targetId, name: 'Pengguna Anticeil' }
        : targetUser;
    setBlockedUsers((prev) => (prev.some((b) => b.id === targetId) ? prev : [existingMember, ...prev]));
    setPersistedFriends((prev) => prev.filter((f) => f.id !== targetId));
    setFriendRequests((prev) => prev.filter((r) => r.id !== targetId));
    try {
      await friendsApi.blockUser(targetId);
      toast.success(t('Pengguna berhasil diblokir'));
    } catch {
      toast.error(t('Gagal memblokir pengguna'));
      fetchFriendRequests();
    }
  };

  const handleUnblockUser = async (targetUserId: string) => {
    setBlockedUsers((prev) => prev.filter((b) => b.id !== targetUserId));
    try {
      await friendsApi.unblockUser(targetUserId);
      toast.success(t('Pengguna telah dibuka blokirnya'));
    } catch {
      toast.error(t('Gagal membuka blokir pengguna'));
      fetchFriendRequests();
    }
  };

  const handleTogglePinFriend = useCallback(
    async (friendId: string) => {
      if (!friendId || !currentUser?.id) return;
      const isAlreadyPinned = pinnedFriendIds.includes(friendId);
      if (!isAlreadyPinned && pinnedFriendIds.length >= 3) {
        toast.error(t('Maksimal 3 teman yang dapat disematkan.'));
        return;
      }
      const nextPinned = isAlreadyPinned
        ? pinnedFriendIds.filter((id) => id !== friendId)
        : [friendId, ...pinnedFriendIds];
      setPinnedFriendIds(nextPinned);
      try {
        localStorage.setItem(`anticeil_pinned_friends_${currentUser.id}`, JSON.stringify(nextPinned));
      } catch {}
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('anticeil_pinned_friends_updated', { detail: nextPinned }));
      }
      try {
        const res = await friendsApi.togglePinFriend(friendId, currentUser.id);
        if (Array.isArray(res?.pinnedIds)) {
          setPinnedFriendIds(res.pinnedIds);
        }
        toast.success(isAlreadyPinned ? t('Pin teman dilepas.') : t('Teman disematkan (Pin).'));
      } catch {
        // Keep optimistic state unless backend explicitly rejected
      }
    },
    [pinnedFriendIds, currentUser?.id, t],
  );

  return {
    friendsTab,
    setFriendsTab,
    onTabChange: setFriendsTab,
    friendsSearchQuery,
    setFriendsSearchQuery,
    onSearchChange: setFriendsSearchQuery,
    addFriendInput,
    setAddFriendInput,
    isAddingFriend,
    friendRequests,
    setFriendRequests,
    onlineFriends,
    allFriends,
    filteredFriends,
    blockedUsers,
    effectiveMembers,
    onAddFriend: handleAddFriend,
    onAcceptRequest: handleAcceptRequest,
    onRejectRequest: handleRejectRequest,
    onCancelRequest: handleCancelRequest,
    onDeleteFriend: handleDeleteFriend,
    pinnedFriendIds,
    onTogglePinFriend: handleTogglePinFriend,
    onBlockUser: handleBlockUser,
    onUnblockUser: handleUnblockUser,
    refetch: fetchFriendRequests,
  };
}
