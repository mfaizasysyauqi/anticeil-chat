import React from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { friendsApi } from '@/shared/api/friends/friends-api';
import type { ColonyChannel, ColonyMessage } from '@/core/types';

export interface DmPeerFriends {
  allFriends?: any[];
  blockedUsers?: Array<{ id: string }>;
  onDeleteFriend?: (id: string) => Promise<void> | void;
  onAddFriend?: (username?: string, userId?: string) => Promise<void> | void;
  onBlockUser?: (user: any) => Promise<void> | void;
  onUnblockUser?: (id: string) => Promise<void> | void;
  [key: string]: any;
}

export function useDmPeer({
  activeChannel,
  friends,
  members,
  filteredMessages,
  currentUser,
  t,
}: {
  activeChannel: ColonyChannel | null;
  friends?: DmPeerFriends;
  members: any[];
  filteredMessages: ColonyMessage[];
  currentUser: any;
  t: (key: string, params?: Record<string, any>) => string;
}) {
  const isGroupDm = Boolean(
    activeChannel?.isGroupDm ||
    activeChannel?.id?.startsWith('gdm-') ||
    (activeChannel?.dmUserIds && activeChannel.dmUserIds.length > 1)
  );
  const isDm = Boolean(
    activeChannel?.isDirectMessage ||
    activeChannel?.id?.startsWith('dm-') ||
    activeChannel?.dmUserId ||
    activeChannel?.category === 'DIRECT MESSAGES' ||
    activeChannel?.category?.toLowerCase()?.includes('direct') ||
    activeChannel?.description?.toLowerCase()?.includes('percakapan langsung') ||
    activeChannel?.description?.toLowerCase()?.includes('direct conversation') ||
    activeChannel?.colonyId === 'home' ||
    activeChannel?.colonyId === 'direct_messages' ||
    isGroupDm
  );

  const [localBlockedIds, setLocalBlockedIds] = React.useState<string[]>([]);

  const blockedQuery = useQuery({
    queryKey: ['blocked-users', currentUser?.id ?? ''],
    queryFn: async () => {
      const list = await friendsApi.getBlockedUsers(currentUser?.id);
      return Array.isArray(list) ? list.map((b) => b.id) : [];
    },
    enabled: Boolean(currentUser?.id) && !Array.isArray(friends?.blockedUsers),
  });

  const blockedUsers = React.useMemo(() => {
    if (Array.isArray(friends?.blockedUsers)) {
      return friends.blockedUsers.map((b: any) => b.id);
    }
    return blockedQuery.data ?? localBlockedIds;
  }, [friends?.blockedUsers, blockedQuery.data, localBlockedIds]);

  const [removedFriendIds, setRemovedFriendIds] = React.useState<Set<string>>(new Set());

  const isSelf = React.useCallback(
    (user: any): boolean => {
      if (!user || !currentUser) return false;
      const myId = currentUser.id ? String(currentUser.id) : '';
      const myEmail = (currentUser.email || '').toLowerCase().trim();
      const myName = (
        currentUser.name ||
        `${currentUser.firstName || ''} ${currentUser.lastName || ''}`
      )
        .toLowerCase()
        .trim();
      const myUsername = (currentUser.username || '').toLowerCase().trim();

      const uid = user.id ? String(user.id) : '';
      const uemail = (user.email || '').toLowerCase().trim();
      const uname = (user.name || user.displayName || user.firstName || '')
        .toLowerCase()
        .trim();
      const uusername = (user.username || '').toLowerCase().trim();

      if (myId && uid && myId === uid) return true;
      if (myEmail && uemail && myEmail === uemail) return true;
      if (myUsername && uusername && myUsername === uusername) return true;
      if (myName && uname && myName === uname) return true;
      return false;
    },
    [currentUser],
  );

  const dmFriend = React.useMemo(() => {
    if (!isDm || !activeChannel) return null;

    let otherUserId: string | null = null;
    if (activeChannel.dmUserId && !isSelf({ id: activeChannel.dmUserId })) {
      otherUserId = String(activeChannel.dmUserId);
    }
    if (!otherUserId && activeChannel.id?.startsWith('dm-')) {
      const parts = activeChannel.id.slice(3).split('-').filter(Boolean);
      const peerPart = parts.find((p: string) => !isSelf({ id: p }) && p !== 'chat');
      if (peerPart) otherUserId = peerPart;
    }

    const cleanChannelName = (activeChannel.name || '').replace(/^[@#]\s*/, '').trim();
    const isGenericChannelName =
      !cleanChannelName ||
      cleanChannelName.toLowerCase() === 'direct message' ||
      cleanChannelName.toLowerCase() === 'pesan langsung' ||
      isSelf({ name: cleanChannelName });

    const foundFriend = friends?.allFriends?.find((f: any) => {
      if (isSelf(f)) return false;
      if (otherUserId && String(f.id) === otherUserId) return true;
      if (!isGenericChannelName) {
        const fName = (f.name || '').toLowerCase();
        const fUser = (f.username || '').toLowerCase();
        const cName = cleanChannelName.toLowerCase();
        return fName === cName || fUser === cName;
      }
      return false;
    });

    const foundMember = members?.find((m: any) => {
      if (isSelf(m)) return false;
      if (otherUserId && String(m.id) === otherUserId) return true;
      if (!isGenericChannelName) {
        const mName = (m.name || '').toLowerCase();
        const mUser = (m.username || '').toLowerCase();
        const cName = cleanChannelName.toLowerCase();
        return mName === cName || mUser === cName;
      }
      return false;
    });

    const peerMessage = filteredMessages.find(
      (m: any) =>
        !isSelf({ id: m.senderId, name: m.senderName, username: (m as any).senderUsername }) &&
        (m.senderAvatar || m.senderName),
    );

    let cachedMessageAvatar: string | undefined;
    try {
      if (typeof window !== 'undefined') {
        const rawMsgs = localStorage.getItem('anticeil_colony_messages_v3');
        if (rawMsgs) {
          const msgsMap = JSON.parse(rawMsgs);
          const channelMsgs = msgsMap[activeChannel.id];
          if (Array.isArray(channelMsgs)) {
            for (let i = channelMsgs.length - 1; i >= 0; i--) {
              const msg = channelMsgs[i];
              if (
                msg?.senderAvatar &&
                !isSelf({ id: msg.senderId, name: msg.senderName, username: msg.senderUsername })
              ) {
                cachedMessageAvatar = msg.senderAvatar;
                break;
              }
            }
          }
          if (!cachedMessageAvatar && !isGenericChannelName) {
            const searchLower = cleanChannelName.toLowerCase();
            for (const list of Object.values(msgsMap) as any[]) {
              if (!Array.isArray(list)) continue;
              for (let i = list.length - 1; i >= 0; i--) {
                const msg = list[i];
                if (
                  msg?.senderAvatar &&
                  msg.senderName &&
                  !isSelf({ id: msg.senderId, name: msg.senderName, username: msg.senderUsername }) &&
                  (msg.senderName.toLowerCase() === searchLower ||
                    msg.senderName.toLowerCase().startsWith(searchLower) ||
                    searchLower.startsWith(msg.senderName.toLowerCase()))
                ) {
                  cachedMessageAvatar = msg.senderAvatar;
                  break;
                }
              }
              if (cachedMessageAvatar) break;
            }
          }
        }
      }
    } catch {}

    const myAvatar = currentUser?.imageUrl || currentUser?.avatar || null;
    const candidateAvatars = [
      foundFriend?.avatar,
      foundFriend?.imageUrl,
      foundMember?.avatar,
      foundMember?.imageUrl,
      peerMessage?.senderAvatar,
      cachedMessageAvatar,
      (activeChannel as any).recipientAvatar,
      (activeChannel as any).dmUserAvatar,
      activeChannel.avatar,
      (activeChannel as any).iconUrl,
      (activeChannel as any).imageUrl,
    ].filter(Boolean);

    const resolvedAvatar =
      candidateAvatars.find((av) => !myAvatar || av !== myAvatar) || null;

    const candidateNames = [
      foundFriend?.name,
      foundMember?.name,
      peerMessage?.senderName,
      !isGenericChannelName ? cleanChannelName : null,
    ].filter(Boolean);

    const resolvedDisplayName =
      candidateNames.find((n) => !isSelf({ name: n })) ||
      (!isGenericChannelName ? cleanChannelName : 'Direct Message');

    const username =
      foundFriend?.username ||
      foundMember?.username ||
      (peerMessage as any)?.senderUsername ||
      (resolvedDisplayName !== cleanChannelName ? cleanChannelName : null) ||
      resolvedDisplayName.toLowerCase().replace(/[^a-z0-9_]/g, '');

    const resolvedId =
      (foundFriend?.id && !isSelf(foundFriend) ? foundFriend.id : null) ||
      (foundMember?.id && !isSelf(foundMember) ? foundMember.id : null) ||
      otherUserId ||
      activeChannel.id;

    return {
      id: resolvedId,
      name: resolvedDisplayName,
      username:
        username && username.toLowerCase() !== resolvedDisplayName.toLowerCase()
          ? username
          : foundFriend?.username || username,
      avatar: resolvedAvatar,
    };
  }, [
    isDm,
    activeChannel,
    friends?.allFriends,
    members,
    filteredMessages,
    currentUser,
    isSelf,
  ]);

  const isBlocked = Boolean(dmFriend?.id && blockedUsers.includes(dmFriend.id));

  const isFriend = Boolean(
    dmFriend?.id &&
      !isBlocked &&
      !removedFriendIds.has(dmFriend.id) &&
      (friends?.allFriends
        ? friends.allFriends.some((f: any) => f.id === dmFriend.id)
        : false)
  );

  const deleteFriendMutation = useMutation({
    mutationFn: (friendId: string) => friendsApi.deleteFriend(friendId),
  });

  const sendFriendRequestMutation = useMutation({
    mutationFn: (params: { username: string; userId: string }) =>
      friendsApi.sendFriendRequest(params.username, params.userId),
  });

  const unblockUserMutation = useMutation({
    mutationFn: (userId: string) => friendsApi.unblockUser(userId),
  });

  const blockUserMutation = useMutation({
    mutationFn: (userId: string) => friendsApi.blockUser(userId),
  });

  const handleRemoveFriend = async () => {
    if (!dmFriend?.id) return;
    setRemovedFriendIds((prev) => new Set([...prev, dmFriend.id]));
    try {
      if (friends?.onDeleteFriend) {
        await friends.onDeleteFriend(dmFriend.id);
      } else {
        await deleteFriendMutation.mutateAsync(dmFriend.id);
      }
      toast.success(t('Teman dihapus'));
    } catch {
      toast.error(t('Gagal menghapus teman'));
    }
  };

  const handleAddFriend = async () => {
    if (!dmFriend) return;
    setRemovedFriendIds((prev) => {
      const next = new Set(prev);
      next.delete(dmFriend.id);
      return next;
    });
    try {
      if (friends?.onAddFriend) {
        await friends.onAddFriend(dmFriend.username || dmFriend.name, dmFriend.id);
      } else {
        await sendFriendRequestMutation.mutateAsync({
          username: dmFriend.username || dmFriend.name,
          userId: dmFriend.id,
        });
      }
      toast.success(t('Permintaan pertemanan terkirim!'));
    } catch {
      toast.error(t('Gagal mengirim permintaan pertemanan'));
    }
  };

  const handleToggleBlock = async () => {
    if (!dmFriend?.id) return;
    if (isBlocked) {
      if (friends?.onUnblockUser) {
        await friends.onUnblockUser(dmFriend.id);
      } else {
        setLocalBlockedIds((prev) => prev.filter((id) => id !== dmFriend.id));
        try {
          await unblockUserMutation.mutateAsync(dmFriend.id);
          toast.success(t('Pengguna telah dibuka blokirnya'));
        } catch {
          toast.error(t('Gagal membuka blokir pengguna'));
        }
      }
    } else {
      setRemovedFriendIds((prev) => new Set([...prev, dmFriend.id]));
      if (friends?.onBlockUser) {
        await friends.onBlockUser(dmFriend);
      } else {
        setLocalBlockedIds((prev) => (prev.includes(dmFriend.id) ? prev : [...prev, dmFriend.id]));
        try {
          await blockUserMutation.mutateAsync(dmFriend.id);
          toast.success(t('Pengguna berhasil diblokir'));
        } catch {
          toast.error(t('Gagal memblokir pengguna'));
        }
      }
    }
  };

  return {
    isGroupDm,
    isDm,
    dmFriend,
    isBlocked,
    isFriend,
    handleRemoveFriend,
    handleAddFriend,
    handleToggleBlock,
  };
}
