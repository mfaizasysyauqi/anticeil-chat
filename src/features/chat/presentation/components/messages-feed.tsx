import React, { useEffect, useState } from 'react';
import { Hash, Plus, ChevronUp, Clock, Loader2 } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Separator } from '@/shared/ui/separator';
import { cn } from '@/shared/utils/index';
import { CHANNEL_HORIZONTAL_PADDING } from '@/core/constants/layout';
import { useTranslation } from '@/core/i18n/index';
import type { Colony, ColonyChannel, ColonyMessage } from '@/core/types';
import { MessageItem } from '@/features/chat/presentation/components/feed/message-item';
import { ChannelHero } from '@/features/chat/presentation/components/feed/channel-hero';
import type { MessageTranslationViewState } from '@/features/chat/presentation/hooks/use-chat-translations';
import { useDmPeer } from '@/features/chat/presentation/components/feed/use-dm-peer';
import { ClearDmHistoryDialog, GroupDmInviteDialog } from '@/features/chat/presentation/components/feed/messages-feed-dialogs';
import {
  chatBackgroundStyle,
  readChatBackground,
} from '@/shared/utils/chat-background';
import type { ChatBackgroundSettings } from '@/shared/contracts/user-settings/user-settings';
import { userSettingsApi } from '@/shared/api/user-settings/user-settings-api';
import {
  discardOutboxMessage,
  retryOutboxMessage,
  useOutboxMessages,
} from '@/features/chat/presentation/hooks/use-offline-outbox';
import dayjs from 'dayjs';
import 'dayjs/locale/id';

function formatDateDivider(
  dateStr: string | undefined,
  t: (key: string, params?: Record<string, any>) => string,
  locale: string,
): string {
  if (!dateStr) return t('Hari ini');
  const d = dayjs(dateStr).locale(locale === 'en' ? 'en' : 'id');
  const now = dayjs();
  if (d.isSame(now, 'day')) {
    return t('Hari ini');
  }
  if (d.isSame(now.subtract(1, 'day'), 'day')) {
    return t('Kemarin');
  }
  return d.format('D MMMM YYYY');
}

