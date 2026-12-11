export function buildMembersSidebarProps(state: any) {
  const { setIsMobileMembersOpen, colonies, currentUser, channels, friends, setActiveColonyId, handleStartDM, handleLeaveGroupDM, handleAddMemberToGroupDM, t, setIsInviteOpen, isDmMode, activeDmUserId, activeDmMember, displayMembers, handleCreateCallLog, setShowMemberList, activeChannel } = state;

  return {
    isDmMode,
    activeDmUserId,
    activeDmMember,
    currentUser,
    colonies,
    friends: friends.allFriends,
    channels,
    activeChannel,
    displayMembers,
    handleCreateCallLog,
    setActiveColonyId,
    setIsMobileMembersOpen,
    setShowMemberList,
    setIsInviteOpen,
    handleStartDM,
    onAddMemberToGroup: handleAddMemberToGroupDM,
    onLeaveGroup: handleLeaveGroupDM,
    t,
  };
}
