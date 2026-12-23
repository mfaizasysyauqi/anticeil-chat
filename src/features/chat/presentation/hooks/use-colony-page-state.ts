import { useEffect, useMemo } from 'react';
import { MessageRequestItem } from '@/shared/contracts/message-requests/index';;
import { renderFormattedMessage } from '@/shared/utils/format-message';;
import type { ChatPageContentProps } from '@/features/chat/presentation/components/chat-page-content';
import { buildChatPageProps } from '@/features/chat/presentation/hooks/use-colony-props-builder';
import { useOlderMessagesPaging } from '@/features/chat/presentation/hooks/use-older-messages';
import { useOfflineOutbox } from '@/features/chat/presentation/hooks/use-offline-outbox';
import { useMessageSync } from '@/features/chat/presentation/hooks/use-message-sync';
import { useFeedAutoScroll } from '@/features/chat/presentation/hooks/use-feed-auto-scroll';
import { useFileAttachments } from '@/features/chat/presentation/hooks/use-file-attachments';
import { useMessageActions } from '@/features/chat/presentation/hooks/use-message-actions';
import { useAntAppLauncher } from '@/features/chat/presentation/hooks/use-antapp-launcher';
import { useColonyPageShell } from '@/features/chat/presentation/hooks/use-colony-page-shell';
import { useProfileMutations } from '@/features/chat/presentation/hooks/use-profile-mutations';
import { useDisconnectCall } from '@/features/chat/presentation/hooks/use-disconnect-call';
import { createNotificationJumpHandler } from '@/features/chat/presentation/hooks/create-notification-jump-handler';
import { useKanbanCardsUpdate } from '@/features/chat/presentation/hooks/use-kanban-cards-update';
import { useChatMembers } from '@/features/chat/presentation/hooks/use-chat-members';
import { useChatInitLoader } from '@/features/chat/presentation/hooks/use-chat-init-loader';

