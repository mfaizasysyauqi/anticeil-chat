import { useEffect, useMemo, useRef, type Dispatch, type SetStateAction } from 'react';
import { useResizableSidebar } from '@/shared/hooks/channels/use-resizable-sidebar';
import { useChannelPinsNotifications } from '@/shared/hooks/channels/use-channel-pins-notifications';;;
import { useColonySocket } from '@/features/chat/presentation/hooks/use-colony-socket';;
import { useChatModalsState } from '@/features/chat/presentation/hooks/use-chat-modals-state';
import { useChatSubsystems } from '@/features/chat/presentation/hooks/use-chat-subsystems';
import { useThreadManager } from '@/features/chat/presentation/hooks/use-thread-manager';
import { useChatNavigation } from '@/features/chat/presentation/hooks/use-chat-navigation';
import { useChatViewModes } from '@/features/chat/presentation/hooks/use-chat-view-modes';
import { useUnreadCountsSync } from '@/features/chat/presentation/hooks/use-unread-counts-sync';
import { useAutoOpenUnreadChat } from '@/features/chat/presentation/hooks/use-auto-open-unread-chat';
import { useUrlSync } from '@/features/chat/presentation/hooks/use-url-sync';
import type { Colony, ColonyChannel, ColonyMember, ColonyMessage } from '@/core/types';

interface UseColonyPageContextParams {
  colonies: Colony[];
  setColonies: Dispatch<SetStateAction<Colony[]>>;
  channels: ColonyChannel[];
  setChannels: Dispatch<SetStateAction<ColonyChannel[]>>;
  members: ColonyMember[];
  setMembers: Dispatch<SetStateAction<ColonyMember[]>>;
  activeColony: Colony | null;
  activeColonyId: string;
  setActiveColonyId: (id: string) => void;
  activeChannelId: string;
  setActiveChannelId: Dispatch<SetStateAction<string>>;
  activeCallChannelId: string | null;
  setActiveCallChannelId: (id: string | null) => void;
  setIsCallPiP: (pip: boolean) => void;
  selectedAntAppId: string | null;
  setSelectedAntAppId: (appId: string | null) => void;
  isAntAppOpen: boolean;
  setIsAntAppOpen: Dispatch<SetStateAction<boolean>>;
  currentUser: any;
  socket: any;
  t: (key: string, params?: Record<string, any>) => string;
  setMessagesMap: Dispatch<SetStateAction<Record<string, ColonyMessage[]>>>;
}

export function useColonyPageContext({
  colonies,
  setColonies,
  channels,
  setChannels,
  members,
  setMembers,
  activeColony,
  activeColonyId,
  setActiveColonyId,
  activeChannelId,
  setActiveChannelId,
  activeCallChannelId,
  setActiveCallChannelId,
  setIsCallPiP,
  selectedAntAppId,
  setSelectedAntAppId,
  isAntAppOpen,
  setIsAntAppOpen,
  currentUser,
  socket,
  t,
  setMessagesMap,
}: UseColonyPageContextParams) {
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
    setSelectedAntAppId,
    setIsAntAppOpen,
    setMembers,
    activeColonyId,
    activeChannelId,
    t,
  });
  const { colonyModals, channelModals, mediaModals, isGiftModalOpen, setIsGiftModalOpen, claimedGifts, setClaimedGifts } = modalsState;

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

  const threadManager = useThreadManager({
    activeChannel,
    currentUser,
    t,
  });

  const { sidebarWidth, isResizingSidebar, handleSidebarResizeStart, handleSidebarResizeReset } = useResizableSidebar();
  const messagesEndRef = useRef<HTMLDivElement>(null);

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

  const chatSubsystems = useChatSubsystems({ currentUser, members, dmChannels, t });

  const viewModes = useChatViewModes({
    isHome,
    activeChannel,
    unreadNotifCount: chatSubsystems.unreadNotifCount,
    setActiveColonyId,
    setActiveChannelId,
    t,
    isAntAppOpen,
  });
  const { homeView, setHomeView, unreadCounts, setUnreadCounts } = viewModes;

  const { activeUnreadCount } = useUnreadCountsSync({
    socket,
    currentUser,
    activeChannel,
    channels,
    unreadCounts,
    setUnreadCounts,
  });

  const activeDmUsername = useMemo(() => {
    if (!isHome || !activeChannel || activeChannel.isGroupDm || activeChannel.id?.startsWith('gdm-')) {
      return null;
    }
    const chUsername = (activeChannel as any)?.username;
    if (chUsername) return String(chUsername);
    const peerId = activeChannel.dmUserId;
    const matchFriend = chatSubsystems.friends.allFriends.find(
      (f) => (peerId && f.id === peerId) || (activeChannel.name && f.name.toLowerCase() === activeChannel.name.toLowerCase()),
    );
    if (matchFriend?.username) return matchFriend.username;
    const matchMember = members.find(
      (m) => (peerId && m.id === peerId) || (activeChannel.name && m.name.toLowerCase() === activeChannel.name.toLowerCase()),
    );
    return matchMember?.username || null;
  }, [isHome, activeChannel, chatSubsystems.friends.allFriends, members]);

  useUrlSync({
    activeColonyId,
    activeChannelId,
    activeDmUsername,
    selectedAntAppId,
    channelsCount: channels.length,
    isAntAppOpen,
    homeView,
    setHomeView,
    setActiveColonyId,
    setActiveChannelId,
  });

  useAutoOpenUnreadChat({
    activeChannelId,
    channels,
    dmChannels,
    unreadCounts,
    currentUser,
    setActiveColonyId,
    setActiveChannelId,
    setHomeView,
  });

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

  const {
    isPinnedPopoverOpen,
    setIsPinnedPopoverOpen,
    isNotificationDropdownOpen,
    setIsNotificationDropdownOpen,
    pinnedMessages,
    setPinnedMessages,
    channelNotification,
    setChannelNotification,
    handleUpdateNotification,
  } = useChannelPinsNotifications({
    activeChannel,
    socket,
  });

  return {
    colonyModals,
    channelModals,
    mediaModals,
    isGiftModalOpen,
    setIsGiftModalOpen,
    claimedGifts,
    setClaimedGifts,
    colonyChannels,
    dmChannels,
    isHome,
    activeChannel,
    threadManager,
    sidebarWidth,
    isResizingSidebar,
    handleSidebarResizeStart,
    handleSidebarResizeReset,
    messagesEndRef,
    chatSubsystems,
    ...viewModes,
    activeUnreadCount,
    activeDmUsername,
    isPinnedPopoverOpen,
    setIsPinnedPopoverOpen,
    isNotificationDropdownOpen,
    setIsNotificationDropdownOpen,
    pinnedMessages,
    setPinnedMessages,
    channelNotification,
    setChannelNotification,
    handleUpdateNotification,
  };
}
