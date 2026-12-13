import { atlasAddonsPath, type AtlasAddonsSection } from '@/shared/utils/atlas/atlas-addons-route';

export function buildChannelsSidebarProps(state: any) {
  const { toggleDesktopSidebarCollapsed, colonies, unreadCounts, currentUser, channels, friends, activeChannelId, setActiveChannelId, requireAuth, setIsCreateHubOpen, handleCloseDM, handleLeaveGroupDM, t, isHome, activeColony, activeCallChannelId, setActiveCallChannelId, isFriendsView, homeView, setHomeView, messageRequests, unreadNotifCount, dmChannels, allKnownMembers, collapsedCategories, setCollapsedCategories, threadsMap, channelThreads, activeThread, setActiveThread, activeCallCounts, calendarEvents, colonyModals, channelModals, setIsColonyEventsModalOpen, setIsDmSearchOpen, setDmSearchQuery, setIsCreateGroupDmOpen, setIsInviteOpen, setColonySettingsSection, setIsServerSettingsOpen, setNewChannelCategory, setNewChannelType, setIsCreateChannelOpen, handleOpenEditChannel, setColonies, setColonyToEdit, setColonyToDelete, setIsCallPiP, selectedActivityAppId, navigate } = state;

  return {
    currentUser,
    colonies,
    isHome,
    activeColony,
    channels,
    activeChannelId,
    setActiveChannelId,
    activeCallChannelId,
    setActiveCallChannelId,
    isFriendsView,
    homeView,
    setHomeView,
    messageRequests,
    unreadCounts,
    unreadNotifCount,
    friends,
    dmChannels,
    allKnownMembers,
    collapsedCategories,
    setCollapsedCategories,
    threadsMap,
    channelThreads,
    activeThread,
    setActiveThread,
    activeCallCounts,
    calendarEvents,
    channelModals,
    setIsColonyEventsModalOpen,
    requireAuth,
    setIsDmSearchOpen,
    setDmSearchQuery,
    setIsCreateGroupDmOpen,
    setIsInviteOpen,
    setColonySettingsSection,
    setIsServerSettingsOpen,
    setNewChannelCategory,
    setNewChannelType,
    setIsCreateChannelOpen,
    setIsCreateHubOpen,
    handleOpenEditChannel,
    setColonies,
    setColonyToEdit,
    setColonyToDelete,
    setColonyToLeave: (c: any) => colonyModals.setColonyToLeave(c),
    onOpenDeleteColony: (colony: any) => colonyModals.setColonyToDelete(colony),
    onLeaveColony: (colony: any) => colonyModals.setColonyToLeave(colony),
    setIsCallPiP,
    selectedActivityAppId,
    onCloseDM: handleCloseDM,
    onLeaveGroupDM: handleLeaveGroupDM,
    onToggleCollapseSidebar: toggleDesktopSidebarCollapsed,
    onOpenAddonsSection: (section: AtlasAddonsSection) => {
      setHomeView('ai');
      navigate(atlasAddonsPath(section));
    },
    onOpenChat: () => {
      setHomeView('ai');
      navigate('/ai');
    },
    t,
  };
}
