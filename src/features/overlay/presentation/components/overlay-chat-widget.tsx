import React from 'react';
import { MessageSquare, Send } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { LAYOUT_SIZES } from '@/core/constants/layout';
import { useTranslation } from '@/core/i18n/index';
import type { ColonyChannel, ColonyMessage } from '@/features/chat/domain/entities/chat-types';
import { DraggableWidgetCard } from '@/features/overlay/presentation/components/draggable-widget-card';
import type { OverlayWidgetPosition } from '@/features/overlay/presentation/components/overlay-hud-types';

interface OverlayChatWidgetProps {
  opacity: number;
  position: OverlayWidgetPosition;
  activeChannel?: ColonyChannel | null;
  isOverlayDmHidden: boolean;
  recentChannelMessages: ColonyMessage[];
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

  return (
    <DraggableWidgetCard
      widgetId="chat"
      title={activeChannel ? `#${activeChannel.name}` : t('Overlay Chat')}
      icon={<MessageSquare className="w-3.5 h-3.5 text-info-text shrink-0" />}
      position={position}
      opacity={opacity}
      lockedMode={false}
      clickableWhenLocked
      onPositionCommit={onPositionCommit}
      className={LAYOUT_SIZES.OVERLAY_CARD_MD}
    >
      <div className="space-y-2.5">
        <div className="max-h-40 overflow-y-auto custom-scrollbar space-y-1.5 pr-1">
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
              className="h-8 w-8 shrink-0 cursor-pointer"
              title={t('Kirim')}
            >
              <Send className="w-3.5 h-3.5" />
            </Button>
          </form>
        )}
      </div>
    </DraggableWidgetCard>
  );
}
