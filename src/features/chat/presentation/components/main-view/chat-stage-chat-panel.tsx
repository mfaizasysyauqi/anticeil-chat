import type React from 'react';
import { MessageSquare, X } from 'lucide-react';
import { cn } from '@/shared/utils/index';
import { StageView } from '@/features/voice/index';
import type { Colony } from '@/features/chat/domain/entities/chat-types';
import { ChatChannelFeed, type ChatChannelFeedProps } from '@/features/chat/presentation/components/main-view/chat-channel-feed';
import type { ChatChannelViewProps } from '@/features/chat/presentation/components/main-view/chat-channel-view-props';

export interface ChatStageChatPanelProps {
  viewProps: ChatChannelViewProps;
  activeColony: Colony | null;
  isActivityChatSplitOpen: boolean;
  setIsActivityChatSplitOpen: React.Dispatch<React.SetStateAction<boolean>>;
  stageContainerRef: React.RefObject<HTMLDivElement | null>;
  stageChatWidth: number;
  isResizingStageChat: boolean;
  handleStageChatResizeStart: (e: React.PointerEvent) => void;
  handleStageChatResizeReset: () => void;
  feedProps: Omit<ChatChannelFeedProps, 'isSplit' | 'isStage'>;
}

export function ChatStageChatPanel({
  viewProps,
  activeColony,
  isActivityChatSplitOpen,
  setIsActivityChatSplitOpen,
  stageContainerRef,
  stageChatWidth,
  isResizingStageChat,
  handleStageChatResizeStart,
  handleStageChatResizeReset,
  feedProps,
}: ChatStageChatPanelProps) {
  const {
    activeChannel,
    currentUser,
    socket,
    isPlusOrAbove,
    onOpenServerEvents,
    setActiveCallChannelId,
    colonyChannels,
    setActiveChannelId,
    t,
  } = viewProps;

  return (
    <div ref={stageContainerRef} className="flex-1 min-h-0 flex w-full h-full relative overflow-hidden">
      <div className="flex-1 flex flex-col h-full min-h-0 min-w-0">
        <StageView
          channel={activeChannel!}
          activeColony={activeColony}
          currentUser={currentUser}
          socket={socket}
          isPlusOrAbove={isPlusOrAbove}
          onOpenServerEvents={onOpenServerEvents}
          onDisconnect={() => {
            setActiveCallChannelId(null);
            const fallbackChannel =
              colonyChannels.find((c) => c.type === 'text') ||
              colonyChannels.find((c) => c.id !== activeChannel?.id);
            if (fallbackChannel) {
              setActiveChannelId(fallbackChannel.id);
            }
          }}
          onToggleChat={() => setIsActivityChatSplitOpen((prev) => !prev)}
          isChatOpen={isActivityChatSplitOpen}
        />
      </div>
      {isActivityChatSplitOpen && (
        <div
          style={{ width: `min(100%, ${stageChatWidth}px)` }}
          className={cn(
            "border-l border-border flex flex-col bg-background h-full min-h-0 z-20 shadow-2xl relative shrink-0 animate-in slide-in-from-right-4 duration-200",
            !isResizingStageChat && "transition-[width] duration-150 ease-out"
          )}
        >
          <div
            role="separator"
            aria-orientation="vertical"
            title={t('Tarik untuk mengubah ukuran obrolan stage (Double-klik untuk reset)')}
            onPointerDown={handleStageChatResizeStart}
            onDoubleClick={handleStageChatResizeReset}
            className="hidden sm:flex absolute top-0 -left-1.5 w-3 h-full cursor-col-resize z-30 items-center justify-center select-none group"
          >
            <div
              className={cn(
                'w-1 h-8 rounded-full transition-all',
                isResizingStageChat
                  ? 'bg-primary h-14'
                  : 'bg-border/60 group-hover:bg-primary/80 group-hover:h-12'
              )}
            />
          </div>

          <div className="h-12 border-b border-border/40 px-3 flex items-center justify-between shrink-0 font-bold text-xs text-foreground">
            <span className="flex items-center gap-1.5">
              <MessageSquare className="w-3.5 h-3.5 text-primary" />
              <span>{t('Chat Stage')}</span>
            </span>
            <button
              type="button"
              onClick={() => setIsActivityChatSplitOpen(false)}
              className="p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors cursor-pointer"
              title={t('Tutup Chat Stage')}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex-1 min-h-0 flex flex-col">
            <ChatChannelFeed {...feedProps} isSplit isStage />
          </div>
        </div>
      )}

      {isResizingStageChat && (
        <div className="fixed inset-0 z-50 cursor-col-resize select-none" />
      )}
    </div>
  );
}
