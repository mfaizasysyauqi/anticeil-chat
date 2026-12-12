import React from 'react';
import type { Colony, ColonyChannel, ColonyMember } from '@/core/types';
import { type useColonyModals } from '@/shared/hooks/colonies/use-colony-modals';
import { useMediaModals } from '@/shared/hooks/media/use-media-modals';;
import { useChannelModals } from '@/shared/hooks/channels/use-channel-modals';;
import { MediaAndColonyDialogsSection } from '@/features/chat/presentation/components/chat-dialogs/colony-dialogs-section';
import { ChannelDialogsSection } from '@/features/chat/presentation/components/chat-dialogs/channel-dialogs-section';
import { UserAndSessionDialogsSection } from '@/features/chat/presentation/components/chat-dialogs/user-and-session-dialogs-section';
import { CallAndOverlaySection } from '@/features/chat/presentation/components/chat-dialogs/call-and-overlay-section';

export interface ChatDialogsPortalProps {
  colonies?: Colony[];
  colonyModals: ReturnType<typeof useColonyModals>;
  channelModals: ReturnType<typeof useChannelModals>;
  mediaModals: ReturnType<typeof useMediaModals>;
  activeColony: Colony | null;
  activeChannel: ColonyChannel | null;
  currentUser: any;
  members: ColonyMember[];
  setMembers: React.Dispatch<React.SetStateAction<ColonyMember[]>>;
  channels: ColonyChannel[];
  colonyChannels: ColonyChannel[];
  onUpdateColony: (colonyId: string, updates: Partial<Colony>) => Promise<void>;

  isDmSearchOpen: boolean;
  setIsDmSearchOpen: (open: boolean) => void;
  dmSearchQuery: string;
  setDmSearchQuery: (q: string) => void;
  dmChannels: ColonyChannel[];
  friends?: any;
  realFriends?: any[];
  isCreateGroupDmOpen?: boolean;
  setIsCreateGroupDmOpen?: (open: boolean) => void;
  handleCreateGroupDM?: (name: string, memberIds: string[]) => void;
  setActiveColonyId: (id: string) => void;
  setActiveChannelId: (id: string) => void;
  handleStartDM: (member: ColonyMember) => void;

  isGiftModalOpen: boolean;
  setIsGiftModalOpen: (open: boolean) => void;
  handleSendGift: (gift: any) => void;

  isUserSettingsOpen: boolean;
  setIsUserSettingsOpen: (open: boolean) => void;
  userSettingsInitialSection?: string;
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
  handleLogout: () => void;

  isCreateThreadModalOpen: boolean;
  setIsCreateThreadModalOpen: (open: boolean) => void;
  handleCreateThread: (name: string, initialMessage?: string) => Promise<void>;
  isThreadDrawerOpen: boolean;
  setIsThreadDrawerOpen: (open: boolean) => void;
  activeThread: any;
  threadMessages: any[];
  handleSendThreadMessage: (content: string) => Promise<void>;
  renderFormattedMessage: (text: string) => React.ReactNode;

  activeCallChannelId: string | null;
  setActiveCallChannelId: (id: string | null) => void;
  isCallPiP: boolean;
  setIsCallPiP: (pip: boolean) => void;
  isPlusOrAbove: boolean;
  socket: any;
  selectedActivityAppId: string | null;
  setSelectedActivityAppId?: (id: string | null) => void;
  setIsActivityOpen: React.Dispatch<React.SetStateAction<boolean>>;
  navigate: (path: string) => void;

  isAuthRequiredOpen: boolean;
  setIsAuthRequiredOpen: (open: boolean) => void;
  authFeatureInfo: { title?: string; desc?: string };
  onGuestLogin?: (nickname: string) => void;
  onDevMockLogin?: (userIndex: number) => void;
  onSsoLogin?: (email: string) => void;
  onOktaSignIn?: () => void;
  onNavigateToApps?: () => void;

  t: (key: string, params?: Record<string, any>) => string;
}

export type CommunityDialogsPortalProps = ChatDialogsPortalProps;

