import { friendsApi } from '@/shared/api/friends/friends-api';
import type { FriendsRepository } from '@/shared/contracts/friends/friends-repository';

export const friendsRepository: FriendsRepository = {
  getFriends: (userId) => friendsApi.getFriends(userId),
  getFriendRequests: (userId) => friendsApi.getFriendRequests(userId),
  searchUsers: (query) => friendsApi.searchUsers(query),
  sendFriendRequest: (targetUsername, targetUserId, senderMeta) =>
    friendsApi.sendFriendRequest(targetUsername, targetUserId, senderMeta),
  acceptFriendRequest: (requestId) => friendsApi.acceptFriendRequest(requestId),
  ignoreFriendRequest: (requestId) => friendsApi.ignoreFriendRequest(requestId),
  deleteFriend: (friendId, userId) => friendsApi.deleteFriend(friendId, userId),
  getPinnedFriends: (userId) => friendsApi.getPinnedFriends(userId),
  togglePinFriend: (friendId, userId) => friendsApi.togglePinFriend(friendId, userId),
  getBlockedUsers: (userId) => friendsApi.getBlockedUsers(userId),
  blockUser: (targetUserId, userId) => friendsApi.blockUser(targetUserId, userId),
  unblockUser: (targetUserId, userId) => friendsApi.unblockUser(targetUserId, userId),
};

