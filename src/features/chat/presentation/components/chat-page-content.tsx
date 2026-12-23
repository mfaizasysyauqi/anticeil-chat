import React from 'react';
import { TooltipProvider } from '@/shared/ui/tooltip';
import { ChatDesktopSidebar } from '@/features/chat/presentation/components/chat-desktop-sidebar';
import { ChatMobileDrawers } from '@/features/chat/presentation/components/chat-mobile-drawers';
import { ChatContentContainer, type ChatContentContainerProps } from '@/features/chat/presentation/components/chat-content-container';
import { ChatModalsCoordinator, type ChatModalsCoordinatorProps } from '@/features/chat/presentation/components/chat-modals-coordinator';
import { AppTopTitleBar } from '@/features/chat/presentation/components/app-top-title-bar';
import { NotetakerOverlay } from '@/features/notetaker';
import { useNotetakerStore } from '@/features/notetaker/presentation/stores/notetaker-store';
import { MiniRailWrapper, type ColonyRailWrapperProps, ChannelsSidebarWrapper, type ChannelsSidebarWrapperProps, UserBottomDockWrapper, type UserBottomDockWrapperProps, FriendsMainPageWrapper, type FriendsMainPageWrapperProps, MembersSidebarContentWrapper, type MembersSidebarContentWrapperProps } from '@/features/chat/presentation/components/chat-sidebar-views';

export interface ChatPageContentProps {
  sidebarWidth: number;
  isResizingSidebar: boolean;
  handleSidebarResizeStart: (e: React.MouseEvent) => void;
  handleSidebarResizeReset: () => void;
  isMobileChannelsOpen: boolean;
  setIsMobileChannelsOpen: (open: boolean) => void;
  isMobileMembersOpen: boolean;
  setIsMobileMembersOpen: (open: boolean) => void;
  isDesktopSidebarCollapsed?: boolean;
  toggleDesktopSidebarCollapsed?: () => void;

  railProps: ColonyRailWrapperProps;
  channelsSidebarProps: Omit<ChannelsSidebarWrapperProps, 'onItemClick'>;
  userDockProps: UserBottomDockWrapperProps;
  friendsProps: FriendsMainPageWrapperProps;
  membersSidebarProps: MembersSidebarContentWrapperProps;

  contentProps: Omit<ChatContentContainerProps, 'renderMembersSidebarContent' | 'renderFriendsMainPage'>;
  modalProps: ChatModalsCoordinatorProps;
  t: (key: string, params?: Record<string, any>) => string;
}

export const ChatPageContent: React.FC<ChatPageContentProps> = ({
  sidebarWidth,
  isResizingSidebar,
  handleSidebarResizeStart,
  handleSidebarResizeReset,
  isMobileChannelsOpen,
  setIsMobileChannelsOpen,
  isMobileMembersOpen,
  setIsMobileMembersOpen,
  isDesktopSidebarCollapsed = false,
  railProps,
  channelsSidebarProps,
  userDockProps,
  friendsProps,
  membersSidebarProps,
  contentProps,
  modalProps,
  t,
}) => {
  const isNotetakerOpen = useNotetakerStore((state) => state.isOpen);

  const renderDiscordHubRail = () => <MiniRailWrapper {...railProps} />;

  const renderChannelsSidebarContent = (onItemClick?: () => void) => (
    <ChannelsSidebarWrapper {...channelsSidebarProps} onItemClick={onItemClick} />
  );

  const renderUserBottomDock = () => <UserBottomDockWrapper {...userDockProps} />;

  const renderFriendsMainPage = () => (
    <FriendsMainPageWrapper
      {...friendsProps}
      dmChannels={channelsSidebarProps.dmChannels}
      onSelectDmChannel={channelsSidebarProps.setActiveChannelId}
      onOpenCreateGroupDm={() => channelsSidebarProps.setIsCreateGroupDmOpen?.(true)}
    />
  );

  const renderMembersSidebarContent = () => (
    <MembersSidebarContentWrapper {...membersSidebarProps} />
  );

  return (
    <TooltipProvider delayDuration={200}>
        <div
          className="flex flex-col h-full w-full overflow-hidden bg-background"
          data-sidebar-collapsed={isDesktopSidebarCollapsed ? 'true' : 'false'}
        >
          {/* TOP GLOBAL TITLE BAR (Discord-style) */}
          <AppTopTitleBar
            activeColony={channelsSidebarProps.activeColony || (contentProps as any).activeColony}
            activeChannel={(contentProps as any).activeChannel}
            homeView={channelsSidebarProps.homeView}
            isHome={channelsSidebarProps.isHome}
            isFriendsView={(contentProps as any).isFriendsView}
            isAiCommandCenterView={(contentProps as any).isAiCommandCenterView}
            onJumpToNotification={contentProps.handleJumpToNotification}
          />

          <div className="flex flex-1 min-h-0 w-full overflow-hidden relative">
            {/* DESKTOP & TABLET COMBINED LEFT COLUMN */}
            <ChatDesktopSidebar
              sidebarWidth={sidebarWidth}
              isResizingSidebar={isResizingSidebar}
              onResizeStart={handleSidebarResizeStart}
              onResizeReset={handleSidebarResizeReset}
              renderDiscordHubRail={renderDiscordHubRail}
              renderChannelsSidebarContent={renderChannelsSidebarContent}
              renderUserBottomDock={renderUserBottomDock}
              isSidebarCollapsed={isDesktopSidebarCollapsed}
              t={t}
            />

            {/* MOBILE & TABLET DRAWERS */}
            <ChatMobileDrawers
              isMobileChannelsOpen={isMobileChannelsOpen}
              setIsMobileChannelsOpen={setIsMobileChannelsOpen}
              isMobileMembersOpen={isMobileMembersOpen}
              setIsMobileMembersOpen={setIsMobileMembersOpen}
              renderDiscordHubRail={renderDiscordHubRail}
              renderChannelsSidebarContent={renderChannelsSidebarContent}
              renderMembersSidebarContent={renderMembersSidebarContent}
              renderUserBottomDock={renderUserBottomDock}
              t={t}
            />

            {/* MAIN CONTENT & MEMBERS CONTAINER */}
            {isNotetakerOpen ? (
              <NotetakerOverlay />
            ) : (
              <ChatContentContainer
                {...contentProps}
                membersSidebarWidth={56 + sidebarWidth}
                renderFriendsMainPage={renderFriendsMainPage}
                renderMembersSidebarContent={renderMembersSidebarContent}
              />
            )}

            {/* Community Dialogs & Modals Coordinator */}
            <ChatModalsCoordinator {...modalProps} />
          </div>
        </div>
      </TooltipProvider>
  );
};
