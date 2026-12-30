import { useState } from 'react';
import { Check, ChevronDown, Filter, Plus, TrendingUp } from 'lucide-react';
import { TopBarActionButton } from '@/shared/ui/top-bar-action-button';
import { ResponsiveSearchBar } from '@/shared/ui/responsive-search-bar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu';
import { CHANNEL_HORIZONTAL_PADDING } from '@/core/constants/layout';
import { ChannelTopHeaderBar } from '@/shared/ui/channels/channel-top-header-bar';
import { ForumChannelView } from '@/shared/ui/channels/forum-channel-view';;
import { KanbanChannelView } from '@/shared/ui/kanban/kanban-channel-view';
import type { ChatChannelViewProps } from '@/features/chat/presentation/components/main-view/chat-channel-view-props';
export type { ChatChannelViewProps } from '@/features/chat/presentation/components/main-view/chat-channel-view-props';
import { ChatChannelFeed } from '@/features/chat/presentation/components/main-view/chat-channel-feed';
import { ChatStageChatPanel } from '@/features/chat/presentation/components/main-view/chat-stage-chat-panel';
import { ChatAntAppChatPanel } from '@/features/chat/presentation/components/main-view/chat-antapp-chat-panel';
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
    isAntAppChatSplitOpen,
    setIsAntAppChatSplitOpen,
    antappSplitHeight,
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

  const [kanbanSearchQuery, setKanbanSearchQuery] = useState('');
  const [kanbanPriorityFilter, setKanbanPriorityFilter] = useState('all');
  const [isKanbanAddCardOpen, setIsKanbanAddCardOpen] = useState(false);
  const [kanbanTargetColumnId, setKanbanTargetColumnId] = useState('todo');

  const isForumChannel = activeChannel?.type === 'forum';
  const isKanbanChannel = activeChannel?.type === 'kanban';
  const showTopHeaderBar =
    !isCallOrActivityActive &&
    activeChannel?.type !== 'stage' &&
    !(isForumChannel && activeThread);

  const kanbanPriorities = [
    { id: 'all', label: t('Semua') },
    { id: 'urgent', label: t('Urgent') },
    { id: 'high', label: t('High') },
    { id: 'medium', label: t('Medium') },
    { id: 'low', label: t('Low') },
  ];
  const activePriorityLabel =
    kanbanPriorities.find((p) => p.id === kanbanPriorityFilter)?.label || t('Semua');

  const headerRightSlot = isKanbanChannel ? (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <TopBarActionButton
            icon={<Filter className="size-3.5 text-muted-foreground" />}
            label={kanbanPriorityFilter === 'all' ? t('Prioritas') : activePriorityLabel}
            iconOnlyMobile
          >
            <ChevronDown className="size-3 text-muted-foreground hidden sm:block" />
          </TopBarActionButton>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-40 text-xs bg-background border-border text-foreground">
          {kanbanPriorities.map((p) => (
            <DropdownMenuItem
              key={p.id}
              onClick={() => setKanbanPriorityFilter(p.id)}
              className="flex items-center justify-between cursor-pointer"
            >
              <span>{p.label}</span>
              {kanbanPriorityFilter === p.id && <Check className="size-3.5 text-primary" />}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>

      <TopBarActionButton
        icon={<Plus className="size-3.5" />}
        label={t('Tambah Kartu')}
        iconOnlyMobile
        onClick={() => {
          setKanbanTargetColumnId('todo');
          setIsKanbanAddCardOpen(true);
        }}
        className="border-primary/40 bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
      />

      <ResponsiveSearchBar
        value={kanbanSearchQuery}
        onChange={setKanbanSearchQuery}
        placeholder={t('Cari kartu tugas atau tag...')}
        inputWidth="w-32 sm:w-40 md:w-48 transition-all duration-200 focus-within:w-56"
      />
    </>
  ) : isForumChannel ? (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <TopBarActionButton
            icon={<TrendingUp className="size-3.5 text-muted-foreground" />}
            label={forumSort === 'newest' ? t('Sort & View') : t('Aktivitas Terakhir')}
            iconOnlyMobile
          >
            <ChevronDown className="size-3 text-muted-foreground hidden sm:block" />
          </TopBarActionButton>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="text-xs bg-background border-border text-foreground">
          <DropdownMenuItem
            onClick={() => setForumSort('newest')}
            className="cursor-pointer hover:bg-primary hover:text-primary-foreground"
          >
            {t('Terbaru (Waktu Dibuat)')}
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={() => setForumSort('active')}
            className="cursor-pointer hover:bg-primary hover:text-primary-foreground"
          >
            {t('Aktivitas Terakhir (Balasan Baru)')}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <TopBarActionButton
        icon={<Plus className="size-3.5" />}
        label={t('New Post')}
        iconOnlyMobile
        onClick={() => setIsForumComposerOpen((prev) => !prev)}
        className="border-primary/40 bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
      />

      <ResponsiveSearchBar
        value={forumSearchQuery}
        onChange={setForumSearchQuery}
        placeholder={t('Search or create a post...')}
        inputWidth="w-32 sm:w-40 md:w-48 transition-all duration-200 focus-within:w-56"
      />
    </>
  ) : undefined;

  return (
    <div className="flex flex-1 flex-col h-full min-h-0 min-w-0 bg-background overflow-hidden">
      {showTopHeaderBar && (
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
          rightSlot={headerRightSlot}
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
          isAntAppChatSplitOpen={isAntAppChatSplitOpen}
          setIsAntAppChatSplitOpen={setIsAntAppChatSplitOpen}
          stageContainerRef={stageContainerRef}
          stageChatWidth={stageChatWidth}
          isResizingStageChat={isResizingStageChat}
          handleStageChatResizeStart={handleStageChatResizeStart}
          handleStageChatResizeReset={handleStageChatResizeReset}
          feedProps={feedProps}
        />
      ) : isCallOrActivityActive ? (
        <ChatAntAppChatPanel
          viewProps={props}
          activeColony={activeColony}
          isAntAppChatSplitOpen={isAntAppChatSplitOpen}
          setIsAntAppChatSplitOpen={setIsAntAppChatSplitOpen}
          antappSplitHeight={antappSplitHeight}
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
          searchQuery={kanbanSearchQuery}
          priorityFilter={kanbanPriorityFilter}
          isAddCardOpen={isKanbanAddCardOpen}
          onAddCardOpenChange={setIsKanbanAddCardOpen}
          targetColumnId={kanbanTargetColumnId}
          onTargetColumnIdChange={setKanbanTargetColumnId}
        />
      ) : (
        <ChatChannelFeed {...feedProps} />
      )}
    </div>
  );
}
