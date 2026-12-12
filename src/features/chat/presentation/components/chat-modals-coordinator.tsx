import React from 'react';
import { ColonyEventsModal } from '@/shared/ui/events/colony-events-modal';
import { AddFriendDialog } from '@/shared/ui/friends/add-friend-dialog';
import { ChatDialogsPortal } from '@/features/chat/presentation/components/chat-dialogs-portal';;
import { UserProfileDialog } from '@/shared/ui/profile/user-profile-dialog';
import { coloniesApi as colonyApi } from '@/shared/api/colonies/colonies-api';
import { saveStoredColonies } from '@/features/chat/data/chat-defaults';
import type { ChatModalsCoordinatorProps } from '@/features/chat/presentation/components/chat-modals-coordinator-props';
import { useProfilePopup } from '@/features/chat/presentation/components/use-profile-popup';

export const ChatModalsCoordinator: React.FC<ChatModalsCoordinatorProps> = ({
  colonies = [],
  isColonyEventsModalOpen,
  setIsColonyEventsModalOpen,
  activeColony,
  channels,
  calendarEvents,
  createCalendarEvent,
  currentUser,
  setActiveCallChannelId,
  setActiveChannelId,

  colonyModals,
  channelModals,
  mediaModals,
  activeChannel,
  members,
  setMembers,
  colonyChannels,
  setColonies,

  isDmSearchOpen,
  setIsDmSearchOpen,
  dmSearchQuery,
  setDmSearchQuery,
  dmChannels,
  setActiveColonyId,
  handleStartDM,
  activeDmUserId,
  activeDmMember,
  handleCreateCallLog,
  isCreateGroupDmOpen,
  setIsCreateGroupDmOpen,
  handleCreateGroupDM,

  isGiftModalOpen,
  setIsGiftModalOpen,
  handleSendGift,

  isUserSettingsOpen,
  setIsUserSettingsOpen,
  userSettingsInitialSection,
  handleOpenUserSettings,
  isEditProfileOpen,
  setIsEditProfileOpen,
  handleOpenEditProfile,
  currentUserName,
  isMuted,
  setIsMuted,
  isDeafened,
  setIsDeafened,
  filteredMessages,
  handleSendMessage,
  handleDisconnectCall,
  updateNameMutation,
  updateUsernameMutation,
  theme,
  setTheme,
  handleGoogleSignIn,
  handleMicrosoftSignIn,
  handleOktaSignIn,
  onOktaSignIn,
  handleLogout,

  isCreateThreadModalOpen,
  setIsCreateThreadModalOpen,
  handleCreateThread,
  isThreadDrawerOpen,
  setIsThreadDrawerOpen,
  activeThread,
  threadMessages,
  handleSendThreadMessage,
  renderFormattedMessage,

  activeCallChannelId,
  isCallPiP,
  setIsCallPiP,
  isPlusOrAbove,
  socket,
  selectedActivityAppId,
  setSelectedActivityAppId,
  setIsActivityOpen,
  navigate,

  isAuthRequiredOpen,
  setIsAuthRequiredOpen,
  authFeatureInfo,
  handleGuestLogin,
  handleDevMockLogin,
  handleSsoLogin,

  isAddFriendDialogOpen,
  setIsAddFriendDialogOpen,
  friends,
  onNavigateToApps,

  t,
}) => {
  const { profilePopup, setProfilePopupState } = useProfilePopup({
    activeChannel,
    activeDmUserId,
    activeDmMember,
  });

  return (
    <>
      <ColonyEventsModal
        isOpen={isColonyEventsModalOpen}
        onClose={() => setIsColonyEventsModalOpen(false)}
        activeColony={activeColony}
        channels={channels}
        events={calendarEvents}
        onCreateEvent={createCalendarEvent}
        currentUser={currentUser}
        onJoinChannel={(chId) => {
          setActiveCallChannelId(chId);
          setActiveChannelId(chId);
        }}
      />

      <ChatDialogsPortal
        colonies={colonies}
        colonyModals={colonyModals}
        channelModals={channelModals}
        mediaModals={mediaModals}
        activeColony={activeColony}
        activeChannel={activeChannel}
        currentUser={currentUser}
        members={members}
        setMembers={setMembers}
        channels={channels}
        colonyChannels={colonyChannels}
        onUpdateColony={async (colonyId, updates) => {
          if (!activeColony) return;
          const updated = { ...activeColony, ...updates };
          setColonies((prev) => {
            const next = prev.map((h) => (h.id === colonyId ? updated : h));
            saveStoredColonies(next);
            return next;
          });
          try {
            await colonyApi.updateColony(colonyId, updates);
          } catch {}
        }}
        isDmSearchOpen={isDmSearchOpen}
        setIsDmSearchOpen={setIsDmSearchOpen}
        dmSearchQuery={dmSearchQuery}
        setDmSearchQuery={setDmSearchQuery}
        dmChannels={dmChannels}
        friends={friends}
        realFriends={friends?.allFriends || []}
        isCreateGroupDmOpen={isCreateGroupDmOpen}
        setIsCreateGroupDmOpen={setIsCreateGroupDmOpen}
        handleCreateGroupDM={handleCreateGroupDM}
        setActiveColonyId={setActiveColonyId}
        setActiveChannelId={setActiveChannelId}
        handleStartDM={handleStartDM}
        isGiftModalOpen={isGiftModalOpen}
        setIsGiftModalOpen={setIsGiftModalOpen}
        handleSendGift={handleSendGift}
        isUserSettingsOpen={isUserSettingsOpen}
        setIsUserSettingsOpen={setIsUserSettingsOpen}
        userSettingsInitialSection={userSettingsInitialSection}
        handleOpenUserSettings={handleOpenUserSettings}
        isEditProfileOpen={isEditProfileOpen}
        setIsEditProfileOpen={setIsEditProfileOpen}
        handleOpenEditProfile={handleOpenEditProfile}
        currentUserName={currentUserName}
        isMuted={isMuted}
        setIsMuted={setIsMuted}
        isDeafened={isDeafened}
        setIsDeafened={setIsDeafened}
        filteredMessages={filteredMessages}
        handleSendMessage={handleSendMessage}
        handleDisconnectCall={handleDisconnectCall}
        updateNameMutation={updateNameMutation}
        updateUsernameMutation={updateUsernameMutation}
        theme={theme}
        setTheme={setTheme}
        handleGoogleSignIn={handleGoogleSignIn}
        handleMicrosoftSignIn={handleMicrosoftSignIn}
        onOktaSignIn={onOktaSignIn || handleOktaSignIn}
        handleLogout={handleLogout}
        isCreateThreadModalOpen={isCreateThreadModalOpen}
        setIsCreateThreadModalOpen={setIsCreateThreadModalOpen}
        handleCreateThread={handleCreateThread}
        isThreadDrawerOpen={isThreadDrawerOpen}
        setIsThreadDrawerOpen={setIsThreadDrawerOpen}
        activeThread={activeThread}
        threadMessages={threadMessages}
        handleSendThreadMessage={handleSendThreadMessage}
        renderFormattedMessage={renderFormattedMessage}
        activeCallChannelId={activeCallChannelId}
        setActiveCallChannelId={setActiveCallChannelId}
        isCallPiP={isCallPiP}
        setIsCallPiP={setIsCallPiP}
        isPlusOrAbove={isPlusOrAbove}
        socket={socket}
        selectedActivityAppId={selectedActivityAppId}
        setSelectedActivityAppId={setSelectedActivityAppId}
        setIsActivityOpen={setIsActivityOpen}
        navigate={navigate}
        isAuthRequiredOpen={isAuthRequiredOpen}
        setIsAuthRequiredOpen={setIsAuthRequiredOpen}
        authFeatureInfo={authFeatureInfo}
        onGuestLogin={handleGuestLogin}
        onDevMockLogin={handleDevMockLogin}
        onSsoLogin={handleSsoLogin}
        onNavigateToApps={onNavigateToApps}
        t={t}
      />

      <AddFriendDialog
        open={isAddFriendDialogOpen}
        onOpenChange={setIsAddFriendDialogOpen}
        onAddFriend={friends.onAddFriend}
        isAddingFriend={friends.isAddingFriend}
        currentUser={currentUser}
        allFriends={friends.allFriends}
        friendRequests={friends.friendRequests}
        members={members}
      />

      <UserProfileDialog
        isOpen={Boolean(profilePopup?.userId)}
        onClose={() => setProfilePopupState(null)}
        mode="peer"
        anchor={profilePopup?.anchor || 'center'}
        userId={profilePopup?.userId}
        member={profilePopup?.member}
        currentUser={currentUser}
        currentUserName={currentUserName}
        colonies={colonies}
        friends={friends}
        onOpenEditProfile={handleOpenEditProfile}
        onOpenSettings={handleOpenUserSettings}
        showDmAction={Boolean(
          profilePopup?.userId &&
            (!activeDmUserId || String(profilePopup.userId) !== String(activeDmUserId)),
        )}
        onStartDM={handleStartDM}
        onStartCall={(callType, targetMember) => {
          const peerId = targetMember?.id || profilePopup?.userId || activeDmUserId;
          if (!peerId || !handleCreateCallLog) return;
          handleCreateCallLog({
            peerId,
            peerName:
              targetMember?.name ||
              activeDmMember?.name ||
              activeChannel?.name ||
              'Direct Message',
            peerAvatar: targetMember?.avatar || activeDmMember?.avatar || null,
            type: 'outgoing',
            isVideo: callType === 'video',
            channelId: activeChannel?.id,
            duration: 'Ongoing',
          });
        }}
        onSelectColony={(colonyId) => {
          setActiveColonyId(colonyId);
          setProfilePopupState(null);
        }}
      />
    </>
  );
};

export type { ChatModalsCoordinatorProps } from '@/features/chat/presentation/components/chat-modals-coordinator-props';
