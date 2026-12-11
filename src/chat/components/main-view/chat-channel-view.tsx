import React, { useMemo } from 'react';
import { CHANNEL_HORIZONTAL_PADDING } from '@/lib/layout-constants';
import { ChannelTopHeaderBar, ForumChannelView } from '@/features/channels';
import { KanbanChannelView } from '@/features/kanban';
import { usePermissionsSettings, isIosPlatformClient } from '@/features/user-settings/lib/permissions-evaluator';
import { colonyApi } from '@/features/colonies/api/colonies-api';
import { useChatTranslations } from '@/features/chat/hooks/use-chat-translations';
import type { ColonyCustomRole } from '../../chat-types';
import type { ChatChannelViewProps } from './chat-channel-view-props';
export type { ChatChannelViewProps } from './chat-channel-view-props';
import { ChatChannelFeed } from './chat-channel-feed';
import { ChatStageChatPanel } from './chat-stage-chat-panel';
import { ChatActivityChatPanel } from './chat-activity-chat-panel';
import { useStageChatWidth } from './use-stage-chat-width';
import { useActivityChatSplit } from './use-activity-chat-split';
import { useEndCallHandler } from './use-end-call-handler';

export function ChatChannelView(props: ChatChannelViewProps) {
  const {
    activeChannel,
    isHome,
    activeCallChannelId,
    setActiveCallChannelId,
    isCallPiP,
    setIsMobileChannelsOpen,
    onOpenSidebar,
    isActivityOpen,
    selectedActivityAppId,
    setSelectedActivityAppId,
    setIsActivityOpen,
    setActiveChannelId,
    colonyChannels,
    activeColony,
    currentUser,
    friends,
    handleCreateCallLog,
    t,
    messageRequests = [],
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

  const callStartTimeRef = React.useRef<number | null>(null);
  React.useEffect(() => {
    if ((activeCallChannelId === activeChannel?.id || activeChannel?.type === 'voice') && !callStartTimeRef.current) {
      callStartTimeRef.current = Date.now();
    } else if (!activeCallChannelId && activeChannel?.type !== 'voice') {
      callStartTimeRef.current = null;
    }
  }, [activeCallChannelId, activeChannel]);

  const [isActivityChatSplitOpen, setIsActivityChatSplitOpen] = React.useState(false);
  const { activitySplitHeight, splitContainerRef, handleSplitPointerDown } = useActivityChatSplit();

  const [colonyRoles, setColonyRoles] = React.useState<ColonyCustomRole[]>([]);
  const chatTranslations = useChatTranslations({
    activeChannel,
    activeColony,
    messages: props.filteredMessages,
    currentUserId: currentUser?.id,
  });
  const {
    roomScope,
    targetLang: trTargetLang,
    autoEnabled: trAutoEnabled,
    canUseAutoTranslate: trCanAuto,
    colonyBoostTier: trBoostTier,
    handleToggleAutoTranslate,
    handleChangeTargetLang,
  } = chatTranslations;

  React.useEffect(() => {
    if (activeColony?.id) {
      colonyApi.getRoles(activeColony.id).then((r) => {
        if (Array.isArray(r)) setColonyRoles(r);
      }).catch(() => {});
    }
  }, [activeColony?.id]);

  React.useEffect(() => {
    if (!isActivityOpen && !selectedActivityAppId && activeCallChannelId !== activeChannel?.id) {
      setIsActivityChatSplitOpen(false);
    }
  }, [activeChannel?.id, activeCallChannelId, isActivityOpen, selectedActivityAppId]);

  React.useEffect(() => {
    if (activeChannel?.type === 'voice' && !isCallPiP && activeCallChannelId !== activeChannel.id) {
      setActiveCallChannelId(activeChannel.id);
    } else if (selectedActivityAppId && isActivityOpen && !activeCallChannelId && activeChannel?.id) {
      setActiveCallChannelId(activeChannel.id);
    }
  }, [activeChannel?.id, activeChannel?.type, isCallPiP, selectedActivityAppId, isActivityOpen, activeCallChannelId, setActiveCallChannelId]);

  const {
    stageContainerRef,
    stageChatWidth,
    isResizingStageChat,
    handleStageChatResizeStart,
    handleStageChatResizeReset,
  } = useStageChatWidth();

  const isDm = Boolean(
    isHome ||
    activeChannel?.category === 'DIRECT MESSAGES' ||
    activeChannel?.isDirectMessage ||
    activeChannel?.id?.startsWith('dm-')
  );

  const perms = usePermissionsSettings();
  const isBlockedOnIosAgeColony = Boolean(
    !isDm &&
      (activeColony?.accessSettings?.ageRestricted || activeColony?.ageRestricted) &&
      isIosPlatformClient() &&
      !perms.allowAgeRestrictedIos,
  );

  const pendingDmRequest = React.useMemo(() => {
    if (!isDm || !activeChannel || !messageRequests || messageRequests.length === 0) return null;
    const dmUserId = activeChannel.dmUserId || (activeChannel.id.startsWith('dm-') ? activeChannel.id.replace('dm-', '') : null);
    if (!dmUserId) return null;
    return messageRequests.find((r: any) => r.userId === dmUserId || r.id === dmUserId || (r.username && activeChannel.name && r.username.toLowerCase() === activeChannel.name.toLowerCase()));
  }, [isDm, activeChannel, messageRequests]);

  const dmPeerDisplayName = useMemo(() => {
    if (!activeChannel) return undefined;
    const isDm = Boolean(
      activeChannel.category === 'DIRECT MESSAGES' ||
      activeChannel.isDirectMessage ||
      activeChannel.id?.startsWith('dm-'),
    );
    if (!isDm) return undefined;
    const isGeneric =
      !activeChannel.name ||
      activeChannel.name.toLowerCase() === 'direct message' ||
      activeChannel.name.toLowerCase() === 'pesan langsung' ||
      activeChannel.name === currentUser?.name;
    if (!isGeneric) {
      return activeChannel.name;
    }
    const myId = currentUser?.id ? String(currentUser.id) : '';
    const targetUserId =
      activeChannel.dmUserId && String(activeChannel.dmUserId) !== myId
        ? String(activeChannel.dmUserId)
        : activeChannel.id?.startsWith('dm-')
          ? activeChannel.id.slice(3).split('-').find((p: string) => p !== myId && p !== 'chat')
          : undefined;
    if (targetUserId) {
      const foundFriend = friends?.allFriends?.find(
        (f: any) => String(f.id) === targetUserId && String(f.id) !== myId,
      );
      if (foundFriend?.name) return foundFriend.name;
      const foundMember = displayMembers?.find(
        (m: any) => String(m.id) === targetUserId && String(m.id) !== myId,
      );
      if (foundMember?.name) return foundMember.name;
    }
    return undefined;
  }, [activeChannel, currentUser, friends?.allFriends, displayMembers]);

  const isCallOrActivityActive = Boolean(
    activeChannel &&
      (activeCallChannelId === activeChannel.id ||
        activeChannel.type === 'voice' ||
        (!activeCallChannelId && isActivityOpen && selectedActivityAppId)) &&
      (isActivityOpen || activeChannel.type === 'voice') &&
      !isCallPiP
  );

  const feedProps = {
    viewProps: props,
    activeColony,
    isBlockedOnIosAgeColony,
    pendingDmRequest,
    colonyRoles,
    translations: chatTranslations,
  };

  const handleEndCall = useEndCallHandler({
    setIsActivityChatSplitOpen,
    activeCallChannelId,
    activeChannel,
    socket: props.socket,
    handleCreateCallLog,
    currentUser,
    friends,
    activeColony,
    selectedActivityAppId,
    colonyChannels,
    setActiveCallChannelId,
    setSelectedActivityAppId,
    setIsActivityOpen,
    setActiveChannelId,
    callStartTimeRef,
  });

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
