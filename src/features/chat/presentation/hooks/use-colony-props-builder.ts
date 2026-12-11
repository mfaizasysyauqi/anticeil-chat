import type { ChatPageContentProps } from '@/features/chat/presentation/components/chat-page-content';
import { buildRailProps } from '@/features/chat/presentation/hooks/builders/build-rail-props';
import { buildChannelsSidebarProps } from '@/features/chat/presentation/hooks/builders/build-channels-sidebar-props';
import { buildUserDockProps } from '@/features/chat/presentation/hooks/builders/build-user-dock-props';
import { buildFriendsProps } from '@/features/chat/presentation/hooks/builders/build-friends-props';
import { buildMembersSidebarProps } from '@/features/chat/presentation/hooks/builders/build-members-sidebar-props';
import { buildContentProps } from '@/features/chat/presentation/hooks/builders/build-content-props';
import { buildModalProps } from '@/features/chat/presentation/hooks/builders/build-modal-props';

export function buildChatPageProps(state: any): ChatPageContentProps {
  const { sidebarWidth, isResizingSidebar, handleSidebarResizeStart, handleSidebarResizeReset, isMobileChannelsOpen, setIsMobileChannelsOpen, isMobileMembersOpen, setIsMobileMembersOpen, isDesktopSidebarCollapsed, toggleDesktopSidebarCollapsed, t } = state;

  return {
    sidebarWidth,
    isResizingSidebar,
    handleSidebarResizeStart,
    handleSidebarResizeReset,
    isMobileChannelsOpen,
    setIsMobileChannelsOpen,
    isMobileMembersOpen,
    setIsMobileMembersOpen,
    isDesktopSidebarCollapsed,
    toggleDesktopSidebarCollapsed,
    t,
    railProps: buildRailProps(state),
    channelsSidebarProps: buildChannelsSidebarProps(state),
    userDockProps: buildUserDockProps(state),
    friendsProps: buildFriendsProps(state),
    membersSidebarProps: buildMembersSidebarProps(state),
    contentProps: buildContentProps(state),
    modalProps: buildModalProps(state),
  };
}
