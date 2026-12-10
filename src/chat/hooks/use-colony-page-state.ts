import { useAuthSession } from '@/features/auth';
import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
dayjs.extend(relativeTime);
import { useTranslation } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { type MessageRequestItem } from '@/features/message-requests';
import { type KanbanCard } from '@/features/kanban';
import {
  useResizableSidebar,
  useChannelPinsNotifications,
} from '@/features/channels';
import { renderFormattedMessage, useColonySocket, messagesApi } from '@/features/chat';
import { processFilesBatch } from '@/features/chat-input';
import { useChatModalsState } from './use-chat-modals-state';
import { useChatSubsystems } from './use-chat-subsystems';
import { useActivityLauncher } from './use-activity-launcher';
import { useMessageActions } from './use-message-actions';
import { useThreadManager } from './use-thread-manager';
import { useUrlSync } from './use-url-sync';
import { useColonyData } from './use-colony-data';
import { useChatNavigation } from './use-chat-navigation';
import { useChatMembers } from './use-chat-members';
import { useChatInitLoader } from './use-chat-init-loader';
import { useChatViewModes } from './use-chat-view-modes';
import { useSocket } from '@/providers/socket-provider';
import { useVoiceCallState } from '@/features/voice';
import { clearChannelWatchCache } from '@/features/voice/components/activities/hooks/use-youtube-player';
import { securityApi } from '@/features/user-settings/api/security-api';
import { toast } from 'sonner';
import { DEFAULT_COLONIES } from '../chat-defaults';
import type { ColonyAttachment, ColonyMessage } from '../chat-types';
import type { ChatPageContentProps } from '../components/chat-page-content';
import { buildChatPageProps } from './use-colony-props-builder';

const MESSAGES_PAGE_SIZE = 200;

