import { ShieldAlert } from 'lucide-react';
import { useState } from 'react';
import { cn } from '@/shared/utils/index';
import { CHANNEL_HORIZONTAL_PADDING } from '@/core/constants/layout';
import { MessagesFeed } from '@/features/chat/presentation/components/messages-feed';;
import type { useChatTranslations } from '@/features/chat/presentation/hooks/use-chat-translations';
import { ChatInputBar } from '@/shared/ui/chat-input/chat-input-bar';;
import { useTranslation } from '@/core/i18n/index';
import { useChatBackground } from '@/shared/hooks/use-chat-background';
import { chatBackgroundStyle } from '@/shared/utils/chat-background';
import { LiveLocationStrip } from '@/features/live-location/presentation/components/live-location-strip';
import type { Colony, ColonyCustomRole } from '@/core/types';
import type { ChatChannelViewProps } from '@/features/chat/presentation/components/main-view/chat-channel-view-props';

export interface ChatChannelFeedProps {
  viewProps: ChatChannelViewProps;
  activeColony: Colony | null;
  isSplit?: boolean;
  isStage?: boolean;
  isBlockedOnIosAgeColony: boolean;
  pendingDmRequest: any;
  colonyRoles: ColonyCustomRole[];
  translations: ReturnType<typeof useChatTranslations>;
}

