import { CHANNEL_HORIZONTAL_PADDING } from '@/core/constants/layout';
import { ChannelTopHeaderBar } from '@/shared/ui/channels/channel-top-header-bar';
import { ForumChannelView } from '@/shared/ui/channels/forum-channel-view';;
import { KanbanChannelView } from '@/shared/ui/kanban/kanban-channel-view';
import type { ChatChannelViewProps } from '@/features/chat/presentation/components/main-view/chat-channel-view-props';
export type { ChatChannelViewProps } from '@/features/chat/presentation/components/main-view/chat-channel-view-props';
import { ChatChannelFeed } from '@/features/chat/presentation/components/main-view/chat-channel-feed';
import { ChatStageChatPanel } from '@/features/chat/presentation/components/main-view/chat-stage-chat-panel';
import { ChatActivityChatPanel } from '@/features/chat/presentation/components/main-view/chat-activity-chat-panel';
import { useChatChannelStageState } from '@/features/chat/presentation/components/main-view/use-chat-channel-stage-state';

export function ChatChannelView(props: ChatChannelViewProps) {
  const {
    activeChannel,
    isHome,
    activeCallChannelId,
    setActiveCallChannelId,
    setIsMobileChannelsOpen,
    onOpenSidebar,
    activeColony,
    currentUser,
    t,
    onOpenEditChannel,
    isThreadsPopoverOpen,
    setIsThreadsPopoverOpen,
    channelThreads,
    threadSearchQuery,
    setThreadSearchQuery,
    setIsCreateThreadModalOpen,
    setActiveThread,
    setIsThreadDrawerOpen,
    isNotificationDropdownOpen,
    setIsNotificationDropdownOpen,
    channelNotification,
    handleUpdateNotification,
    isPinnedPopoverOpen,
    setIsPinnedPopoverOpen,
    pinnedMessages,
    handleJumpToMessage,
    handleTogglePin,
    showMemberList,
    setShowMemberList,
    setIsMobileMembersOpen,
    searchQuery,
    setSearchQuery,
    activeThread,
    threadsMap,
    threadMessages,
    forumSearchQuery,
    setForumSearchQuery,
    forumSort,
    setForumSort,
    isForumComposerOpen,
    setIsForumComposerOpen,
    forumNewTitle,
    setForumNewTitle,
    forumNewMessage,
    setForumNewMessage,
    isSubmittingForumPost,
    handleCreateForumPost,
    threadInputText,
    setThreadInputText,
    handleSendThreadMessage,
    displayMembers,
    handleKanbanCardsUpdate,
  } = props;

  const {
    isActivityChatSplitOpen,
    setIsActivityChatSplitOpen,
    activitySplitHeight,
    splitContainerRef,
    handleSplitPointerDown,
    colonyRoles,
    chatTranslations,
    stageContainerRef,
    stageChatWidth,
    isResizingStageChat,
    handleStageChatResizeStart,
    handleStageChatResizeReset,
    isBlockedOnIosAgeColony,
    pendingDmRequest,
    dmPeerDisplayName,
    isCallOrActivityActive,
    handleEndCall,
    roomScope,
    trTargetLang,
    trAutoEnabled,
    trCanAuto,
    trBoostTier,
    handleToggleAutoTranslate,
    handleChangeTargetLang,
  } = useChatChannelStageState(props);

  const feedProps = {
    viewProps: props,
    activeColony,
    isBlockedOnIosAgeColony,
    pendingDmRequest,
    colonyRoles,
    translations: chatTranslations,
  };

  return (
    <div className="flex flex-1 flex-col h-full min-h-0 min-w-0 bg-background overflow-hidden">
      {!isCallOrActivityActive && activeChannel?.type !== 'stage' && (
        <ChannelTopHeaderBar
          activeChannel={activeChannel}
          channelDisplayName={dmPeerDisplayName}
          channelPaddingClass={CHANNEL_HORIZONTAL_PADDING}
          isHome={isHome}
          onOpenMobileChannels={onOpenSidebar || (() => setIsMobileChannelsOpen(true))}
          onOpenEditChannel={onOpenEditChannel}
          onStartVoiceCall={() => {
            if (activeChannel) setActiveCallChannelId(activeChannel.id);
          }}
          onStartVideoCall={() => {
            if (activeChannel) setActiveCallChannelId(activeChannel.id);
          }}
          isCallActive={Boolean(activeChannel && activeCallChannelId === activeChannel.id)}
          isThreadsPopoverOpen={isThreadsPopoverOpen}
          setIsThreadsPopoverOpen={setIsThreadsPopoverOpen}
          channelThreads={channelThreads}
          threadSearchQuery={threadSearchQuery}
          setThreadSearchQuery={setThreadSearchQuery}
          onOpenCreateThreadModal={() => setIsCreateThreadModalOpen(true)}
          onSelectThread={(th) => {
            setActiveThread(th as any);
            setIsThreadDrawerOpen(true);
          }}
          isNotificationDropdownOpen={isNotificationDropdownOpen}
          setIsNotificationDropdownOpen={setIsNotificationDropdownOpen}
          channelNotification={channelNotification}
          onUpdateNotification={handleUpdateNotification}
          isPinnedPopoverOpen={isPinnedPopoverOpen}
          setIsPinnedPopoverOpen={setIsPinnedPopoverOpen}
          pinnedMessages={pinnedMessages}
          onJumpToMessage={handleJumpToMessage}
          onTogglePin={handleTogglePin}
          showMemberList={showMemberList}
          setShowMemberList={setShowMemberList}
          onOpenMobileMembers={() => setIsMobileMembersOpen(true)}
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          translationState={
            activeChannel
              ? {
                  enabled: trAutoEnabled,
                  canAutoTranslate: trCanAuto,
                  targetLang: trTargetLang,
                  isColonyScope: roomScope === 'colony',
                  colonyBoostTier: trBoostTier,
                  onToggleAutoTranslate: handleToggleAutoTranslate,
                  onChangeTargetLang: handleChangeTargetLang,
                }
              : undefined
          }
          t={t}
        />
      )}

      {activeChannel?.type === 'stage' ? (
        <ChatStageChatPanel
          viewProps={props}
          activeColony={activeColony}
          isActivityChatSplitOpen={isActivityChatSplitOpen}
          setIsActivityChatSplitOpen={setIsActivityChatSplitOpen}
          stageContainerRef={stageContainerRef}
          stageChatWidth={stageChatWidth}
          isResizingStageChat={isResizingStageChat}
          handleStageChatResizeStart={handleStageChatResizeStart}
          handleStageChatResizeReset={handleStageChatResizeReset}
          feedProps={feedProps}
        />
      ) : isCallOrActivityActive ? (
        <ChatActivityChatPanel
          viewProps={props}
          activeColony={activeColony}
          isActivityChatSplitOpen={isActivityChatSplitOpen}
          setIsActivityChatSplitOpen={setIsActivityChatSplitOpen}
          activitySplitHeight={activitySplitHeight}
          splitContainerRef={splitContainerRef}
          handleSplitPointerDown={handleSplitPointerDown}
          feedProps={feedProps}
          onEndCall={handleEndCall}
        />
      ) : activeChannel?.type === 'forum' ? (
        <ForumChannelView
          activeChannel={activeChannel}
          activeThread={activeThread}
          setActiveThread={setActiveThread}
          channelThreadsList={threadsMap[activeChannel?.id || ''] || channelThreads || []}
          threadMessages={threadMessages}
          forumSearchQuery={forumSearchQuery}
          setForumSearchQuery={setForumSearchQuery}
          forumSort={forumSort}
          setForumSort={setForumSort}
          isForumComposerOpen={isForumComposerOpen}
          setIsForumComposerOpen={setIsForumComposerOpen}
          forumNewTitle={forumNewTitle}
          setForumNewTitle={setForumNewTitle}
          forumNewMessage={forumNewMessage}
          setForumNewMessage={setForumNewMessage}
          isSubmittingForumPost={isSubmittingForumPost}
          onCreateForumPost={handleCreateForumPost}
          threadInputText={threadInputText}
          setThreadInputText={setThreadInputText}
          onSendThreadMessage={handleSendThreadMessage}
          channelPaddingClass={CHANNEL_HORIZONTAL_PADDING}
          t={t}
        />
      ) : activeChannel?.type === 'kanban' ? (
        <KanbanChannelView
          activeChannel={activeChannel}
          activeColony={activeColony}
          displayMembers={displayMembers}
          currentUser={currentUser}
          onOpenSidebar={onOpenSidebar || (() => setIsMobileChannelsOpen(true))}
          horizontalPadding={CHANNEL_HORIZONTAL_PADDING}
          onCardsUpdate={handleKanbanCardsUpdate}
        />
      ) : (
        <ChatChannelFeed {...feedProps} />
      )}
    </div>
  );
}