export function ChatDialogsPortal({
  colonies = [],
  colonyModals,
  channelModals,
  mediaModals,
  activeColony,
  activeChannel,
  currentUser,
  members,
  setMembers,
  channels,
  colonyChannels,
  onUpdateColony,
  isDmSearchOpen,
  setIsDmSearchOpen,
  dmSearchQuery,
  setDmSearchQuery,
  dmChannels,
  friends,
  realFriends,
  isCreateGroupDmOpen = false,
  setIsCreateGroupDmOpen,
  handleCreateGroupDM,
  setActiveColonyId,
  setActiveChannelId,
  handleStartDM,
  isGiftModalOpen,
  setIsGiftModalOpen,
  handleSendGift,
  isUserSettingsOpen,
  setIsUserSettingsOpen,
  userSettingsInitialSection,
  handleOpenUserSettings,
  isEditProfileOpen,
  setIsEditProfileOpen,
  currentUserName,

  isMuted = false,
  setIsMuted,
  isDeafened = false,
  setIsDeafened,
  filteredMessages = [],
  handleSendMessage,
  handleDisconnectCall,
  updateNameMutation,
  updateUsernameMutation,
  theme,
  setTheme,
  handleGoogleSignIn,
  handleMicrosoftSignIn,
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
  setActiveCallChannelId,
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
  onGuestLogin,
  onDevMockLogin,
  onSsoLogin,
  onOktaSignIn,
  onNavigateToApps,
  t,
}: CommunityDialogsPortalProps) {
  const [isOnboardingWelcomeOpen, setIsOnboardingWelcomeOpen] = React.useState(false);

  React.useEffect(() => {
    const handleCloseAll = () => {
      setIsEditProfileOpen(false);
      setIsUserSettingsOpen(false);
      setIsGiftModalOpen(false);
      setIsDmSearchOpen(false);
      setIsCreateGroupDmOpen?.(false);
      setIsThreadDrawerOpen(false);
      setIsCreateThreadModalOpen(false);
    };
    window.addEventListener('anticeil:navigate-home', handleCloseAll);
    window.addEventListener('anticeil:close-all-modals', handleCloseAll);
    return () => {
      window.removeEventListener('anticeil:navigate-home', handleCloseAll);
      window.removeEventListener('anticeil:close-all-modals', handleCloseAll);
    };
  }, [
    setIsEditProfileOpen,
    setIsUserSettingsOpen,
    setIsGiftModalOpen,
    setIsDmSearchOpen,
    setIsCreateGroupDmOpen,
    setIsThreadDrawerOpen,
    setIsCreateThreadModalOpen,
  ]);

  React.useEffect(() => {
    if (
      activeColony &&
      activeColony.id !== 'anticeil' &&
      activeColony.onboarding?.enabled
    ) {
      try {
        const hasCompleted = localStorage.getItem(`anticeil_onboarded_${activeColony.id}`);
        if (!hasCompleted && activeColony.role !== 'owner') {
          setIsOnboardingWelcomeOpen(true);
        }
      } catch {}
    }
  }, [activeColony?.id, activeColony?.onboarding?.enabled, activeColony?.role]);

  return (
    <>
      <MediaAndColonyDialogsSection
        mediaModals={mediaModals}
        activeColony={activeColony}
        isGiftModalOpen={isGiftModalOpen}
        setIsGiftModalOpen={setIsGiftModalOpen}
        handleSendGift={handleSendGift}
        colonyModals={colonyModals}
        currentUser={currentUser}
        members={members}
        channels={channels}
        onUpdateColony={onUpdateColony}
        setMembers={setMembers}
        onOpenWebhooks={() => channelModals.setIsWebhookDialogOpen(true)}
        onNavigateToApps={onNavigateToApps}
        t={t}
      />

      <ChannelDialogsSection
        channelModals={channelModals}
        activeColony={activeColony}
        activeChannel={activeChannel}
        colonyChannels={colonyChannels}
        members={members}
        currentUser={currentUser}
        setActiveChannelId={setActiveChannelId}
        isDmSearchOpen={isDmSearchOpen}
        setIsDmSearchOpen={setIsDmSearchOpen}
        dmSearchQuery={dmSearchQuery}
        setDmSearchQuery={setDmSearchQuery}
        dmChannels={dmChannels}
        friends={friends}
        realFriends={realFriends}
        isCreateGroupDmOpen={isCreateGroupDmOpen}
        setIsCreateGroupDmOpen={setIsCreateGroupDmOpen}
        handleCreateGroupDM={handleCreateGroupDM}
        setActiveColonyId={setActiveColonyId}
        handleStartDM={handleStartDM}
        t={t}
      />

      <UserAndSessionDialogsSection
        colonyModals={colonyModals}
        activeColony={activeColony}
        currentUser={currentUser}
        members={members}
        t={t}
        isUserSettingsOpen={isUserSettingsOpen}
        setIsUserSettingsOpen={setIsUserSettingsOpen}
        colonies={colonies}
        currentUserName={currentUserName}
        updateNameMutation={updateNameMutation}
        updateUsernameMutation={updateUsernameMutation}
        theme={theme}
        setTheme={setTheme}
        handleGoogleSignIn={handleGoogleSignIn}
        handleLogout={handleLogout}
        userSettingsInitialSection={userSettingsInitialSection}
        isEditProfileOpen={isEditProfileOpen}
        setIsEditProfileOpen={setIsEditProfileOpen}
        handleOpenUserSettings={handleOpenUserSettings}
        isCreateThreadModalOpen={isCreateThreadModalOpen}
        setIsCreateThreadModalOpen={setIsCreateThreadModalOpen}
        activeChannel={activeChannel}
        handleCreateThread={handleCreateThread}
        isThreadDrawerOpen={isThreadDrawerOpen}
        setIsThreadDrawerOpen={setIsThreadDrawerOpen}
        activeThread={activeThread}
        threadMessages={threadMessages}
        handleSendThreadMessage={handleSendThreadMessage}
        renderFormattedMessage={renderFormattedMessage}
      />

      <CallAndOverlaySection
        channelModals={channelModals}
        members={members}
        isCallPiP={isCallPiP}
        activeCallChannelId={activeCallChannelId}
        selectedActivityAppId={selectedActivityAppId}
        channels={channels}
        activeChannel={activeChannel}
        activeColony={activeColony}
        currentUser={currentUser}
        currentUserName={currentUserName}
        isPlusOrAbove={isPlusOrAbove}
        socket={socket}
        setIsActivityOpen={setIsActivityOpen}
        setSelectedActivityAppId={setSelectedActivityAppId}
        setActiveChannelId={setActiveChannelId}
        setIsCallPiP={setIsCallPiP}
        setActiveCallChannelId={setActiveCallChannelId}
        navigate={navigate}
        isAuthRequiredOpen={isAuthRequiredOpen}
        setIsAuthRequiredOpen={setIsAuthRequiredOpen}
        handleGoogleSignIn={handleGoogleSignIn}
        handleMicrosoftSignIn={handleMicrosoftSignIn}
        onOktaSignIn={onOktaSignIn}
        onGuestLogin={onGuestLogin}
        onDevMockLogin={onDevMockLogin}
        onSsoLogin={onSsoLogin}
        authFeatureInfo={authFeatureInfo}
        filteredMessages={filteredMessages}
        isMuted={isMuted}
        setIsMuted={setIsMuted}
        isDeafened={isDeafened}
        setIsDeafened={setIsDeafened}
        handleSendMessage={handleSendMessage}
        handleDisconnectCall={handleDisconnectCall}
        handleOpenUserSettings={handleOpenUserSettings}
        isOnboardingWelcomeOpen={isOnboardingWelcomeOpen}
        setIsOnboardingWelcomeOpen={setIsOnboardingWelcomeOpen}
      />
    </>
  );
}

export const CommunityDialogsPortal = ChatDialogsPortal;
