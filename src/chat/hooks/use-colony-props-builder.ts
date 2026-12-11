import type { ChatPageContentProps } from '../components/chat-page-content';
import { buildRailProps } from './builders/build-rail-props';
import { buildChannelsSidebarProps } from './builders/build-channels-sidebar-props';
import { buildUserDockProps } from './builders/build-user-dock-props';
import { buildFriendsProps } from './builders/build-friends-props';
import { buildMembersSidebarProps } from './builders/build-members-sidebar-props';
import { buildContentProps } from './builders/build-content-props';
import { buildModalProps } from './builders/build-modal-props';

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
