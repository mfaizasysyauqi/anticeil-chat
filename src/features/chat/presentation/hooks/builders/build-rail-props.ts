import { openNotetaker } from '@/features/notetaker/presentation/stores/notetaker-store';

export function buildRailProps(state: any) {
  const { isDesktopSidebarCollapsed, toggleDesktopSidebarCollapsed, colonies, activeColonyId, unreadCounts, currentUser, channels, platform, railMode, friends, activeChannelId, setActiveColonyId, setActiveChannelId, setAuthFeatureInfo, setIsAuthRequiredOpen, requireAuth, setIsCreateHubOpen, handleToggleRailMode, handleStartDM, setIsAddFriendDialogOpen, t, homeView, setHomeView, messageRequests, dmChannels, allKnownMembers, navigate } = state;

  return {
    colonies,
    activeColonyId,
    unreadCounts,
    currentUser,
    channels,
    dmChannels,
    members: allKnownMembers,
    platformName: platform?.name,
    railMode,
    homeView,
    friends: friends.allFriends,
    pendingFriendsCount: friends.friendRequests?.length || 0,
    messageRequestsCount: messageRequests.filter((r: any) => !r.isSpam).length,
    activeChannelId,
    setActiveColonyId,
    setActiveChannelId,
    setHomeView,
    navigate,
    onNavigateToApps: () => {
      setActiveColonyId('anticeil');
      setActiveChannelId('');
      setHomeView('apps');
      navigate('/applications');
    },
    setAuthFeatureInfo,
    setIsAuthRequiredOpen,
    requireAuth,
    setIsCreateHubOpen,
    onToggleRailMode: handleToggleRailMode,
    onOpenNotetaker: openNotetaker,
    handleStartDM,
    setIsAddFriendDialogOpen,
    isSidebarCollapsed: isDesktopSidebarCollapsed,
    onToggleCollapseSidebar: toggleDesktopSidebarCollapsed,
    t,
  };
}
