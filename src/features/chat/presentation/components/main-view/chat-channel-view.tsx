import { useState } from 'react';
import { ChevronDown, Plus, Search, TrendingUp } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu';
import { cn } from '@/shared/utils/index';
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

  const headerRightSlot = isKanbanChannel ? (
    <>
      <div className="relative hidden min-w-0 flex-1 max-w-[220px] md:block">
        <Search className="size-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
        <Input
          value={kanbanSearchQuery}
          onChange={(e) => setKanbanSearchQuery(e.target.value)}
          placeholder={t('Cari kartu tugas atau tag...')}
          className="h-8 pl-8 text-xs bg-card border-border"
        />
      </div>

      <div className="flex min-w-0 items-center gap-1 overflow-x-auto scrollbar-none">
        <span className="text-2xs font-semibold text-muted-foreground mr-0.5 hidden xl:inline">
          {t('Prioritas:')}
        </span>
        {[
          { id: 'all', label: t('Semua') },
          { id: 'urgent', label: t('Urgent') },
          { id: 'high', label: t('High') },
          { id: 'medium', label: t('Medium') },
          { id: 'low', label: t('Low') },
        ].map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => setKanbanPriorityFilter(p.id)}
            className={cn(
              'px-2.5 py-1 rounded-full text-xs font-medium transition-all shrink-0 cursor-pointer border',
              kanbanPriorityFilter === p.id
                ? 'bg-primary text-primary-foreground border-primary font-semibold'
                : 'bg-card text-muted-foreground border-border hover:bg-accent hover:text-accent-foreground',
            )}
          >
            {p.label}
          </button>
        ))}
      </div>

      <Button
        size="sm"
        onClick={() => {
          setKanbanTargetColumnId('todo');
          setIsKanbanAddCardOpen(true);
        }}
        className="h-8 shrink-0 gap-1.5 text-xs font-semibold shadow-xs cursor-pointer"
      >
        <Plus className="size-3.5" />
        <span className="hidden sm:inline">{t('Tambah Kartu')}</span>
      </Button>
    </>
  ) : isForumChannel ? (
    <>
      <div className="relative min-w-0 flex-1 max-w-xs">
        <Search className="size-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
        <Input
          value={forumSearchQuery}
          onChange={(e) => setForumSearchQuery(e.target.value)}
          placeholder={t('Search or create a post...')}
          className="h-8 pl-8 text-xs bg-muted border-border text-foreground placeholder:text-muted-foreground focus-visible:ring-1 focus-visible:ring-primary"
        />
      </div>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="outline"
            size="sm"
            className="h-8 shrink-0 text-xs gap-1.5 bg-muted border-border text-foreground hover:bg-accent cursor-pointer"
          >
            <TrendingUp className="size-3.5 text-muted-foreground" />
            <span className="hidden sm:inline">
              {forumSort === 'newest' ? t('Sort & View') : t('Aktivitas Terakhir')}
            </span>
            <ChevronDown className="size-3 text-muted-foreground hidden sm:block" />
          </Button>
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

      <Button
        size="sm"
        onClick={() => setIsForumComposerOpen((prev) => !prev)}
        className="h-8 shrink-0 px-3 bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold gap-1.5 shadow-md cursor-pointer"
      >
        <Plus className="size-4" />
        <span className="hidden sm:inline">{t('New Post')}</span>
      </Button>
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
