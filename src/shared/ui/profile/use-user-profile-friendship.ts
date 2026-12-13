import { useState } from 'react';
import { toast } from 'sonner';
import { friendsApi } from '@/shared/api/friends/friends-api';

interface UseUserProfileFriendshipParams {
  friends: any;
  targetUserId: string;
  isSelfMode: boolean;
  username: string;
  resolvedDisplayName: string;
  avatarUrl: string | null;
  currentUser: any;
  t: (key: string, params?: Record<string, any>) => string;
}

export function useUserProfileFriendship({
  friends,
  targetUserId,
  isSelfMode,
  username,
  resolvedDisplayName,
  avatarUrl,
  currentUser,
  t,
}: UseUserProfileFriendshipParams) {
  const [localRemoved, setLocalRemoved] = useState(false);
  const [localBlocked, setLocalBlocked] = useState<boolean | null>(null);
  const [localPendingSent, setLocalPendingSent] = useState(false);

  const friendsList = Array.isArray(friends) ? friends : friends?.allFriends || [];
  const blockedList = !Array.isArray(friends) ? friends?.blockedUsers || [] : [];
  const isBlocked =
    localBlocked !== null ? localBlocked : blockedList.some((b: any) => b.id === targetUserId);
  const isFriend =
    !isBlocked && !localRemoved && friendsList.some((f: any) => f.id === targetUserId);

  const handleToggleFriend = async () => {
    if (!targetUserId || isSelfMode) return;
    if (isFriend) {
      setLocalRemoved(true);
      try {
        if (!Array.isArray(friends) && friends?.onDeleteFriend) {
          await friends.onDeleteFriend(targetUserId);
        } else {
          await friendsApi.deleteFriend(targetUserId, currentUser?.id);
          toast.success(t('Teman dihapus'));
        }
      } catch {
        setLocalRemoved(false);
        toast.error(t('Gagal menghapus teman'));
      }
    } else {
      setLocalPendingSent(true);
      try {
        if (!Array.isArray(friends) && friends?.onAddFriend) {
          await friends.onAddFriend(username || resolvedDisplayName, targetUserId);
        } else {
          await friendsApi.sendFriendRequest(username || resolvedDisplayName, targetUserId);
          toast.success(t('Permintaan pertemanan terkirim!'));
        }
      } catch {
        setLocalPendingSent(false);
        toast.error(t('Gagal mengirim permintaan pertemanan'));
      }
    }
  };

  const handleSendFriendRequest = async ({
    username: targetUsername,
    userId,
  }: {
    username: string;
    userId?: string;
  }) => {
    if (!targetUsername && !userId) return;
    if (!Array.isArray(friends) && friends?.onAddFriend) {
      await friends.onAddFriend(targetUsername, userId);
    } else {
      await friendsApi.sendFriendRequest(targetUsername, userId);
      toast.success(t('Permintaan pertemanan terkirim ke') + ` ${targetUsername}!`);
    }
  };

  const handleToggleBlock = async () => {
    if (!targetUserId || isSelfMode) return;
    if (isBlocked) {
      setLocalBlocked(false);
      try {
        if (!Array.isArray(friends) && friends?.onUnblockUser) {
          await friends.onUnblockUser(targetUserId);
        } else {
          await friendsApi.unblockUser(targetUserId, currentUser?.id);
          toast.success(t('Pengguna telah dibuka blokirnya'));
        }
      } catch {
        setLocalBlocked(true);
        toast.error(t('Gagal membuka blokir pengguna'));
      }
    } else {
      setLocalBlocked(true);
      setLocalRemoved(true);
      try {
        if (!Array.isArray(friends) && friends?.onBlockUser) {
          await friends.onBlockUser({
            id: targetUserId,
            name: resolvedDisplayName,
            username,
            avatar: avatarUrl,
          });
        } else {
          await friendsApi.blockUser(targetUserId, currentUser?.id);
          toast.success(t('Pengguna berhasil diblokir'));
        }
      } catch {
        setLocalBlocked(false);
        toast.error(t('Gagal memblokir pengguna'));
      }
    }
  };

  return {
    isBlocked,
    isFriend,
    localPendingSent,
    handleToggleFriend,
    handleToggleBlock,
    handleSendFriendRequest,
  };
}
