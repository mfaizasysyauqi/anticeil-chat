import type { FriendMember, FriendRequest } from '../entities';

interface FriendRequestSenderMeta {
  senderName?: string;
  senderUsername?: string;
  senderAvatar?: string | null;
  note?: string;
}

export interface FriendsRepository {
  getFriends: (userId?: string) => Promise<FriendMember[]>;
  getFriendRequests: (userId?: string) => Promise<FriendRequest[]>;
  searchUsers: (query: string) => Promise<FriendMember[]>;
  sendFriendRequest: (
    targetUsername: string,
    targetUserId?: string,
    senderMeta?: FriendRequestSenderMeta,
  ) => Promise<{ success: boolean; message?: string }>;
  acceptFriendRequest: (requestId: string) => Promise<{ success: boolean; friendId?: string }>;
  ignoreFriendRequest: (requestId: string) => Promise<{ success: boolean }>;
  deleteFriend: (friendId: string, userId?: string) => Promise<{ success: boolean }>;
  getPinnedFriends: (userId?: string) => Promise<string[]>;
  togglePinFriend: (
    friendId: string,
    userId?: string,
  ) => Promise<{ success: boolean; pinned?: boolean; pinnedIds?: string[] }>;
  getBlockedUsers: (userId?: string) => Promise<FriendMember[]>;
  blockUser: (
    targetUserId: string,
    userId?: string,
  ) => Promise<{ success: boolean; targetUserId?: string }>;
  unblockUser: (
    targetUserId: string,
    userId?: string,
  ) => Promise<{ success: boolean; targetUserId?: string }>;
}

export type { FriendRequestSenderMeta };
