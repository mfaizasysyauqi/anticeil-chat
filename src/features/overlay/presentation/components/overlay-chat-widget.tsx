import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, Hash, MessageSquare, Send } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { LAYOUT_SIZES } from '@/core/constants/layout';
import { useTranslation } from '@/core/i18n/index';
import { cn } from '@/shared/utils/index';
import type { ColonyChannel } from '@/core/types';
import type { OverlayChatMessage } from '@/shared/contracts/overlay/overlay';
import { DraggableWidgetCard } from '@/features/overlay/presentation/components/draggable-widget-card';
import type { OverlayWidgetPosition } from '@/features/overlay/presentation/components/overlay-hud-types';

interface OverlayChatWidgetProps {
  opacity: number;
  position: OverlayWidgetPosition;
  activeChannel?: ColonyChannel | null;
  channels: ColonyChannel[];
  onSelectChannel?: (channelId: string) => void;
  isOverlayDmHidden: boolean;
  recentChannelMessages: OverlayChatMessage[];
  chatInput: string;
  chatInputRef: React.MutableRefObject<HTMLInputElement | null>;
  isSendingChat: boolean;
  canSend: boolean;
  onChatInputChange: (value: string) => void;
  onSubmit: (e: React.FormEvent) => void;
  onPositionCommit: (widgetId: string, pos: OverlayWidgetPosition) => void;
}

export function OverlayChatWidget({
  opacity,
  position,
  activeChannel,
  channels,
  onSelectChannel,
  isOverlayDmHidden,
  recentChannelMessages,
  chatInput,
  chatInputRef,
  isSendingChat,
  canSend,
  onChatInputChange,
  onSubmit,
  onPositionCommit,
}: OverlayChatWidgetProps) {
  const { t } = useTranslation();
  const messageListRef = useRef<HTMLDivElement | null>(null);
  const channelListRef = useRef<HTMLDivElement | null>(null);
  const [isChannelListOpen, setIsChannelListOpen] = useState(false);

  useEffect(() => {
    const list = messageListRef.current;
    if (list) {
      list.scrollTop = list.scrollHeight;
    }
  }, [recentChannelMessages.length]);

  useEffect(() => {
    if (!isChannelListOpen) return;
    const handleClick = (event: MouseEvent) => {
      if (
        channelListRef.current &&
        event.target instanceof Node &&
        !channelListRef.current.contains(event.target)
      ) {
        setIsChannelListOpen(false);
      }
    };
    window.addEventListener('mousedown', handleClick);
    return () => window.removeEventListener('mousedown', handleClick);
  }, [isChannelListOpen]);

  const textChannels = channels.filter(
    (channel) => channel.type !== 'voice' && channel.type !== 'stage',
  );

  return (
    <DraggableWidgetCard
      widgetId="chat"
      title={activeChannel ? `#${activeChannel.name}` : t('Overlay Chat')}
      icon={<MessageSquare className="size-3.5 text-info-text shrink-0" />}
      position={position}
      opacity={opacity}
      lockedMode={false}
      clickableWhenLocked
      headerActions={
        onSelectChannel ? (
          <div className="relative" ref={channelListRef}>
            <button
              type="button"
              onClick={() => setIsChannelListOpen((previous) => !previous)}
              className="size-5 rounded flex items-center justify-center text-muted-foreground hover:text-foreground cursor-pointer"
              title={t('Ganti Channel')}
            >
              <ChevronDown className="size-3" />
            </button>
            {isChannelListOpen && (
              <div className="absolute right-0 top-6 z-[80] w-56 max-h-56 overflow-y-auto custom-scrollbar rounded-xl border border-border bg-popover/95 p-1 shadow-2xl backdrop-blur-md">
                {textChannels.length === 0 ? (
                  <div className="px-2.5 py-2 text-2xs text-muted-foreground">
                    {t('Tidak ada channel teks.')}
                  </div>
                ) : (
                  textChannels.map((channel) => (
                    <button
                      key={channel.id}
                      type="button"
                      onClick={() => {
                        onSelectChannel(channel.id);
                        setIsChannelListOpen(false);
                      }}
                      className={cn(
                        'w-full flex items-center gap-1.5 text-left px-2.5 py-1.5 rounded-lg text-xs transition-colors cursor-pointer',
                        channel.id === activeChannel?.id
                          ? 'bg-primary/15 text-primary font-semibold'
                          : 'text-foreground/90 hover:bg-muted',
                      )}
                    >
                      <Hash className="size-3 shrink-0" />
                      <span className="truncate">{channel.name}</span>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>
        ) : null
      }
      onPositionCommit={onPositionCommit}
      className={LAYOUT_SIZES.OVERLAY_CARD_MD}
    >
      <div className="space-y-2.5">
        <div
          ref={messageListRef}
          className="max-h-40 overflow-y-auto custom-scrollbar space-y-1.5 pr-1"
        >
          {isOverlayDmHidden ? (
            <div className="text-2xs text-warning-text/90 italic py-4 text-center px-2">
              {t('DM disembunyikan di dalam overlay game sesuai pengaturan Game Terhubung.')}
            </div>
          ) : recentChannelMessages.length === 0 ? (
            <div className="text-2xs text-muted-foreground italic py-4 text-center">
              {t('Belum ada pesan di channel ini.')}
            </div>
          ) : (
            recentChannelMessages.map((m) => (
              <div key={m.id} className="text-xs leading-snug bg-muted/40 rounded-lg px-2.5 py-1.5">
                <span className="font-bold text-primary mr-1.5">{m.senderName}:</span>
                <span className="text-foreground/90 break-words">{m.content}</span>
              </div>
            ))
          )}
        </div>

        {activeChannel && canSend && (
          <form onSubmit={onSubmit} className="flex items-center gap-1.5">
            <Input
              ref={chatInputRef}
              value={chatInput}
              onChange={(e) => onChatInputChange(e.target.value)}
              placeholder={t('Kirim ke #{{channel}}...', { channel: activeChannel.name })}
              className="h-8 text-xs bg-muted/50"
            />
            <Button
              type="submit"
              size="icon"
              disabled={isSendingChat || !chatInput.trim()}
              className="size-8 shrink-0 cursor-pointer"
              title={t('Kirim')}
            >
              <Send className="size-3.5" />
            </Button>
          </form>
        )}
      </div>
    </DraggableWidgetCard>
  );
}
