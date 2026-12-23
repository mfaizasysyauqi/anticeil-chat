import type { FriendMember, FriendRequest, FriendsTab } from '@/shared/contracts/friends/index';

export interface FriendsViewProps {
  friendsTab: FriendsTab;
  onTabChange: (tab: FriendsTab) => void;
  onlineFriends: FriendMember[];
  allFriends: FriendMember[];
  filteredFriends: FriendMember[];
  blockedUsers?: FriendMember[];
  friendRequests: FriendRequest[];
  friendsSearchQuery: string;
  onSearchChange: (query: string) => void;
  onStartDM: (member: FriendMember) => void;
  onAddFriend: (username: string, userId?: string, note?: string) => Promise<void> | void;
  isAddingFriend?: boolean;
  currentUser?: any;
  members?: any[];
  dmChannels?: any[];
  unreadCounts?: Record<string, number | string>;
  onSelectDmChannel?: (channelId: string) => void;
  onOpenCreateGroupDm?: () => void;
  onAcceptRequest: (req: FriendRequest) => void;
  onRejectRequest: (req: FriendRequest) => void;
  onCancelRequest: (req: FriendRequest) => void;
  pinnedFriendIds?: string[];
  onTogglePinFriend?: (friendId: string) => void;
  onDeleteFriend?: (friendId: string) => void;
  onBlockUser?: (member: FriendMember) => void;
  onUnblockUser?: (userId: string) => void;
  onOpenDmSearch: () => void;
  onOpenSidebar?: () => void;
  horizontalPadding?: string;
  verticalPadding?: string;
  storyStrip?: React.ReactNode;
  storyRingUserIds?: string[];
  requireAuth?: (action: () => void, title?: string, desc?: string) => void;
}
