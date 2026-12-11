import type React from 'react';
import { MessageSquare, X } from 'lucide-react';
import { CallStage } from '@/features/voice/index';
import { useTranslation } from '@/core/i18n/index';
import type { Colony } from '@/features/chat/domain/entities/chat-types';
import { ChatChannelFeed, type ChatChannelFeedProps } from '@/features/chat/presentation/components/main-view/chat-channel-feed';
import type { ChatChannelViewProps } from '@/features/chat/presentation/components/main-view/chat-channel-view-props';

export interface ChatActivityChatPanelProps {
  viewProps: ChatChannelViewProps;
  activeColony: Colony | null;
  isActivityChatSplitOpen: boolean;
  setIsActivityChatSplitOpen: React.Dispatch<React.SetStateAction<boolean>>;
  activitySplitHeight: number;
  splitContainerRef: React.RefObject<HTMLDivElement | null>;
  handleSplitPointerDown: (e: React.PointerEvent) => void;
  feedProps: Omit<ChatChannelFeedProps, 'isSplit' | 'isStage'>;
  onEndCall: () => void;
}

export function ChatActivityChatPanel({
  viewProps,
  activeColony,
  isActivityChatSplitOpen,
  setIsActivityChatSplitOpen,
  activitySplitHeight,
  splitContainerRef,
  handleSplitPointerDown,
  feedProps,
  onEndCall,
}: ChatActivityChatPanelProps) {
  const { t: tx } = useTranslation();
  const {
    activeChannel,
    currentUser,
    isPlusOrAbove,
    socket,
    selectedActivityAppId,
    setIsActivityOpen,
    setSelectedActivityAppId,
    setIsCallPiP,
    navigate,
    setIsMobileChannelsOpen,
    t,
  } = viewProps;

  return (
    <div ref={splitContainerRef} className="flex-1 min-h-0 overflow-hidden flex flex-col w-full h-full relative">
      <div
        style={{
          height: isActivityChatSplitOpen ? `${activitySplitHeight}%` : '100%',
        }}
        className="w-full min-h-[50%] overflow-hidden flex flex-col"
      >
        <CallStage
          key={activeChannel?.id || 'stage'}
          channel={activeChannel!}
          activeColony={activeColony}
          currentUser={currentUser}
          isPlusOrAbove={isPlusOrAbove}
          socket={socket}
          isCallActive={true}
          isPiP={false}
          initialAppId={selectedActivityAppId}
          isChatOpen={isActivityChatSplitOpen}
          onToggleChat={() => setIsActivityChatSplitOpen((prev) => !prev)}
          onToggleActivity={(open) =>
            setIsActivityOpen((prev) => (typeof open === 'boolean' ? open : !prev))
          }
          onActivityChange={(appId) => setSelectedActivityAppId(appId)}
          onTogglePiP={() => setIsCallPiP(true)}
          onEndCall={onEndCall}
          onNavigateToBilling={() => navigate('/platform/billing')}
          onOpenMobileChannels={() => setIsMobileChannelsOpen(true)}
        />
      </div>

      {isActivityChatSplitOpen && (
        <>
          <div
            role="separator"
            aria-orientation="horizontal"
            aria-label={t('Resize chat split')}
            onPointerDown={handleSplitPointerDown}
            className="group relative h-2.5 w-full bg-border/40 hover:bg-primary/20 active:bg-primary/30 cursor-row-resize shrink-0 transition-colors flex items-center justify-center select-none z-20"
            title={t('Tarik untuk mengubah ukuran obrolan')}
          >
            <div className="w-10 h-1 rounded-full bg-muted-foreground/40 group-hover:bg-primary group-hover:scale-x-125 transition-all shadow-xs" />
          </div>

          <div
            style={{ height: `${100 - activitySplitHeight}%` }}
            className="w-full min-h-[30%] max-h-[50%] overflow-hidden flex flex-col bg-background border-t border-border/70 shadow-lg shrink-0"
          >
            <div className="flex items-center justify-between px-3 py-1.5 border-b border-border/50 bg-card/60 backdrop-blur-xs shrink-0">
              <div className="flex items-center gap-2 min-w-0 flex-1 mr-2 overflow-hidden">
                <MessageSquare className="w-3.5 h-3.5 text-primary shrink-0" />
                <span
                  className="text-xs font-semibold text-foreground truncate min-w-0 block"
                  title={
                    activeChannel?.name
                      ? tx('Obrolan #{{name}}', { name: activeChannel.name })
                      : t('Obrolan')
                  }
                >
                  {tx('Obrolan #{{name}}', { name: activeChannel?.name || '' })}
                </span>
                <span className="text-xss text-muted-foreground font-medium hidden sm:inline shrink-0">
                  {t('(Tarik pembatas untuk ubah ukuran • min 50% • max 70%)')}
                </span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setIsActivityChatSplitOpen(false)}
                  className="p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted/80 transition-colors cursor-pointer"
                  title={t('Tutup Obrolan')}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
              <ChatChannelFeed {...feedProps} isSplit />
            </div>
          </div>
        </>
      )}
    </div>
  );
}