export function useColonyPageState(): ChatPageContentProps {
  const { t } = useTranslation();
  const { theme, setTheme } = useTheme();
  const navigate = useNavigate();

  const [isAddFriendDialogOpen, setIsAddFriendDialogOpen] = useState(false);
  const openCreateColonyRef = useRef<() => void>(() => {});

  // ── 1. Colony & Channel Data Hook ──────────────────────────────────
  const {
    colonies,
    setColonies,
    activeColonyId,
    setActiveColonyId,
    channels,
    setChannels,
    activeChannelId,
    setActiveChannelId,
    members,
    setMembers,
    activeColony,
  } = useColonyData({
    onOpenCreateColony: () => openCreateColonyRef.current?.(),
    onOpenAddFriend: () => setIsAddFriendDialogOpen(true),
  });

  // ── 2. Auth & Session Hook ─────────────────────────────────────────
  const authSession = useAuthSession({
    t,
    onResetAppState: () => {
      setColonies(DEFAULT_COLONIES);
      setChannels([]);
      setMembers([]);
      setMessagesMap({});
      setActiveColonyId('anticeil');
      setActiveChannelId('');
    },
  });
  const { currentUser, requireAuth } = authSession;

  const [subscriptionPlan, setSubscriptionPlan] = useState<string>('free');
  const platform: any = useMemo(() => ({ name: 'Anticeil', plan: { plan: subscriptionPlan } }), [subscriptionPlan]);
  const isPlusOrAbove = subscriptionPlan !== 'free' && subscriptionPlan !== 'none' && Boolean(subscriptionPlan);
  const socket = useSocket();

  // ── 3. Voice & Call State Hook ─────────────────────────────────────
  const voiceCallState = useVoiceCallState({ socket });
  const {
    activeCallChannelId,
    setActiveCallChannelId,
    isCallPiP,
    setIsCallPiP,
    isActivityOpen,
    setIsActivityOpen,
    activeCallCounts,
    setActiveCallCounts,
    selectedActivityAppId,
    setSelectedActivityAppId,
    appsSearchQuery,
    setAppsSearchQuery,
  } = voiceCallState;

  const [replyingToMessage, setReplyingToMessage] = useState<ColonyMessage | null>(null);
  const [messagesMap, setMessagesMap] = useState<Record<string, ColonyMessage[]>>({});

  const [inputText, setInputText] = useState('');
  const [stagedAttachments, setStagedAttachments] = useState<ColonyAttachment[]>([]);
  const stagedAttachment = stagedAttachments[0] || null;
  const setStagedAttachment = useCallback((att: ColonyAttachment | null) => {
    if (att) setStagedAttachments([att]);
    else setStagedAttachments([]);
  }, []);
  const [showMemberList, setShowMemberList] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isTemplatePopoverOpen, setIsTemplatePopoverOpen] = useState(false);

  // Modals & Media Hook
  const modalsState = useChatModalsState({
    colonies,
    setColonies,
    channels,
    setChannels,
    activeColony,
    setActiveColonyId,
    setActiveChannelId,
    setActiveCallChannelId,
    setIsCallPiP,
    setSelectedActivityAppId,
    setIsActivityOpen,
    setMembers,
    activeColonyId,
    activeChannelId,
    t,
  });
  const { colonyModals, channelModals, mediaModals, isGiftModalOpen, setIsGiftModalOpen, claimedGifts, setClaimedGifts } = modalsState;
  const { setIsCreateHubOpen, setColonyToEdit, setColonyToDelete, setIsInviteOpen, setIsServerSettingsOpen, setColonySettingsSection } = colonyModals;
  const { setIsCreateChannelOpen, setNewChannelCategory, setNewChannelType, handleOpenEditChannel } = channelModals;
  const { isMediaPickerOpen, setIsMediaPickerOpen, activeMediaTab, setActiveMediaTab, mediaSearchQuery, setMediaSearchQuery, selectedGifCategory, setSelectedGifCategory, serverDbEmojis, serverDbStickers, setIsQuickAddEmojiOpen, setIsQuickAddStickerOpen } = mediaModals;

  openCreateColonyRef.current = () => setIsCreateHubOpen(true);

  // ── 5. Navigation Resolution Hook ──────────────────────────────────
  const {
    colonyChannels,
    dmChannels,
    isHome,
    activeChannel,
  } = useChatNavigation({
    channels,
    activeColonyId,
    activeChannelId,
    currentUser,
    members,
    activeCallChannelId,
    setActiveCallChannelId,
    setIsCallPiP,
  });

  // Thread Manager Hook
  const threadManager = useThreadManager({
    activeChannel,
    currentUser,
    t,
  });

  const { sidebarWidth, isResizingSidebar, handleSidebarResizeStart, handleSidebarResizeReset } = useResizableSidebar();
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // ── 6. WebSocket Hook ──────────────────────────────────────────────
  useColonySocket({
    socket,
    activeChannelId,
    setActiveChannelId,
    setMessagesMap,
    setChannels,
    setColonies,
    activeColonyId,
    setActiveColonyId,
    currentUser,
  });

  // ── 8. Feature Subsystems & Members Sync Hook ─────────────────────
  const chatSubsystems = useChatSubsystems({ currentUser, members, dmChannels, t });
  const {
    calendarEvents,
    createCalendarEvent,
    updateCalendarEvent,
    deleteCalendarEvent,
    isColonyEventsModalOpen,
    setIsColonyEventsModalOpen,
    assignments,
    handleToggleComplete,
    handleUpdateAssignment,
    handleDeleteAssignment,
    callLogs,
    handleCreateCallLog,
    handleDeleteCallLog,
    messageRequests,
    handleAcceptMessageRequestRaw,
    handleIgnoreMessageRequest,
    handleReportSpamMessageRequest,
    notifications,
    notificationsLoadError,
    refetchNotifications,
    handleMarkNotificationRead,
    handleMarkAllNotificationsRead,
    unreadNotifCount,
    friends,
    isUserSettingsOpen, setIsUserSettingsOpen, userSettingsInitialSection,
    isEditProfileOpen, setIsEditProfileOpen,
    isDmSearchOpen,
    setIsDmSearchOpen,
    dmSearchQuery,
    setDmSearchQuery,
    isCreateGroupDmOpen,
    setIsCreateGroupDmOpen,
  } = chatSubsystems;

  // Wrapped settings & profile openers with strict auth guard
  const handleOpenUserSettings = (section: string = 'account') => {
    if (!currentUser && requireAuth) {
      requireAuth(
        () => chatSubsystems.handleOpenUserSettings(section),
        t('Pengaturan Pengguna'),
        t('Masuk ke Anticeil untuk mengakses dan mengelola pengaturan akun Anda.'),
      );
      return;
    }
    chatSubsystems.handleOpenUserSettings(section);
  };

  const handleOpenEditProfile = () => {
    if (!currentUser && requireAuth) {
      requireAuth(
        () => chatSubsystems.handleOpenEditProfile(),
        t('Edit Profil'),
        t('Masuk ke Anticeil untuk mengubah profil akun Anda.'),
      );
      return;
    }
    chatSubsystems.handleOpenEditProfile();
  };

  // View Modes & UI Layout State Hook
  const {
    unreadCounts,
    setUnreadCounts,
    homeView,
    setHomeView,
    railMode,
    setRailMode: _setRailMode,
    handleToggleRailMode,
    collapsedCategories,
    setCollapsedCategories,
    isMuted,
    setIsMuted,
    isDeafened,
    setIsDeafened,
    isMobileChannelsOpen,
    setIsMobileChannelsOpen,
    isMobileMembersOpen,
    setIsMobileMembersOpen,
    isDesktopSidebarCollapsed,
    setIsDesktopSidebarCollapsed,
    toggleDesktopSidebarCollapsed,
    isAiCommandCenterView,
    isFriendsView,
    isMessageRequestsView,
    isNotificationsView,
    isCalendarView,
    isAssignmentsView,
    isCallsView,
    isAppsView,
    isShopView,
    isQuestsView,
    isColoniesView,
  } = useChatViewModes({
    isHome,
    activeChannel,
    unreadNotifCount,
    setActiveColonyId,
    setActiveChannelId,
    t,
  });

  const activeDmUsername = useMemo(() => {
    if (!isHome || !activeChannel || activeChannel.isGroupDm || activeChannel.id?.startsWith('gdm-')) {
      return null;
    }
    const chUsername = (activeChannel as any)?.username;
    if (chUsername) return String(chUsername);
    const peerId = activeChannel.dmUserId;
    const matchFriend = friends.allFriends.find(
      (f) => (peerId && f.id === peerId) || (activeChannel.name && f.name.toLowerCase() === activeChannel.name.toLowerCase()),
    );
    if (matchFriend?.username) return matchFriend.username;
    const matchMember = members.find(
      (m) => (peerId && m.id === peerId) || (activeChannel.name && m.name.toLowerCase() === activeChannel.name.toLowerCase()),
    );
    return matchMember?.username || null;
  }, [isHome, activeChannel, friends.allFriends, members]);

  // ── URL & Path Sync Hook ───────────────────────────────────────────
  useUrlSync({
    activeColonyId,
    activeChannelId,
    activeDmUsername,
    selectedActivityAppId,
    channelsCount: channels.length,
    isActivityOpen,
    homeView,
    setHomeView,
    setActiveColonyId,
    setActiveChannelId,
  });

  // Global Home Navigation Event Listener (e.g. Shop, Friends, Colonies from dialogs/modals)
  useEffect(() => {
    const handleNavigateHome = (e: Event) => {
      const customEvent = e as CustomEvent<string>;
      const targetView = customEvent.detail as any;
      if (targetView) {
        setActiveColonyId('anticeil');
        setActiveChannelId('');
        setHomeView(targetView);
      }
    };
    window.addEventListener('anticeil:navigate-home', handleNavigateHome);
    return () => window.removeEventListener('anticeil:navigate-home', handleNavigateHome);
  }, [setActiveColonyId, setActiveChannelId, setHomeView]);

  // Channel Pins & Notifications Hook
  const {
    isPinnedPopoverOpen,
    setIsPinnedPopoverOpen,
    pinnedMessages,
    setPinnedMessages,
    isNotificationDropdownOpen: _isNotificationDropdownOpen,
    setIsNotificationDropdownOpen: _setIsNotificationDropdownOpen,
    channelNotification,
    setChannelNotification,
    handleUpdateNotification,
  } = useChannelPinsNotifications({
    activeChannel,
    socket,
  });

  // ── 7. Initial Data Loader Hook ────────────────────────────────────
  useChatInitLoader({
    currentUser,
    activeColonyId,
    activeChannelId,
    colonyChannels,
    members,
    activeCallCounts,
    setChannels,
    setMembers,
    setColonies,
    setActiveColonyId,
    setActiveChannelId,
    setActiveCallChannelId,
    setIsCallPiP,
    setSelectedActivityAppId,
    setIsActivityOpen,
    setMessagesMap,
    handleJoinColony: colonyModals.handleJoinColony,
    onOpenInvitePreview: (code) => colonyModals.setPendingInvitePreviewCode(code),
    setPinnedMessages,
    setChannelNotification,
    setChannelThreads: threadManager.setChannelThreads,
    setThreadsMap: threadManager.setThreadsMap,
    setSubscriptionPlan,
    setUnreadCounts,
  });

  useEffect(() => {
    const onMessagesCleared = (e: Event) => {
      const ids: string[] = (e as CustomEvent)?.detail?.channelIds || [];
      if (ids.length === 0) return;
      setMessagesMap((prev) => {
        const next = { ...prev };
        ids.forEach((cid) => {
          delete next[cid];
        });
        return next;
      });
    };
    window.addEventListener('anticeil_messages_cleared', onMessagesCleared);
    return () => window.removeEventListener('anticeil_messages_cleared', onMessagesCleared);
  }, []);

  const currentMessages = activeChannel ? messagesMap[activeChannel.id] || [] : [];
  const filteredMessages = useMemo(() => {
    if (!searchQuery.trim()) return currentMessages;
    const q = searchQuery.toLowerCase();
    return currentMessages.filter(
      (m) =>
        (m.content && m.content.toLowerCase().includes(q)) ||
        (m.senderName && m.senderName.toLowerCase().includes(q)),
    );
  }, [currentMessages, searchQuery]);

  const [olderMessagePages, setOlderMessagePages] = useState<
    Record<string, { hasMore: boolean; isLoading: boolean }>
  >({});
  const loadingOlderRef = useRef(false);
  const activeOlderPage = activeChannel ? olderMessagePages[activeChannel.id] : undefined;
  const hasMoreOlderMessages = activeOlderPage
    ? activeOlderPage.hasMore
    : currentMessages.length >= MESSAGES_PAGE_SIZE;
  const isLoadingOlderMessages = Boolean(activeOlderPage?.isLoading);

  const handleLoadOlderMessages = async (): Promise<number> => {
    const channelId = activeChannel?.id;
    if (!channelId || loadingOlderRef.current) return 0;
    const existing = messagesMap[channelId] || [];
    const oldest = existing[0];
    if (!oldest?.createdAt) {
      setOlderMessagePages((prev) => ({ ...prev, [channelId]: { hasMore: false, isLoading: false } }));
      return 0;
    }
    loadingOlderRef.current = true;
    setOlderMessagePages((prev) => ({
      ...prev,
      [channelId]: { hasMore: prev[channelId]?.hasMore ?? true, isLoading: true },
    }));
    try {
      const before = new Date(new Date(oldest.createdAt).getTime() + 1).toISOString();
      const page = await messagesApi.getMessages(channelId, { before, limit: MESSAGES_PAGE_SIZE });
      const seen = new Set(existing.map((m) => m.id));
      const fresh = page.filter((m) => m.id && !seen.has(m.id));
      if (fresh.length > 0) {
        setMessagesMap((prev) => {
          const current = prev[channelId] || [];
          const currentIds = new Set(current.map((m) => m.id));
          const toPrepend = fresh.filter((m) => !currentIds.has(m.id));
          if (toPrepend.length === 0) return prev;
          return { ...prev, [channelId]: [...toPrepend, ...current] };
        });
      }
      setOlderMessagePages((prev) => ({
        ...prev,
        [channelId]: { hasMore: page.length > 0 && fresh.length > 0, isLoading: false },
      }));
      return fresh.length;
    } finally {
      loadingOlderRef.current = false;
    }
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const lastMessageId = currentMessages[currentMessages.length - 1]?.id;
  useEffect(() => {
    scrollToBottom();
  }, [activeChannelId, lastMessageId]);

  // Message Actions Hook
  const messageActions = useMessageActions({
    currentUser,
    activeChannel,
    activeColony,
    members,
    allFriends: friends?.allFriends || [],
    replyingToMessage,
    setReplyingToMessage,
    inputText,
    setInputText,
    stagedAttachment,
    setStagedAttachment,
    stagedAttachments,
    setStagedAttachments,
    messagesMap,
    setMessagesMap,
    setPinnedMessages,
    setIsMediaPickerOpen,
    setIsGiftModalOpen,
    setIsPinnedPopoverOpen,
    setAuthFeatureInfo: authSession.setAuthFeatureInfo,
    setIsAuthRequiredOpen: authSession.setIsAuthRequiredOpen,
    createCalendarEvent,
    t,
  });

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files) return;
    const isDmChannel = Boolean(
      activeChannel?.category === 'DIRECT MESSAGES' ||
        activeChannel?.id?.startsWith('dm-') ||
        activeChannel?.id?.startsWith('gdm-'),
    );
    processFilesBatch(
      e.target.files,
      stagedAttachments.length,
      (newAtt) => setStagedAttachments((prev) => [...prev, newAtt as ColonyAttachment]),
      () => {
        window.dispatchEvent(new CustomEvent('anticeil_too_many_uploads'));
      },
      {
        colonyBoostTier: activeColony?.boostTier || 0,
        retention: {
          scope:
            isDmChannel || !activeColony?.id || activeColony.id === 'anticeil'
              ? 'personal'
              : 'colony',
          colonyId: activeColony?.id,
          channelId: activeChannel?.id,
        },
      },
    );
    e.target.value = '';
  };

  const handleJumpToNotification = (item: any) => {
    if (!item) return;
    handleMarkNotificationRead(item.id);
    const targetColonyId = item.colonyId || 'anticeil';
    const isDirectMessage = Boolean(
      item.channelId?.startsWith('dm-') || item.channelId?.startsWith('gdm-')
    );

    setActiveColonyId(targetColonyId);
    if (item.channelId) {
      setActiveChannelId(item.channelId);
    }
    setHomeView(null as any);

    // Sync URL with React Router navigate
    if (isDirectMessage) {
      navigate(`/channels/@me/${item.channelId}`);
    } else if (targetColonyId && targetColonyId !== 'anticeil') {
      navigate(`/channels/${targetColonyId}${item.channelId ? '/' + item.channelId : ''}`);
    } else if (item.channelId) {
      navigate(`/channels/${targetColonyId}/${item.channelId}`);
    }

    // Scroll & highlight target message with polling retry until rendered
    if (item.messageId) {
      let attempts = 0;
      const tryJump = () => {
        const el = document.getElementById(`msg-${item.messageId}`);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
          el.classList.add('bg-primary/20', 'transition-colors', 'duration-500');
          setTimeout(() => el.classList.remove('bg-primary/20'), 2500);
        } else if (attempts < 20) {
          attempts++;
          setTimeout(tryJump, 150);
        }
      };
      setTimeout(tryJump, 150);
    }
  };

  // Activity Launcher Hook
  const { handleLaunchActivity } = useActivityLauncher({
    channels,
    setChannels,
    dmChannels,
    activeChannel,
    activeCallChannelId,
    activeColonyId,
    activeColony,
    currentUser,
    members,
    socket,
    t,
    selectedActivityAppId,
    setSelectedActivityAppId,
    setIsTemplatePopoverOpen,
    setActiveColonyId,
    setActiveChannelId,
    setActiveCallChannelId,
    setIsCallPiP,
    setIsActivityOpen,
    setMessagesMap,
    requireAuth,
  });

  const handleDisconnectCall = useCallback(() => {
    const channelToLeave = activeCallChannelId || (activeChannel?.type === 'voice' ? activeChannel.id : null);
    if (channelToLeave && socket) {
      socket.emit('COMMUNITY_CALL_ACTIVITY_EVENT', {
        channelId: channelToLeave,
        action: 'ACTIVITY_STOP',
        payload: {},
      });
      socket.emit('COMMUNITY_VOICE_CALL_LEAVE', { channelId: channelToLeave });
    }
    if (channelToLeave) {
      setActiveCallCounts((prev) => {
        if (!prev[channelToLeave]) return prev;
        const next = { ...prev };
        delete next[channelToLeave];
        return next;
      });
    }
    setActiveCallChannelId(null);
    setSelectedActivityAppId(null);
    setIsActivityOpen(false);
    setIsCallPiP(false);

    if (channelToLeave) {
      clearChannelWatchCache(channelToLeave);
    }
    clearChannelWatchCache();

    // Clean up activity from URL and notify any standalone sessions
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.delete('activity');
      window.history.replaceState(null, '', url.toString());
      window.dispatchEvent(new CustomEvent('anticeil_activity_close', { detail: { channelId: channelToLeave } }));
    }

    // Only switch to default text channel if we were actively leaving a voice channel
    if (channelToLeave) {
      const currentColonyId = activeColonyId || activeChannel?.colonyId;
      const defaultText =
        colonyChannels.find((c) => (c.type === 'text' || !c.type) && !c.isDirectMessage) ||
        channels.find((c) => (c.colonyId || 'anticeil') === currentColonyId && (c.type === 'text' || !c.type) && !c.isDirectMessage) ||
        channels.find((c) => (c.type === 'text' || !c.type) && !c.isDirectMessage);
      if (defaultText) {
        setActiveChannelId(defaultText.id);
      } else {
        setActiveChannelId('');
      }
    }
  }, [
    activeCallChannelId,
    activeChannel,
    socket,
    colonyChannels,
    channels,
    activeColonyId,
    setActiveCallCounts,
    setActiveCallChannelId,
    setSelectedActivityAppId,
    setIsActivityOpen,
    setIsCallPiP,
    setActiveChannelId,
  ]);

  const [isSavingDisplayName, setIsSavingDisplayName] = useState(false);
  const [isSavingUsername, setIsSavingUsername] = useState(false);

  const updateNameMutation = useMemo(
    () => ({
      isPending: isSavingDisplayName,
      mutateAsync: async (d: { firstName?: string; lastName?: string; displayName?: string }) => {
        const nextName = (d.displayName || `${d.firstName || ''} ${d.lastName || ''}`).trim();
        setIsSavingDisplayName(true);
        try {
          const data = await securityApi.updateDisplayName(nextName);
          const fullName = data.displayName || nextName;
          setMembers((prev) =>
            prev.map((m) =>
              m.id === currentUser?.id || m.email === currentUser?.email
                ? { ...m, name: fullName }
                : m,
            ),
          );
          toast.success(
            data.reverted
              ? t('Nama tampilan dikembalikan ke "{{name}}" (berlaku masa tunggu 14 hari dari sekarang).', {
                  name: fullName,
                })
              : t('Nama tampilan berhasil diperbarui menjadi {{name}}! 🎉', { name: fullName }),
          );
          return data;
        } catch (err: any) {
          toast.error(err?.message || t('Gagal mengubah nama tampilan.'));
          throw err;
        } finally {
          setIsSavingDisplayName(false);
        }
      },
    }),
    [isSavingDisplayName, currentUser?.id, currentUser?.email, setMembers, t],
  );

  const updateUsernameMutation = useMemo(
    () => ({
      isPending: isSavingUsername,
      mutateAsync: async (d: { username: string }) => {
        setIsSavingUsername(true);
        try {
          const data = await securityApi.updateUsername(d.username);
          const nextHandle = data.username || d.username;
          setMembers((prev) =>
            prev.map((m) =>
              m.id === currentUser?.id || m.email === currentUser?.email
                ? { ...m, username: nextHandle }
                : m,
            ),
          );
          toast.success(
            data.reverted
              ? t('Username dikembalikan ke @{{username}} (berlaku masa tunggu 14 hari sejak perubahan terakhir).', {
                  username: nextHandle,
                })
              : t('Username berhasil diperbarui menjadi @{{value}}! 🎉', { value: nextHandle }),
          );
          return data;
        } catch (err: any) {
          toast.error(err?.message || t('Gagal mengubah username.'));
          throw err;
        } finally {
          setIsSavingUsername(false);
        }
      },
    }),
    [isSavingUsername, currentUser?.id, currentUser?.email, setMembers, t],
  );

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
    members,
    currentUser,
    activeColony,
    activeChannel,
    isHome,
    friendsList: friends.allFriends,
    setChannels,
    setActiveColonyId,
    setActiveChannelId,
    setHomeView,
    setIsMobileChannelsOpen,
    setIsMobileMembersOpen,
    requireAuth,
  });

  const handleKanbanCardsUpdate = useCallback(
    (newCards: KanbanCard[]) => {
      if (!activeChannel) return;
      try {
        localStorage.setItem(`anticeil_kanban_${activeChannel.id}`, JSON.stringify(newCards));
      } catch (err) {
        console.error('Failed to persist kanban cards:', err);
      }
      import('@/lib/api')
        .then(({ api }) =>
          api.put(`/v1/colony/channels/${encodeURIComponent(activeChannel.id)}/kanban`, { cards: newCards }),
        )
        .catch(() => {});
    },
    [activeChannel],
  );

  const handleAcceptMessageRequest = async (item: MessageRequestItem) => {
    await handleAcceptMessageRequestRaw(item);
  };

  return buildChatPageProps({
    sidebarWidth,
    isResizingSidebar,
    handleSidebarResizeStart,
    handleSidebarResizeReset,
    isMobileChannelsOpen,
    setIsMobileChannelsOpen,
    isMobileMembersOpen,
    setIsMobileMembersOpen,
    isDesktopSidebarCollapsed,
    setIsDesktopSidebarCollapsed,
    toggleDesktopSidebarCollapsed,
    colonies,
    activeColonyId,
    unreadCounts,
    currentUser,
    channels,
    platform,
    railMode,
    friends,
    activeChannelId,
    setUnreadCounts,
    setActiveColonyId,
    setActiveChannelId,
    setAuthFeatureInfo: authSession.setAuthFeatureInfo,
    setIsAuthRequiredOpen: authSession.setIsAuthRequiredOpen,
    requireAuth,
    setIsCreateHubOpen,
    handleToggleRailMode,
    handleStartDM,
    handleCloseDM,
    handleLeaveGroupDM,
    handleCreateGroupDM,
    handleAddMemberToGroupDM,
    isAddFriendDialogOpen,
    setIsAddFriendDialogOpen,
    t,
    isHome,
    activeColony,
    activeCallChannelId,
    setActiveCallChannelId,
    isAiCommandCenterView,
    isFriendsView,
    homeView,
    setHomeView,
    messageRequests,
    unreadNotifCount,
    dmChannels,
    allKnownMembers,
    collapsedCategories,
    setCollapsedCategories,
    ...threadManager,
    activeCallCounts,
    calendarEvents,
    colonyModals,
    channelModals,
    mediaModals,
    isColonyEventsModalOpen,
    setIsColonyEventsModalOpen,
    isDmSearchOpen,
    setIsDmSearchOpen,
    dmSearchQuery,
    setDmSearchQuery,
    isCreateGroupDmOpen,
    setIsCreateGroupDmOpen,
    setIsInviteOpen,
    setColonySettingsSection,
    setIsServerSettingsOpen,
    setNewChannelCategory,
    setNewChannelType,
    setIsCreateChannelOpen,
    handleOpenEditChannel,
    setColonies,
    setColonyToEdit,
    setColonyToDelete,
    isCallPiP,
    setIsCallPiP,
    selectedActivityAppId,
    setSelectedActivityAppId,
    currentUserName,
    isMuted,
    setIsMuted,
    isDeafened,
    setIsDeafened,
    handleOpenUserSettings,
    handleLogout: authSession.handleLogout,
    handleGoogleSignIn: authSession.handleGoogleSignIn,
    handleMicrosoftSignIn: authSession.handleMicrosoftSignIn,
    handleOktaSignIn: authSession.handleOktaSignIn,
    members,
    isDmMode,
    activeDmUserId,
    activeDmMember,
    displayMembers,
    handleCreateCallLog,
    setShowMemberList,
    isMessageRequestsView,
    handleAcceptMessageRequest,
    handleIgnoreMessageRequest,
    handleReportSpamMessageRequest,
    isNotificationsView,
    notifications,
    notificationsLoadError,
    refetchNotifications,
    handleMarkAllNotificationsRead,
    handleMarkNotificationRead,
    handleJumpToNotification,
    isCalendarView,
    colonyChannels,
    createCalendarEvent,
    updateCalendarEvent,
    deleteCalendarEvent,
    isAssignmentsView,
    assignments,
    handleToggleComplete,
    handleUpdateAssignment,
    handleDeleteAssignment,
    isCallsView,
    callLogs,
    handleDeleteCallLog,
    isAppsView,
    isShopView,
    isQuestsView,
    handleLaunchActivity,
    isColoniesView,
    activeChannel,
    isThreadsPopoverOpen: threadManager.isThreadsPopoverOpen,
    setIsThreadsPopoverOpen: threadManager.setIsThreadsPopoverOpen,
    channelNotification,
    handleUpdateNotification,
    isPinnedPopoverOpen,
    setIsPinnedPopoverOpen,
    pinnedMessages,
    showMemberList,
    searchQuery,
    setSearchQuery,
    isPlusOrAbove,
    socket,
    isActivityOpen,
    setIsActivityOpen,
    handleDisconnectCall,
    navigate,
    handleKanbanCardsUpdate,
    replyingToMessage,
    setReplyingToMessage,
    filteredMessages,
    hasMoreOlderMessages,
    isLoadingOlderMessages,
    handleLoadOlderMessages,
    claimedGifts,
    setClaimedGifts,
    messagesEndRef,
    stagedAttachment,
    setStagedAttachment,
    stagedAttachments,
    setStagedAttachments,
    inputText,
    setInputText,
    handleFileChange,
    isGiftModalOpen,
    setIsGiftModalOpen,
    isMediaPickerOpen,
    setIsMediaPickerOpen,
    activeMediaTab,
    setActiveMediaTab,
    mediaSearchQuery,
    setMediaSearchQuery,
    selectedGifCategory,
    setSelectedGifCategory,
    serverDbEmojis,
    serverDbStickers,
    setIsQuickAddEmojiOpen,
    setIsQuickAddStickerOpen,
    isTemplatePopoverOpen,
    setIsTemplatePopoverOpen,
    appsSearchQuery,
    setAppsSearchQuery,
    setMembers,
    isUserSettingsOpen, setIsUserSettingsOpen, userSettingsInitialSection,
    isEditProfileOpen, setIsEditProfileOpen, handleOpenEditProfile,
    updateNameMutation,
    updateUsernameMutation,
    theme,
    setTheme,
    renderFormattedMessage,
    isAuthRequiredOpen: authSession.isAuthRequiredOpen,
    authFeatureInfo: authSession.authFeatureInfo,
    handleGuestLogin: authSession.handleGuestLogin,
    handleDevMockLogin: authSession.handleDevMockLogin,
    handleSsoLogin: authSession.handleSsoLogin,
    ...messageActions,
  });
}