export interface MessagesFeedProps {
  activeChannel: ColonyChannel | null;
  channelPaddingClass?: string;
  filteredMessages: ColonyMessage[];
  hasMoreOlderMessages?: boolean;
  isLoadingOlderMessages?: boolean;
  onLoadOlderMessages?: () => Promise<number>;
  currentUser: any;
  claimedGifts: Record<string, boolean>;
  setClaimedGifts: React.Dispatch<React.SetStateAction<Record<string, boolean>>>;
  onOpenCreateChannel: () => void;
  onOpenEditChannel?: (channel: ColonyChannel) => void;
  onToggleReaction: (messageId: string, emoji: string) => void;
  onTogglePin: (messageId: string) => void;
  onReply?: (message: ColonyMessage) => void;
  onStartThread: (initialName: string, initialContent: string) => void;
  onEditMessage?: (messageId: string, newContent: string) => void;
  onDeleteMessage: (messageId: string, scope?: 'me' | 'everyone') => void;
  onJoinAntApp?: (appId: string, channelId?: string) => void;
  onJumpToMessage?: (messageId: string) => void;
  activeAntAppId?: string | null;
  activeCallChannelId?: string | null;
  messagesEndRef?: React.RefObject<HTMLDivElement>;
  unreadCount?: number;
  colonies?: Colony[];
  onAddMemberToGroup?: (memberId: string) => void;
  friends?: {
    allFriends?: any[];
    onDeleteFriend?: (id: string) => Promise<void> | void;
    onAddFriend?: (username?: string, userId?: string) => Promise<void> | void;
    [key: string]: any;
  };
  members?: any[];
  translations?: Record<string, MessageTranslationViewState>;
  translatingIds?: Record<string, boolean>;
  onTranslateMessage?: (msg: ColonyMessage) => void;
  onHideTranslation?: (messageId: string) => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function MessagesFeed({
  activeChannel,
  channelPaddingClass = 'px-4 lg:px-6',
  filteredMessages,
  hasMoreOlderMessages = false,
  isLoadingOlderMessages = false,
  onLoadOlderMessages,
  currentUser,
  claimedGifts,
  setClaimedGifts,
  onOpenCreateChannel,
  onOpenEditChannel,
  onToggleReaction,
  onTogglePin,
  onReply,
  onStartThread,
  onEditMessage,
  onDeleteMessage,
  onJoinAntApp,
  onJumpToMessage,
  activeAntAppId,
  activeCallChannelId,
  messagesEndRef,
  unreadCount = 0,
  colonies = [],
  onAddMemberToGroup,
  friends,
  members = [],
  translations = {},
  translatingIds = {},
  onTranslateMessage,
  onHideTranslation,
  t,
}: MessagesFeedProps) {
  const { locale } = useTranslation();
  const feedRef = React.useRef<HTMLDivElement>(null);
  const pendingScrollRestoreRef = React.useRef<{ scrollHeight: number; scrollTop: number } | null>(null);

  React.useLayoutEffect(() => {
    const pending = pendingScrollRestoreRef.current;
    const el = feedRef.current;
    if (!pending || !el) return;
    pendingScrollRestoreRef.current = null;
    el.scrollTop = el.scrollHeight - pending.scrollHeight + pending.scrollTop;
  }, [filteredMessages]);

  const handleLoadOlderClick = async () => {
    const el = feedRef.current;
    if (!el || !onLoadOlderMessages || isLoadingOlderMessages) return;
    pendingScrollRestoreRef.current = { scrollHeight: el.scrollHeight, scrollTop: el.scrollTop };
    const added = await onLoadOlderMessages();
    if (!added) pendingScrollRestoreRef.current = null;
  };

  const {
    isGroupDm,
    isDm,
    dmFriend,
    isBlocked,
    isFriend,
    handleRemoveFriend,
    handleAddFriend,
    handleToggleBlock,
  } = useDmPeer({
    activeChannel,
    friends,
    members,
    filteredMessages,
    currentUser,
    t,
  });

  const [isInviteGroupDmOpen, setIsInviteGroupDmOpen] = React.useState(false);
  const [isClearDmDialogOpen, setIsClearDmDialogOpen] = React.useState(false);

  React.useEffect(() => {
    const onOpenClear = () => setIsClearDmDialogOpen(true);
    window.addEventListener('anticeil_open_clear_dm_dialog', onOpenClear);
    return () => window.removeEventListener('anticeil_open_clear_dm_dialog', onOpenClear);
  }, []);

  const mutualColonies = React.useMemo(() => {
    if (!colonies || colonies.length === 0) return [];
    return colonies.filter(
      (c) =>
        c &&
        c.id !== 'anticeil' &&
        c.id !== '@me' &&
        c.name?.toLowerCase().trim() !== 'pesan langsung' &&
        c.name?.toLowerCase().trim() !== 'direct messages'
    );
  }, [colonies]);

  const [chatBackground, setChatBackground] = useState(readChatBackground);
  const [previewBackground, setPreviewBackground] = useState<ChatBackgroundSettings | null>(
    null,
  );

  useEffect(() => {
    const onUpdate = () => setChatBackground(readChatBackground());
    window.addEventListener('anticeil_user_settings_updated', onUpdate);
    return () => window.removeEventListener('anticeil_user_settings_updated', onUpdate);
  }, []);

  useEffect(() => {
    let cancelled = false;

    userSettingsApi
      .getSettings()
      .then(() => {
        if (!cancelled) setChatBackground(readChatBackground());
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const onPreview = (event: Event) => {
      const detail = (event as CustomEvent<ChatBackgroundSettings | null>).detail;
      setPreviewBackground(detail ?? null);
    };

    window.addEventListener('anticeil_chat_background_preview', onPreview);
    return () => window.removeEventListener('anticeil_chat_background_preview', onPreview);
  }, []);

  const effectiveBackground = previewBackground ?? chatBackground;
  const pendingOutbox = useOutboxMessages(activeChannel?.id);

  return (
    <div
      style={chatBackgroundStyle(effectiveBackground)}
      className="relative flex-1 min-h-0"
    >
      <div
        ref={feedRef}
        className={cn(
          'absolute inset-0 overflow-y-auto py-4 space-y-4 custom-scrollbar',
          channelPaddingClass === CHANNEL_HORIZONTAL_PADDING
            ? 'pl-3.5 sm:pl-4 md:pl-5 lg:pl-6 pr-3.5 sm:pr-4 md:pr-5 lg:pr-[18px]'
            : channelPaddingClass
        )}
      >
        {!activeChannel ? (
          <div className="flex-1 flex flex-col items-center justify-center py-24 text-center">
            <div className="size-16 rounded-2xl bg-muted/50 border border-border/60 flex items-center justify-center text-muted-foreground mb-4">
              <Hash className="size-8 opacity-60" />
            </div>
            <h3 className="text-lg font-semibold text-foreground mb-1">
              {t('Belum Ada Channel')}
            </h3>
            <p className="text-xs text-muted-foreground max-w-sm mb-5 leading-relaxed">
              {t('Workspace ini belum memiliki channel. Buat channel pertama untuk mulai berkolaborasi dan berkomunikasi dengan tim.')}
            </p>
            <Button onClick={onOpenCreateChannel} size="sm" className="gap-1.5 shadow-2xs">
              <Plus className="size-4" />
              {t('Buat Channel Baru')}
            </Button>
          </div>
        ) : (
          <>
            <ChannelHero
              activeChannel={activeChannel}
              isGroupDm={isGroupDm}
              isDm={isDm}
              dmFriend={dmFriend}
              mutualColonies={mutualColonies}
              isFriend={isFriend}
              isBlocked={isBlocked}
              onOpenEditChannel={onOpenEditChannel}
              onInviteGroupDm={() => setIsInviteGroupDmOpen(true)}
              onClearDmHistory={() => setIsClearDmDialogOpen(true)}
              onAddFriend={handleAddFriend}
              onRemoveFriend={handleRemoveFriend}
              onToggleBlock={handleToggleBlock}
              t={t}
            />

            <Separator className="my-4 bg-border/40" />

            {filteredMessages.length > 0 && hasMoreOlderMessages && (
              <div className="flex justify-center pb-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={isLoadingOlderMessages}
                  onClick={handleLoadOlderClick}
                  className="text-xs font-semibold gap-1.5 shadow-2xs cursor-pointer"
                >
                  {isLoadingOlderMessages ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <ChevronUp className="size-3.5" />
                  )}
                  {isLoadingOlderMessages ? t('Memuat pesan lama...') : t('Muat pesan lama')}
                </Button>
              </div>
            )}

            {filteredMessages.length === 0 ? (
              <div className="py-12 text-center text-sm text-muted-foreground">
                {t('Belum ada pesan di channel ini. Jadilah yang pertama mengirim pesan!')}
              </div>
            ) : (
              (() => {
                const effectiveUnreadCount = Math.max(0, Number(unreadCount) || 0);
                const unreadStartIndex =
                  effectiveUnreadCount > 0
                    ? Math.max(0, filteredMessages.length - effectiveUnreadCount)
                    : -1;

                return filteredMessages.map((msg, index) => {
                  const prevMsg = index > 0 ? filteredMessages[index - 1] : null;
                  const isNewDay =
                    !prevMsg || !dayjs(msg.createdAt).isSame(dayjs(prevMsg.createdAt), 'day');
                  const isUnreadDivider = index === unreadStartIndex && unreadStartIndex >= 0;

                  return (
                    <React.Fragment key={msg.id}>
                      {isNewDay && (
                        <div className="relative my-5 flex items-center justify-center select-none">
                          <div className="absolute inset-0 flex items-center">
                            <div className="w-full border-t border-border/40" />
                          </div>
                          <span className="relative px-3 py-0.5 text-2xs font-bold text-muted-foreground/80 bg-background rounded-full border border-border/40 shadow-2xs">
                            {formatDateDivider(msg.createdAt, t, locale)}
                          </span>
                        </div>
                      )}

                      {isUnreadDivider && (
                        <div
                          className="relative my-4 flex items-center select-none"
                          id="anticeil-unread-divider"
                        >
                          <div className="w-full border-t border-destructive/80" />
                          <span className="absolute right-4 px-2.5 py-0.5 text-xss font-black label-caps text-destructive-foreground bg-destructive-solid rounded-full shadow-xs leading-none">
                            {t('BARU')}
                          </span>
                        </div>
                      )}

                      <MessageItem
                        msg={msg}
                        currentUser={currentUser}
                        activeChannel={activeChannel}
                        activeColony={colonies?.find((c) => c.id === activeChannel?.colonyId) || null}
                        friendsList={friends?.allFriends || []}
                        claimedGifts={claimedGifts}
                        setClaimedGifts={setClaimedGifts}
                        onToggleReaction={onToggleReaction}
                        onTogglePin={onTogglePin}
                        onReply={onReply}
                        onStartThread={onStartThread}
                        onEditMessage={onEditMessage}
                        onDeleteMessage={onDeleteMessage}
                        onJoinAntApp={onJoinAntApp}
                        onJumpToMessage={onJumpToMessage}
                        activeAntAppId={activeAntAppId}
                        activeCallChannelId={activeCallChannelId}
                        members={members}
                        allMessages={filteredMessages}
                        translationEntry={translations[msg.id]}
                        isTranslating={Boolean(translatingIds[msg.id])}
                        onTranslateMessage={onTranslateMessage}
                        onHideTranslation={onHideTranslation}
                        t={t}
                      />
                    </React.Fragment>
                  );
                });
              })()
            )}
          </>
        )}

        <GroupDmInviteDialog
          open={isInviteGroupDmOpen}
          onOpenChange={setIsInviteGroupDmOpen}
          activeChannel={activeChannel}
          friends={friends}
          members={members}
          currentUser={currentUser}
          onAddMemberToGroup={onAddMemberToGroup}
          t={t}
        />

        <ClearDmHistoryDialog
          open={isClearDmDialogOpen}
          onOpenChange={setIsClearDmDialogOpen}
          activeChannel={activeChannel}
          dmFriend={dmFriend}
          t={t}
        />

        {pendingOutbox
          .filter((item) => item.op === 'edit' || item.op === 'delete' || item.failed === true)
          .map((item) => {
          const isPendingDelete = item.op === 'delete';
          const isPendingEdit = item.op === 'edit';
          const content = isPendingDelete ? '' : readOutboxContent(item.payload);
          if (!content && !isPendingDelete) return null;
          const failed = item.failed === true;

          const label = failed
            ? t('Gagal dikirim')
            : isPendingEdit
              ? t('Perubahan tertunda')
              : t('Menunggu koneksi');

          return (
            <div
              key={item.id}
              className={
                failed ? 'flex flex-col gap-0.5 px-1' : 'flex flex-col gap-0.5 px-1 opacity-70'
              }
            >
              <div className="flex items-center gap-1.5 text-2xs font-semibold text-muted-foreground">
                <Clock className="size-3" />
                <span className={failed ? 'text-destructive-text' : undefined}>{label}</span>
                {failed ? (
                  <>
                    <button
                      type="button"
                      onClick={() => retryOutboxMessage(item.id)}
                      className="text-primary hover:underline cursor-pointer"
                    >
                      {t('Coba lagi')}
                    </button>
                    <button
                      type="button"
                      onClick={() => discardOutboxMessage(item.id)}
                      className="text-muted-foreground hover:text-destructive hover:underline cursor-pointer"
                    >
                      {t('Hapus')}
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => window.dispatchEvent(new Event('anticeil_outbox_retry'))}
                    className="text-primary hover:underline cursor-pointer"
                  >
                    {t('Kirim sekarang')}
                  </button>
                )}
              </div>
              {item.error && <div className="text-2xs text-destructive-text">{item.error}</div>}
              <div className="text-sm text-foreground whitespace-pre-wrap break-words">
                {isPendingDelete ? t('Menghapus pesan') : content}
              </div>
            </div>
          );
        })}

        <div ref={messagesEndRef} />
      </div>
    </div>
  );
}

function readOutboxContent(payload: unknown): string {
  if (typeof payload !== 'object' || payload === null || !('content' in payload)) return '';
  const content = (payload as Record<string, unknown>).content;
  return typeof content === 'string' ? content.trim() : '';
}

export const ChatFeed = MessagesFeed;
export type ChatFeedProps = MessagesFeedProps;
