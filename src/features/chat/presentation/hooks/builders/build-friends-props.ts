export function buildFriendsProps(state: any) {
  const { setIsMobileChannelsOpen, currentUser, friends, setAuthFeatureInfo, setIsAuthRequiredOpen, requireAuth, handleStartDM, t, setIsDmSearchOpen, setDmSearchQuery, members, unreadCounts } = state;

  return {
    friends,
    currentUser,
    members,
    unreadCounts,
    requireAuth,
    handleStartDM,
    setIsDmSearchOpen,
    setDmSearchQuery,
    setIsMobileChannelsOpen,
    setAuthFeatureInfo,
    setIsAuthRequiredOpen,
    t,
  };
}
