import React, { useEffect, useState } from 'react';
import { ColonyEventsModal } from '@/features/events';
import { AddFriendDialog } from '@/features/friends';
import { ChatDialogsPortal } from '@/features/chat';
import { UserProfileDialog, type OpenUserProfilePopupDetail } from '@/features/profile';
import { colonyApi } from '../chat-api';
import { saveStoredColonies } from '../chat-defaults';
import type { Colony, ColonyChannel } from '../chat-types';

export interface ChatModalsCoordinatorProps {
  colonies?: Colony[];
  isColonyEventsModalOpen: boolean;
  setIsColonyEventsModalOpen: (open: boolean) => void;
  activeColony: Colony | null;
  channels: ColonyChannel[];
  calendarEvents: any[];
  createCalendarEvent: (e: any) => Promise<any> | any;
  currentUser: any;
  setActiveCallChannelId: (id: string | null) => void;
  setActiveChannelId: (id: string) => void;

  colonyModals: any;
  channelModals: any;
  mediaModals: any;
  activeChannel: ColonyChannel | null;
  members: any[];
  setMembers: React.Dispatch<React.SetStateAction<any[]>>;
  colonyChannels: ColonyChannel[];
  setColonies: React.Dispatch<React.SetStateAction<Colony[]>>;

  isDmSearchOpen: boolean;
  setIsDmSearchOpen: (open: boolean) => void;
  dmSearchQuery: string;
  setDmSearchQuery: (q: string) => void;
  dmChannels: any[];
  setActiveColonyId: (id: string) => void;
  handleStartDM: (member: any) => void;
  activeDmUserId?: string | null;
  activeDmMember?: any;
  handleCreateCallLog?: (log: any) => void;
  isCreateGroupDmOpen?: boolean;
  setIsCreateGroupDmOpen?: (open: boolean) => void;
  handleCreateGroupDM?: (name: string, memberIds: string[]) => void;

  isGiftModalOpen: boolean;
  setIsGiftModalOpen: (open: boolean) => void;
  handleSendGift: (gift: any) => void;

  isUserSettingsOpen: boolean;
  setIsUserSettingsOpen: (open: boolean) => void;
  userSettingsInitialSection: string;
  handleOpenUserSettings?: (section?: string) => void;
  isEditProfileOpen: boolean;
  setIsEditProfileOpen: (open: boolean) => void;
  handleOpenEditProfile?: () => void;
  currentUserName: string;
  isMuted?: boolean;
  setIsMuted?: (muted: boolean) => void;
  isDeafened?: boolean;
  setIsDeafened?: (deafened: boolean) => void;
  filteredMessages?: any[];
  handleSendMessage?: (e?: React.FormEvent, customContent?: string) => Promise<void> | void;
  handleDisconnectCall?: () => void;
  updateNameMutation: any;
  updateUsernameMutation: any;
  theme: any;
  setTheme: any;
  handleGoogleSignIn: () => void;
  handleMicrosoftSignIn?: () => void;
  handleOktaSignIn?: () => void;
  onOktaSignIn?: () => void;
  handleLogout: () => void;

  isCreateThreadModalOpen: boolean;
  setIsCreateThreadModalOpen: (open: boolean) => void;
  handleCreateThread: any;
  isThreadDrawerOpen: boolean;
  setIsThreadDrawerOpen: (open: boolean) => void;
  activeThread: any;
  threadMessages: any[];
  handleSendThreadMessage: any;
  renderFormattedMessage: any;

  activeCallChannelId: string | null;
  isCallPiP: boolean;
  setIsCallPiP: (pip: boolean) => void;
  isPlusOrAbove: boolean;
  socket: any;
  selectedActivityAppId: string | null;
  setSelectedActivityAppId: (id: string | null) => void;
  setIsActivityOpen: any;
  navigate: any;

  isAuthRequiredOpen: boolean;
  setIsAuthRequiredOpen: any;
  authFeatureInfo: any;
  handleGuestLogin?: any;
  handleDevMockLogin: any;
  handleSsoLogin?: any;

  isAddFriendDialogOpen: boolean;
  setIsAddFriendDialogOpen: (open: boolean) => void;
  friends: any;
  onNavigateToApps?: () => void;

  t: (key: string, params?: Record<string, any>) => string;
}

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
  const [profilePopupState, setProfilePopupState] = useState<{
    channelId?: string | null;
    detail: OpenUserProfilePopupDetail;
  } | null>(null);

  const profilePopup =
    profilePopupState &&
    (profilePopupState.detail.source !== 'dm-header' ||
      profilePopupState.channelId === activeChannel?.id)
      ? profilePopupState.detail
      : null;

  useEffect(() => {
    const onOpenProfile = (e: Event) => {
      const detail = (e as CustomEvent<OpenUserProfilePopupDetail>).detail;
      if (!detail?.userId) return;
      setProfilePopupState((prev) => {
        if (
          detail.toggle &&
          prev &&
          String(prev.detail.userId) === String(detail.userId) &&
          prev.detail.source === detail.source
        ) {
          return null;
        }
        return { channelId: activeChannel?.id, detail };
      });
    };

    const onToggleDmProfile = () => {
      if (!activeDmUserId) return;
      setProfilePopupState((prev) => {
        if (
          prev &&
          prev.detail.source === 'dm-header' &&
          prev.channelId === activeChannel?.id &&
          String(prev.detail.userId) === String(activeDmUserId)
        ) {
          return null;
        }
        return {
          channelId: activeChannel?.id,
          detail: {
            userId: activeDmUserId,
            member: activeDmMember,
            anchor: 'top-right',
            source: 'dm-header',
          },
        };
      });
    };

    const onCloseAll = () => setProfilePopupState(null);

    window.addEventListener('anticeil:open-user-profile', onOpenProfile);
    window.addEventListener('anticeil:toggle-dm-profile', onToggleDmProfile);
    window.addEventListener('anticeil:close-all-modals', onCloseAll);
    return () => {
      window.removeEventListener('anticeil:open-user-profile', onOpenProfile);
      window.removeEventListener('anticeil:toggle-dm-profile', onToggleDmProfile);
      window.removeEventListener('anticeil:close-all-modals', onCloseAll);
    };
  }, [activeDmUserId, activeDmMember, activeChannel?.id]);

  useEffect(() => {
    const isDmHeaderOpen = Boolean(
      profilePopup &&
        profilePopup.source === 'dm-header' &&
        activeDmUserId &&
        String(profilePopup.userId) === String(activeDmUserId),
    );
    window.dispatchEvent(
      new CustomEvent('anticeil:dm-profile-open-changed', { detail: isDmHeaderOpen }),
    );
  }, [profilePopup, activeDmUserId]);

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