export function useColonyPageState(): ChatPageContentProps {
  const shell = useColonyPageShell();
  shell.openCreateColonyRef.current = () => shell.colonyModals.setIsCreateHubOpen(true);

  useChatInitLoader({
    currentUser: shell.currentUser,
    activeColonyId: shell.activeColonyId,
    activeChannelId: shell.activeChannelId,
    colonyChannels: shell.colonyChannels,
    members: shell.members,
    activeCallCounts: shell.activeCallCounts,
    setChannels: shell.setChannels,
    setMembers: shell.setMembers,
    setColonies: shell.setColonies,
    setActiveColonyId: shell.setActiveColonyId,
    setActiveChannelId: shell.setActiveChannelId,
    setActiveCallChannelId: shell.setActiveCallChannelId,
    setIsCallPiP: shell.setIsCallPiP,
    setSelectedAntAppId: shell.setSelectedAntAppId,
    setIsAntAppOpen: shell.setIsAntAppOpen,
    setMessagesMap: shell.setMessagesMap,
    handleJoinColony: shell.colonyModals.handleJoinColony,
    onOpenInvitePreview: (code) => shell.colonyModals.setPendingInvitePreviewCode(code),
    setPinnedMessages: shell.setPinnedMessages,
    setChannelNotification: shell.setChannelNotification,
    setChannelThreads: shell.threadManager.setChannelThreads,
    setThreadsMap: shell.threadManager.setThreadsMap,
    setSubscriptionPlan: shell.setSubscriptionPlan,
    setUnreadCounts: shell.setUnreadCounts,
  });

  useEffect(() => {
    const onMessagesCleared = (e: Event) => {
      const ids: string[] = (e as CustomEvent)?.detail?.channelIds || [];
      if (ids.length === 0) return;
      shell.setMessagesMap((prev) => {
        const next = { ...prev };
        ids.forEach((cid) => {
          delete next[cid];
        });
        return next;
      });
    };
    window.addEventListener('anticeil_messages_cleared', onMessagesCleared);
    return () => window.removeEventListener('anticeil_messages_cleared', onMessagesCleared);
  }, [shell.setMessagesMap]);

  const currentMessages = shell.activeChannel ? shell.messagesMap[shell.activeChannel.id] || [] : [];
  const filteredMessages = useMemo(() => {
    if (!shell.searchQuery.trim()) return currentMessages;
    const q = shell.searchQuery.toLowerCase();
    return currentMessages.filter(
      (m) =>
        (m.content && m.content.toLowerCase().includes(q)) ||
        (m.senderName && m.senderName.toLowerCase().includes(q)),
    );
  }, [currentMessages, shell.searchQuery]);

  const { hasMoreOlderMessages, isLoadingOlderMessages, handleLoadOlderMessages } =
    useOlderMessagesPaging({
      activeChannelId: shell.activeChannel?.id,
      messages: currentMessages,
      setMessagesMap: shell.setMessagesMap,
    });

  useFeedAutoScroll({
    activeChannelId: shell.activeChannelId,
    messages: currentMessages,
    endRef: shell.messagesEndRef,
    unreadCount: shell.activeUnreadCount,
  });

  useOfflineOutbox({ setMessagesMap: shell.setMessagesMap, t: shell.t });
  useMessageSync(shell.activeChannelId);

  const messageActions = useMessageActions({
    currentUser: shell.currentUser,
    activeChannel: shell.activeChannel,
    activeColony: shell.activeColony,
    members: shell.members,
    allFriends: shell.chatSubsystems.friends?.allFriends || [],
    replyingToMessage: shell.replyingToMessage,
    setReplyingToMessage: shell.setReplyingToMessage,
    inputText: shell.inputText,
    setInputText: shell.setInputText,
    stagedAttachment: shell.stagedAttachment,
    setStagedAttachment: shell.setStagedAttachment,
    stagedAttachments: shell.stagedAttachments,
    setStagedAttachments: shell.setStagedAttachments,
    messagesMap: shell.messagesMap,
    setMessagesMap: shell.setMessagesMap,
    setPinnedMessages: shell.setPinnedMessages,
    setIsMediaPickerOpen: shell.mediaModals.setIsMediaPickerOpen,
    setIsGiftModalOpen: shell.setIsGiftModalOpen,
    setIsPinnedPopoverOpen: shell.setIsPinnedPopoverOpen,
    setAuthFeatureInfo: shell.setAuthFeatureInfo,
    setIsAuthRequiredOpen: shell.setIsAuthRequiredOpen,
    createCalendarEvent: shell.chatSubsystems.createCalendarEvent,
    t: shell.t,
  });

  const handleFileChange = useFileAttachments({
    activeChannel: shell.activeChannel,
    activeColony: shell.activeColony,
    stagedAttachments: shell.stagedAttachments,
    setStagedAttachments: shell.setStagedAttachments,
  });

  const handleJumpToNotification = createNotificationJumpHandler({
    handleMarkNotificationRead: shell.chatSubsystems.handleMarkNotificationRead,
    setActiveColonyId: shell.setActiveColonyId,
    setActiveChannelId: shell.setActiveChannelId,
    setHomeView: shell.setHomeView,
    navigate: shell.navigate,
  });

  const { handleLaunchAntApp } = useAntAppLauncher({
    channels: shell.channels,
    setChannels: shell.setChannels,
    dmChannels: shell.dmChannels,
    activeChannel: shell.activeChannel,
    activeCallChannelId: shell.activeCallChannelId,
    activeColonyId: shell.activeColonyId,
    activeColony: shell.activeColony,
    currentUser: shell.currentUser,
    members: shell.members,
    socket: shell.socket,
    t: shell.t,
    selectedAntAppId: shell.selectedAntAppId,
    setSelectedAntAppId: shell.setSelectedAntAppId,
    setIsTemplatePopoverOpen: shell.setIsTemplatePopoverOpen,
    setActiveColonyId: shell.setActiveColonyId,
    setActiveChannelId: shell.setActiveChannelId,
    setActiveCallChannelId: shell.setActiveCallChannelId,
    setIsCallPiP: shell.setIsCallPiP,
    setIsAntAppOpen: shell.setIsAntAppOpen,
    setMessagesMap: shell.setMessagesMap,
    requireAuth: shell.requireAuth,
  });

  const handleDisconnectCall = useDisconnectCall({
    activeCallChannelId: shell.activeCallChannelId,
    activeChannel: shell.activeChannel,
    socket: shell.socket,
    colonyChannels: shell.colonyChannels,
    channels: shell.channels,
    activeColonyId: shell.activeColonyId,
    setActiveCallCounts: shell.setActiveCallCounts,
    setActiveCallChannelId: shell.setActiveCallChannelId,
    setSelectedAntAppId: shell.setSelectedAntAppId,
    setIsAntAppOpen: shell.setIsAntAppOpen,
    setIsCallPiP: shell.setIsCallPiP,
    setActiveChannelId: shell.setActiveChannelId,
  });

  const { updateNameMutation, updateUsernameMutation } = useProfileMutations({
    currentUser: shell.currentUser,
    setMembers: shell.setMembers,
    t: shell.t,
  });

  const {
    currentUserName,
    displayMembers,
    handleStartDM,
    handleCloseDM,
    handleLeaveGroupDM,
    handleCreateGroupDM,
    handleAddMemberToGroupDM,
    allKnownMembers,
    isDmMode,
    activeDmUserId,
    activeDmMember,
  } = useChatMembers({
    members: shell.members,
    currentUser: shell.currentUser,
    activeColony: shell.activeColony,
    activeChannel: shell.activeChannel,
    channels: shell.channels,
    isHome: shell.isHome,
    friendsList: shell.chatSubsystems.friends.allFriends,
    setChannels: shell.setChannels,
    setActiveColonyId: shell.setActiveColonyId,
    setActiveChannelId: shell.setActiveChannelId,
    setHomeView: shell.setHomeView,
    setIsMobileChannelsOpen: shell.setIsMobileChannelsOpen,
    setIsMobileMembersOpen: shell.setIsMobileMembersOpen,
    requireAuth: shell.requireAuth,
  });

  const handleKanbanCardsUpdate = useKanbanCardsUpdate(shell.activeChannel);

  const handleAcceptMessageRequest = async (item: MessageRequestItem) => {
    await shell.chatSubsystems.handleAcceptMessageRequestRaw(item);
  };

  const handleOpenUserSettings = (section: string = 'account') => {
    if (!shell.currentUser && shell.requireAuth) {
      shell.requireAuth(
        () => shell.chatSubsystems.handleOpenUserSettings(section),
        shell.t('Pengaturan Pengguna'),
        shell.t('Masuk ke Anticeil untuk mengakses dan mengelola pengaturan akun Anda.'),
      );
      return;
    }
    shell.chatSubsystems.handleOpenUserSettings(section);
  };

  const handleOpenEditProfile = () => {
    if (!shell.currentUser && shell.requireAuth) {
      shell.requireAuth(
        () => shell.chatSubsystems.handleOpenEditProfile(),
        shell.t('Edit Profil'),
        shell.t('Masuk ke Anticeil untuk mengubah profil akun Anda.'),
      );
      return;
    }
    shell.chatSubsystems.handleOpenEditProfile();
  };

  return buildChatPageProps({
    ...shell,
    ...shell.chatSubsystems,
    ...shell.colonyModals,
    ...shell.channelModals,
    ...shell.mediaModals,
    ...shell.threadManager,
    ...messageActions,
    handleStartDM,
    handleCloseDM,
    handleLeaveGroupDM,
    handleCreateGroupDM,
    handleAddMemberToGroupDM,
    allKnownMembers,
    currentUserName,
    handleOpenUserSettings,
    isDmMode,
    activeDmUserId,
    activeDmMember,
    displayMembers,
    handleAcceptMessageRequest,
    handleJumpToNotification,
    handleLaunchAntApp,
    handleDisconnectCall,
    handleKanbanCardsUpdate,
    filteredMessages,
    hasMoreOlderMessages,
    isLoadingOlderMessages,
    handleLoadOlderMessages,
    handleFileChange,
    handleOpenEditProfile,
    updateNameMutation,
    updateUsernameMutation,
    renderFormattedMessage,
  });
}
