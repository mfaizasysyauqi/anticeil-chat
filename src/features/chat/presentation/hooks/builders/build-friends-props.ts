export function buildFriendsProps(state: any) {
  const { setIsMobileChannelsOpen, currentUser, friends, setAuthFeatureInfo, setIsAuthRequiredOpen, requireAuth, handleStartDM, t, setIsDmSearchOpen, setDmSearchQuery, members } = state;

  return {
    friends,
    currentUser,
    members,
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
