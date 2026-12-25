import {
  ArrowLeft,
  MessagesSquare,
  Send,
} from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Badge } from '@/shared/ui/badge';
import { Separator } from '@/shared/ui/separator';
import { cn } from '@/shared/utils/index';
import { CHANNEL_HORIZONTAL_PADDING } from '@/core/constants/layout';
import { CommunityAvatar } from '@/shared/ui/chat-avatar';
import { DisplayNameText } from '@/shared/ui/display-name-text';
import { renderFormattedMessage } from '@/shared/utils/format-message';;
import dayjs from 'dayjs';
import { useTranslation } from '@/core/i18n/index';
import { useChatBackground } from '@/shared/hooks/use-chat-background';
import { chatBackgroundStyle } from '@/shared/utils/chat-background';
import type { ForumChannelViewProps } from '@/shared/ui/channels/forum-channel-view-types';

export function ForumThreadView({
  activeChannel,
  activeThread,
  setActiveThread,
  threadMessages,
  threadInputText,
  setThreadInputText,
  onSendThreadMessage,
  channelPaddingClass = 'px-4 lg:px-6',
  t,
}: ForumChannelViewProps) {
  const { locale } = useTranslation();
  const chatBackground = useChatBackground();
  if (!activeThread) return null;

  return (
    <div
      style={chatBackgroundStyle(chatBackground)}
      className="flex-1 min-h-0 flex flex-col w-full h-full bg-background text-foreground"
    >
      {/* Subheader with back button */}
      <div className={cn('flex h-12 items-center justify-between gap-2 border-b border-sidebar-border bg-background shrink-0', channelPaddingClass)}>
        <div className="flex items-center gap-3 min-w-0">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setActiveThread(null)}
            className="h-8 px-2.5 gap-1.5 text-xs text-muted-foreground hover:text-foreground hover:bg-accent cursor-pointer shrink-0"
          >
            <ArrowLeft className="size-4" />
            <span>#{activeChannel?.name}</span>
          </Button>
          <Separator orientation="vertical" className="h-4 bg-border" />
          <div className="flex items-center gap-2 min-w-0">
            <MessagesSquare className="size-4 text-primary shrink-0" />
            <span className="font-bold text-sm text-foreground truncate">{activeThread.name}</span>
          </div>
        </div>
        <div className="text-xs text-muted-foreground shrink-0 font-mono hidden sm:block">
          <DisplayNameText name={activeThread.creatorName} userId={activeThread.creatorId} /> •{' '}
          {dayjs(activeThread.createdAt || (activeThread as any).created)
            .locale(locale === 'en' ? 'en' : 'id')
            .fromNow()}
        </div>
      </div>

      {/* Discussion feed: OP Card + Replies list */}
      <div
        className={cn(
          'flex-1 min-h-0 overflow-y-auto py-5 space-y-4 custom-scrollbar',
          channelPaddingClass === CHANNEL_HORIZONTAL_PADDING
            ? 'pl-3.5 sm:pl-4 md:pl-5 lg:pl-6 pr-3.5 sm:pr-4 md:pr-5 lg:pr-[18px]'
            : channelPaddingClass
        )}
      >
        {/* OP Card */}
        <div className="p-4 rounded-xl border border-border bg-card space-y-3 shadow-md">
          <div className="flex items-center gap-2.5">
            <CommunityAvatar
              name={activeThread.creatorName}
              imageUrl={activeThread.creatorAvatar}
              size={28}
            />
            <DisplayNameText name={activeThread.creatorName} userId={activeThread.creatorId} className="text-xs font-bold text-foreground" />
            <span className="text-xss text-muted-foreground font-mono">
              {dayjs(activeThread.createdAt || (activeThread as any).created).format('DD MMM YYYY, HH:mm')}
            </span>
            <Badge
              variant="outline"
              className="text-xss py-0 px-1.5 text-primary border-primary/40 bg-primary/10"
            >
              {t('OP')}
            </Badge>
          </div>
          <h3 className="text-lg font-bold text-foreground">{activeThread.name}</h3>
          {threadMessages.length > 0 && threadMessages[0].content && (
            <div className="text-xs text-foreground/90 whitespace-pre-wrap leading-relaxed pt-1 border-t border-border/50">
              {renderFormattedMessage(threadMessages[0].content)}
            </div>
          )}
        </div>

        {/* Replies List */}
        <div className="space-y-3 pt-2">
          <div className="text-2xs font-bold text-muted-foreground label-caps">
            {t('Balasan')} ({Math.max(0, threadMessages.length - 1)})
          </div>

          {threadMessages.length <= 1 ? (
            <div className="py-8 text-center text-xs text-muted-foreground">
              {t('Belum ada balasan. Jadilah yang pertama memberikan respons!')}
            </div>
          ) : (
            threadMessages.slice(1).map((msg) => (
              <div
                key={msg.id}
                className="flex gap-3 p-3.5 rounded-xl bg-card/60 border border-border/60 hover:border-border transition-colors"
              >
                <CommunityAvatar
                  name={msg.senderName}
                  imageUrl={msg.senderAvatar}
                  size={32}
                  className="shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <DisplayNameText name={msg.senderName} userId={msg.senderId} className="text-xs font-bold text-foreground" />
                    <span className="text-xss text-muted-foreground font-mono">
                      {dayjs(msg.createdAt).format('HH:mm')}
                    </span>
                  </div>
                  <div className="text-xs text-foreground/90 leading-relaxed whitespace-pre-wrap">
                    {renderFormattedMessage(msg.content)}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Bottom Reply Bar */}
      <form
        onSubmit={onSendThreadMessage}
        className={`${channelPaddingClass} py-3 border-t border-border bg-card/40 shrink-0`}
      >
        <div className="flex items-center gap-2">
          <Input
            value={threadInputText}
            onChange={(e) => setThreadInputText(e.target.value)}
            placeholder={t('Kirim balasan ke #{{name}}...', { name: activeThread.name })}
            className="text-xs h-10 bg-muted border-border text-foreground placeholder:text-muted-foreground focus-visible:ring-1 focus-visible:ring-primary"
          />
          <Button
            type="submit"
            disabled={!threadInputText.trim()}
            className="h-10 px-4 bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold gap-1.5 shrink-0"
          >
            <Send className="size-3.5" />
            <span>{t('Balas')}</span>
          </Button>
        </div>
      </form>
    </div>
  );
}