export function ChatChannelFeed({
  viewProps,
  activeColony,
  isSplit = false,
  isStage = false,
  isBlockedOnIosAgeColony,
  pendingDmRequest,
  colonyRoles,
  translations,
}: ChatChannelFeedProps) {
  const { t } = viewProps;
  const { t: tx } = useTranslation();
  const {
    activeChannel,
    filteredMessages,
    hasMoreOlderMessages,
    isLoadingOlderMessages,
    onLoadOlderMessages,
    currentUser,
    claimedGifts,
    setClaimedGifts,
    setIsCreateChannelOpen,
    onOpenEditChannel,
    handleToggleReaction,
    handleTogglePin,
    setReplyingToMessage,
    setNewThreadName,
    setNewThreadInitialMsg,
    setIsCreateThreadModalOpen,
    handleEditMessage,
    handleDeleteMessage,
    handleLaunchAntApp,
    handleJumpToMessage,
    selectedAntAppId,
    activeCallChannelId,
    messagesEndRef,
    activeUnreadCount,
    colonies = [],
    friends,
    displayMembers,
    members = [],
    onAddMemberToGroup,
    handleIgnoreMessageRequest,
    handleAcceptMessageRequest,
    stagedAttachment,
    setStagedAttachment,
    stagedAttachments = [],
    setStagedAttachments,
    inputText,
    setInputText,
    replyingToMessage,
    handleSendMessage,
    handleSendVoiceNote,
    handleFileChange,
    setIsGiftModalOpen,
    isMediaPickerOpen,
    setIsMediaPickerOpen,
    activeMediaTab,
    setActiveMediaTab,
    mediaSearchQuery,
    setMediaSearchQuery,
    selectedGifCategory,
    setSelectedGifCategory,
    serverDbEmojis,
    serverDbStickers,
    handleSelectEmoji,
    handleSendSticker,
    handleSendGif,
    setIsQuickAddEmojiOpen,
    setIsQuickAddStickerOpen,
    isTemplatePopoverOpen,
    setIsTemplatePopoverOpen,
    appsSearchQuery,
    setAppsSearchQuery,
    handleScheduleMessage,
    handleCreatePoll,
    requireAuth,
  } = viewProps;
  const {
    translations: roomTranslations,
    translatingIds: roomTranslatingIds,
    handleTranslateMessage,
    handleHideTranslation,
  } = translations;

  if (isBlockedOnIosAgeColony) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-6 text-center select-none">
        <div className="size-14 rounded-2xl bg-warning/10 border border-warning/30 flex items-center justify-center text-warning-text mb-3">
          <ShieldAlert className="size-7" />
        </div>
        <h3 className="text-base font-bold text-foreground mb-1">
          {t('Colony Terbatas Usia (18+) di iOS')}
        </h3>
        <p className="text-xs text-muted-foreground max-w-md leading-relaxed">
          {t('Akses ke colony terbatas usia di perangkat iOS sedang dinonaktifkan. Anda dapat mengaktifkannya melalui Pengaturan Pengguna > Izin Pesan > Filter Konten (kecuali dikunci oleh Family Center).')}
        </p>
      </div>
    );
  }

  const chatBackground = useChatBackground();
  const [isShareLocationOpen, setIsShareLocationOpen] = useState(false);

  return (
    <div style={chatBackgroundStyle(chatBackground)} className="flex min-h-0 flex-1 flex-col">
      <MessagesFeed
        activeChannel={activeChannel}
        channelPaddingClass={isSplit ? 'px-3 sm:px-4' : CHANNEL_HORIZONTAL_PADDING}
        filteredMessages={filteredMessages}
        hasMoreOlderMessages={hasMoreOlderMessages}
        isLoadingOlderMessages={isLoadingOlderMessages}
        onLoadOlderMessages={onLoadOlderMessages}
        currentUser={currentUser}
        claimedGifts={claimedGifts}
        setClaimedGifts={setClaimedGifts}
        onOpenCreateChannel={() => setIsCreateChannelOpen(true)}
        onOpenEditChannel={onOpenEditChannel}
        onToggleReaction={handleToggleReaction}
        onTogglePin={handleTogglePin}
        onReply={(msg) => setReplyingToMessage?.(msg)}
        onStartThread={(initialName, initialContent) => {
          setNewThreadName(initialName);
          setNewThreadInitialMsg(initialContent);
          setIsCreateThreadModalOpen(true);
        }}
        onEditMessage={handleEditMessage}
        onDeleteMessage={handleDeleteMessage}
        onJoinAntApp={(appId, channelId) => handleLaunchAntApp(appId, true, channelId)}
        onJumpToMessage={handleJumpToMessage}
        activeAntAppId={selectedAntAppId}
        activeCallChannelId={activeCallChannelId}
        messagesEndRef={messagesEndRef}
        unreadCount={activeUnreadCount}
        colonies={colonies}
        friends={friends}
        members={displayMembers || members}
        translations={roomTranslations}
        translatingIds={roomTranslatingIds}
        onTranslateMessage={handleTranslateMessage}
        onHideTranslation={handleHideTranslation}
        onAddMemberToGroup={onAddMemberToGroup}
        t={t}
      />

      {pendingDmRequest && (
        <div className={cn('shrink-0 py-1.5', isSplit ? 'px-3 sm:px-4' : CHANNEL_HORIZONTAL_PADDING)}>
          <div className="p-3 rounded-xl border border-primary/30 bg-primary/10 flex items-center justify-between gap-3 text-xs animate-in fade-in duration-200">
            <div className="flex items-center gap-2.5 min-w-0">
              <ShieldAlert className="size-5 text-primary shrink-0" />
              <div className="min-w-0">
                <span className="font-bold text-foreground">
                  {tx('Permintaan Pesan dari {{name}}:', { name: pendingDmRequest.name })}{' '}
                </span>
                <span className="text-muted-foreground truncate">
                  {t('Pengguna ini bukan kontak Anda. Terima pesan untuk memulai percakapan.')}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => handleIgnoreMessageRequest?.(pendingDmRequest)}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold text-muted-foreground hover:text-foreground hover:bg-muted/80 transition-colors cursor-pointer"
              >
                {t('Abaikan')}
              </button>
              <button
                type="button"
                onClick={() => handleAcceptMessageRequest?.(pendingDmRequest)}
                className="px-3 py-1.5 rounded-lg text-xs font-bold bg-primary hover:bg-primary/90 text-primary-foreground transition-colors cursor-pointer shadow-2xs"
              >
                {t('Terima DM')}
              </button>
            </div>
          </div>
        </div>
      )}

      <LiveLocationStrip
        channelId={activeChannel?.id}
        currentUser={currentUser}
        members={displayMembers}
        isShareDialogOpen={isShareLocationOpen}
        onShareDialogOpenChange={setIsShareLocationOpen}
      />

      <ChatInputBar
        activeChannel={activeChannel}
        activeColony={activeColony}
        members={displayMembers}
        roles={colonyRoles}
        currentUser={currentUser}
        channelPaddingClass={isSplit ? 'px-3 sm:px-4' : CHANNEL_HORIZONTAL_PADDING}
        stagedAttachment={stagedAttachment}
        setStagedAttachment={setStagedAttachment}
        stagedAttachments={stagedAttachments}
        setStagedAttachments={setStagedAttachments}
        inputText={inputText}
        setInputText={setInputText}
        replyingTo={replyingToMessage}
        onCancelReply={() => setReplyingToMessage?.(null)}
        onSendMessage={handleSendMessage}
        onSendVoiceNote={handleSendVoiceNote}
        onFileSelect={handleFileChange}
        onOpenGiftModal={() => setIsGiftModalOpen(true)}
        isMediaPickerOpen={isMediaPickerOpen}
        setIsMediaPickerOpen={setIsMediaPickerOpen}
        activeMediaTab={activeMediaTab}
        setActiveMediaTab={setActiveMediaTab}
        mediaSearchQuery={mediaSearchQuery}
        setMediaSearchQuery={setMediaSearchQuery}
        selectedGifCategory={selectedGifCategory}
        setSelectedGifCategory={setSelectedGifCategory}
        serverDbEmojis={serverDbEmojis}
        serverDbStickers={serverDbStickers}
        onSelectEmoji={handleSelectEmoji}
        onSendSticker={handleSendSticker}
        onSendGif={handleSendGif}
        onOpenQuickAddEmoji={() => setIsQuickAddEmojiOpen(true)}
        onOpenQuickAddSticker={() => setIsQuickAddStickerOpen(true)}
        isTemplatePopoverOpen={isTemplatePopoverOpen}
        setIsTemplatePopoverOpen={setIsTemplatePopoverOpen}
        appsSearchQuery={appsSearchQuery}
        setAppsSearchQuery={setAppsSearchQuery}
        onLaunchAntApp={handleLaunchAntApp}
        onOpenCreateThreadModal={() => setIsCreateThreadModalOpen(true)}
        onScheduleMessage={handleScheduleMessage}
        onSubmitPoll={handleCreatePoll}
        hideGifsAndStickers={isStage || activeChannel?.type === 'stage'}
        onShareLocation={() => setIsShareLocationOpen(true)}
        requireAuth={requireAuth}
        t={t}
      />
    </div>
  );
}
