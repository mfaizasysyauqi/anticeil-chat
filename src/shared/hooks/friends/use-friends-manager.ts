import { useState, useMemo, useCallback } from 'react';
import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';
import type { ColonyMember, ColonyChannel } from '@/core/types';
import type { FriendMember, FriendRequest, FriendsTab } from '@/shared/contracts/friends/index';
import { friendsApi } from '@/shared/api/friends/friends-api';
import { clearFriendCache } from '@/shared/storage/friends-storage';
import { useFriendsManagerData } from '@/shared/hooks/friends/use-friends-manager-data.ts';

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
  const friendMutations = {
    sendFriendRequest: useMutation({
      mutationFn: (args: Parameters<typeof friendsApi.sendFriendRequest>) =>
        friendsApi.sendFriendRequest(...args),
    }),
    acceptFriendRequest: useMutation({
      mutationFn: (args: Parameters<typeof friendsApi.acceptFriendRequest>) =>
        friendsApi.acceptFriendRequest(...args),
    }),
    ignoreFriendRequest: useMutation({
      mutationFn: (args: Parameters<typeof friendsApi.ignoreFriendRequest>) =>
        friendsApi.ignoreFriendRequest(...args),
    }),
    deleteFriend: useMutation({
      mutationFn: (args: Parameters<typeof friendsApi.deleteFriend>) =>
        friendsApi.deleteFriend(...args),
    }),
    blockUser: useMutation({
      mutationFn: (args: Parameters<typeof friendsApi.blockUser>) => friendsApi.blockUser(...args),
    }),
    unblockUser: useMutation({
      mutationFn: (args: Parameters<typeof friendsApi.unblockUser>) =>
        friendsApi.unblockUser(...args),
    }),
    togglePinFriend: useMutation({
      mutationFn: (args: Parameters<typeof friendsApi.togglePinFriend>) =>
        friendsApi.togglePinFriend(...args),
    }),
  };

  const sendFriendRequest = (...args: Parameters<typeof friendsApi.sendFriendRequest>) =>
    friendMutations.sendFriendRequest.mutateAsync(args);
  const acceptFriendRequest = (...args: Parameters<typeof friendsApi.acceptFriendRequest>) =>
    friendMutations.acceptFriendRequest.mutateAsync(args);
  const ignoreFriendRequest = (...args: Parameters<typeof friendsApi.ignoreFriendRequest>) =>
    friendMutations.ignoreFriendRequest.mutateAsync(args);
  const deleteFriend = (...args: Parameters<typeof friendsApi.deleteFriend>) =>
    friendMutations.deleteFriend.mutateAsync(args);
  const blockUser = (...args: Parameters<typeof friendsApi.blockUser>) =>
    friendMutations.blockUser.mutateAsync(args);
  const unblockUser = (...args: Parameters<typeof friendsApi.unblockUser>) =>
    friendMutations.unblockUser.mutateAsync(args);
  const togglePinFriend = (...args: Parameters<typeof friendsApi.togglePinFriend>) =>
    friendMutations.togglePinFriend.mutateAsync(args);
  const [friendsTab, setFriendsTab] = useState<FriendsTab>('all');
  const [friendsSearchQuery, setFriendsSearchQuery] = useState('');
  const [addFriendInput, setAddFriendInput] = useState('');
  const [isAddingFriend, setIsAddingFriend] = useState(false);

  const {
    friendRequests,
    setFriendRequests,
    persistedFriends,
    setPersistedFriends,
    blockedUsers,
    setBlockedUsers,
    pinnedFriendIds,
    setPinnedFriendIds,
    fetchFriendRequests,
  } = useFriendsManagerData({ currentUser });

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
          nameplate: match?.nameplate ?? f.nameplate,
          avatarDecoration: match?.avatarDecoration ?? f.avatarDecoration,
          profileEffect: match?.profileEffect ?? f.profileEffect,
          profileFrame: match?.profileFrame ?? f.profileFrame,
          displayNameStyle: match?.displayNameStyle ?? f.displayNameStyle,
          customCosmeticUrls: match?.customCosmeticUrls ?? f.customCosmeticUrls,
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
      await sendFriendRequest(cleanInput, resolvedUserId, {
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
      await acceptFriendRequest(req.id);
      toast.success(t('Permintaan pertemanan dari') + ` ${req.name} ` + t('diterima!'));
      fetchFriendRequests();
    } catch {
      toast.error(t('Gagal menerima permintaan.'));
    }
  };

  const handleRejectRequest = async (req: FriendRequest) => {
    setFriendRequests((prev) => prev.filter((r) => r.id !== req.id));
    try {
      await ignoreFriendRequest(req.id);
      toast(t('Permintaan pertemanan ditolak.'));
    } catch {
      // Ignored
    }
  };

  const handleCancelRequest = async (req: FriendRequest) => {
    setFriendRequests((prev) => prev.filter((r) => r.id !== req.id));
    try {
      await ignoreFriendRequest(req.id);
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
      await deleteFriend(friendId, currentUser?.id);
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
      await blockUser(targetId);
      toast.success(t('Pengguna berhasil diblokir'));
    } catch {
      toast.error(t('Gagal memblokir pengguna'));
      fetchFriendRequests();
    }
  };

  const handleUnblockUser = async (targetUserId: string) => {
    setBlockedUsers((prev) => prev.filter((b) => b.id !== targetUserId));
    try {
      await unblockUser(targetUserId);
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
        const res = await togglePinFriend(friendId, currentUser.id);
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

