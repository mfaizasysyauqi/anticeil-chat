export function buildUserDockProps(state: any) {
  const { colonies, currentUser, channels, setActiveColonyId, setActiveChannelId, setAuthFeatureInfo, setIsAuthRequiredOpen, t, activeColony, activeCallChannelId, setActiveCallChannelId, setHomeView, isCallPiP, setIsCallPiP, selectedActivityAppId, currentUserName, isMuted, setIsMuted, isDeafened, setIsDeafened, handleOpenUserSettings, handleOpenEditProfile, handleLogout, handleGoogleSignIn, activeChannel, isActivityOpen, setIsActivityOpen, handleDisconnectCall } = state;

  return {
    currentUser,
    currentUserName,
    isMuted,
    setIsMuted,
    isDeafened,
    setIsDeafened,
    handleOpenUserSettings,
  handleOpenEditProfile,
    handleLogout,
    handleGoogleSignIn,
    onOpenLoginDialog: () => {
      setAuthFeatureInfo({
        title: t('Login ke Anticeil'),
        desc: t('Masuk dengan Google OAuth atau Single Sign-On (SSO) perusahaan untuk mengakses seluruh fitur.'),
      });
      setIsAuthRequiredOpen(true);
    },
    channels,
    activeCallChannelId,
    activeColony,
    setActiveChannelId,
    setIsCallPiP,
    setActiveCallChannelId,
    setIsActivityOpen,
    onDisconnectCall: handleDisconnectCall,
    selectedActivityAppId,
    isActivityOpen,
    isCallPiP,
    activeChannel,
    colonies,
    setActiveColonyId,
    setHomeView,
  };
}
