import React from 'react';
import { ChatMainView, type ChatMainViewProps } from '@/features/chat/presentation/components/chat-main-view';

export interface ChatContentContainerProps extends ChatMainViewProps {
  isDmMode: boolean;
  activeDmUserId?: string | null;
  membersSidebarWidth?: number;
  renderMembersSidebarContent: () => React.ReactNode;
}

export const ChatContentContainer: React.FC<ChatContentContainerProps> = (props) => {
  const {
    isDmMode,
    activeDmUserId: _activeDmUserId,
    membersSidebarWidth = 240,
    renderMembersSidebarContent,
    showMemberList,
    isFriendsView,
    activeChannel,
    activeCallChannelId,
    ...mainViewProps
  } = props;

  return (
    <>
      {/* MAIN CONTENT AREA */}
      <ChatMainView
        showMemberList={showMemberList}
        isFriendsView={isFriendsView}
        activeChannel={activeChannel}
        activeCallChannelId={activeCallChannelId}
        {...mainViewProps}
      />

      {/* DESKTOP MEMBERS SIDEBAR (Colony or Group DM only; 1-on-1 DM uses unified UserProfileDialog popup) */}
      {showMemberList &&
        Boolean(activeChannel) &&
        !isFriendsView &&
        !mainViewProps.isAiCommandCenterView &&
        activeChannel?.type !== 'voice' &&
        activeCallChannelId !== activeChannel?.id &&
        !(isDmMode && !activeChannel?.isGroupDm) && (
          <div className="hidden lg:flex shrink-0" style={{ width: membersSidebarWidth }}>
            {renderMembersSidebarContent()}
          </div>
        )}
    </>
  );
};
