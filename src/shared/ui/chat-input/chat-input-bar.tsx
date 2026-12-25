import { useRef, useEffect, useState } from 'react';
import { Clock } from 'lucide-react';
import { SlashCommandAutocomplete } from '@/shared/ui/chat-input/slash-command-autocomplete.tsx';
import { MentionAutocomplete } from '@/shared/ui/chat-input/mention-autocomplete.tsx';
import { useMentionAutocomplete } from '@/shared/hooks/chat-input/use-mention-autocomplete.ts';
import { useColonyTimeout } from '@/shared/hooks/chat-input/use-colony-timeout.ts';
import { ChatInputReplyBanner } from '@/shared/ui/chat-input/chat-input-reply-banner.tsx';
import { ChatInputAttachmentStrip } from '@/shared/ui/chat-input/chat-input-attachment-strip.tsx';
import { ChatInputOverlimitBanner } from '@/shared/ui/chat-input/chat-input-overlimit-banner.tsx';
import type { ChatInputBarProps } from '@/shared/ui/chat-input/chat-input-types.ts';
import { cn } from '@/shared/utils/index';
import { LAYOUT_PAGE_SPACING } from '@/core/constants/layout';
import { getCurrentMaxMessageChars } from '@/shared/utils/text-limit';
import { useTranslation } from '@/core/i18n/index';
import { useChatInputAttachments } from '@/shared/hooks/chat-input/use-chat-input-attachments.ts';
import { useChannelTyping } from '@/shared/hooks/chat-input/use-channel-typing.ts';
import { ChatInputComposer } from '@/shared/ui/chat-input/chat-input-composer.tsx';
import { ChatInputBarDialogs } from '@/shared/ui/chat-input/chat-input-bar-dialogs.tsx';
import { TypingIndicator } from '@/shared/ui/chat-input/typing-indicator.tsx';
import { useChatBackground } from '@/shared/hooks/use-chat-background';

export function ChatInputBar(props: ChatInputBarProps) {
  const {
    activeChannel,
    activeColony,
    members = [],
    roles = [],
    currentUser,
    channelPaddingClass = 'px-4 lg:px-6',
    stagedAttachment,
    setStagedAttachment,
    stagedAttachments = [],
    setStagedAttachments,
    inputText,
    setInputText,
    onOpenGiftModal,
    onOpenSubscriptionModal,
    onScheduleMessage,
    onSubmitPoll,
    replyingTo,
    onCancelReply,
    t,
  } = props;
  const { t: tx } = useTranslation();
  const chatBackground = useChatBackground();
  const hasChatBackgroundImage = Boolean(chatBackground.imageUrl?.trim());
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [isPlusMenuOpen, setIsPlusMenuOpen] = useState(false);
  const [isPollModalOpen, setIsPollModalOpen] = useState(false);
  const [isCustomScheduleOpen, setIsCustomScheduleOpen] = useState(false);
  const [slashSelectedIndex, setSlashSelectedIndex] = useState(0);
  const [isSlashOpen, setIsSlashOpen] = useState(true);
  const [isRecordingVoice, setIsRecordingVoice] = useState(false);

  const { myTimeoutUntil } = useColonyTimeout({ activeColony, currentUser });
  const { typingUsers, notifyTyping } = useChannelTyping({
    channelId: activeChannel?.id,
    currentUserId: currentUser?.id,
  });
  const mention = useMentionAutocomplete({ inputText, setInputText, textareaRef, members, roles, t });
  const {
    isMentionOpen,
    mentionQuery,
    mentionSelectedIndex,
    setMentionSelectedIndex,
    handleSelectMention,
    handleOpenMentionDirectly,
  } = mention;

  const [, setSubscriptionTick] = useState(0);
  useEffect(() => {
    const bump = () => setSubscriptionTick((n) => n + 1);
    window.addEventListener('anticeil_subscription_changed', bump);
    return () => window.removeEventListener('anticeil_subscription_changed', bump);
  }, []);

  const maxMessageChars = getCurrentMaxMessageChars();

  const attachmentState = useChatInputAttachments({
    activeChannel,
    activeColony,
    stagedAttachment,
    setStagedAttachment,
    stagedAttachments,
    setStagedAttachments,
  });
  const {
    attachmentsList,
    isTooManyUploadsOpen,
    setIsTooManyUploadsOpen,
    editingAttachmentIdx,
    setEditingAttachmentIdx,
    editingAttachmentName,
    setEditingAttachmentName,
    removeAttachment,
    toggleSpoiler,
    saveRename,
  } = attachmentState;

  const handleOpenSubscription = () => {
    if (onOpenSubscriptionModal) {
      onOpenSubscriptionModal();
    } else if (onOpenGiftModal) {
      onOpenGiftModal();
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('anticeil_open_user_settings', { detail: { section: 'nitro' } }));
    }
  };

  // Auto-resize textarea to fit content dynamically up to 50vh max
  useEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    textarea.style.height = 'auto';
    textarea.style.height = `${textarea.scrollHeight}px`;
  }, [inputText]);

  const handleQuickSchedule = async (preset: 'tomorrow-9am' | 'tomorrow-1pm' | 'monday-9am') => {
    const d = new Date();
    if (preset === 'tomorrow-9am') {
      d.setDate(d.getDate() + 1);
      d.setHours(9, 0, 0, 0);
    } else if (preset === 'tomorrow-1pm') {
      d.setDate(d.getDate() + 1);
      d.setHours(13, 0, 0, 0);
    } else if (preset === 'monday-9am') {
      const day = d.getDay();
      const daysUntilMonday = ((1 - day + 7) % 7) || 7;
      d.setDate(d.getDate() + daysUntilMonday);
      d.setHours(9, 0, 0, 0);
    }
    await onScheduleMessage?.(d, inputText.trim());
    setIsPlusMenuOpen(false);
  };

  return (
    <div
      className={cn(
        'sticky bottom-0 z-20 shrink-0 flex flex-col gap-1.5',
        hasChatBackgroundImage ? 'bg-transparent' : 'bg-background',
        channelPaddingClass,
        LAYOUT_PAGE_SPACING.INPUT_DOCK_PADDING,
      )}
    >
      {replyingTo && (
        <ChatInputReplyBanner
          replyingTo={replyingTo}
          members={members}
          activeChannel={activeChannel}
          onCancelReply={onCancelReply}
          t={t}
          tx={tx}
        />
      )}

      <ChatInputAttachmentStrip
        attachments={attachmentsList}
        editingIndex={editingAttachmentIdx}
        editingName={editingAttachmentName}
        setEditingIndex={setEditingAttachmentIdx}
        setEditingName={setEditingAttachmentName}
        onRemove={removeAttachment}
        onToggleSpoiler={toggleSpoiler}
        onSaveRename={saveRename}
        t={t}
      />

      {/* Bot Slash Command Autocomplete */}
      {inputText.startsWith('/') && isSlashOpen && (
        <SlashCommandAutocomplete
          inputText={inputText}
          activeColony={activeColony}
          isDm={Boolean(activeChannel?.isDirectMessage || activeChannel?.category === 'DIRECT MESSAGES' || activeChannel?.id?.startsWith('dm-'))}
          onSelectCommand={(cmd) => {
            setInputText(`${cmd} `);
            textareaRef.current?.focus();
          }}
          isOpen={isSlashOpen}
          selectedIndex={slashSelectedIndex}
        />
      )}

      {/* Discord-style @Mention Autocomplete Menu */}
      {isMentionOpen && (
        <MentionAutocomplete
          isOpen={isMentionOpen}
          query={mentionQuery}
          members={members}
          roles={roles}
          selectedIndex={mentionSelectedIndex}
          onSelect={handleSelectMention}
          onHoverIndex={(idx) => setMentionSelectedIndex(idx)}
        />
      )}

      {/* Active Member Timeout Warning Strip */}
      {myTimeoutUntil && (
        <div className="mb-2 px-3 py-2 rounded-xl border border-warning/35 bg-warning/10 text-warning-text text-xs flex items-center gap-2">
          <Clock className="size-4 shrink-0 text-warning-text" />
          <span>
            {t('Anda sedang dalam timeout sementara hingga')} {new Date(myTimeoutUntil).toLocaleString('id-ID')}.
          </span>
        </div>
      )}

      <TypingIndicator
        userIds={typingUsers.map((entry) => entry.userId)}
        members={members}
        activeChannel={activeChannel}
      />

      {/* Voice Note Recorder Mode or Textarea Input Box */}
      <ChatInputComposer
        {...props}
        setInputText={(text) => {
          props.setInputText(text);
          if (text.trim()) notifyTyping();
        }}
        mention={mention}
        attachmentState={attachmentState}
        isRecordingVoice={isRecordingVoice}
        setIsRecordingVoice={setIsRecordingVoice}
        fileInputRef={fileInputRef}
        textareaRef={textareaRef}
        isPlusMenuOpen={isPlusMenuOpen}
        setIsPlusMenuOpen={setIsPlusMenuOpen}
        isSlashOpen={isSlashOpen}
        setIsSlashOpen={setIsSlashOpen}
        setSlashSelectedIndex={setSlashSelectedIndex}
        maxMessageChars={maxMessageChars}
        myTimeoutUntil={myTimeoutUntil}
        tx={tx}
        handleQuickSchedule={handleQuickSchedule}
        setIsPollModalOpen={setIsPollModalOpen}
        setIsCustomScheduleOpen={setIsCustomScheduleOpen}
        handleOpenMentionDirectly={handleOpenMentionDirectly}
      />

      {inputText.length > maxMessageChars && (
        <ChatInputOverlimitBanner
          overBy={inputText.length - maxMessageChars}
          onOpenSubscription={handleOpenSubscription}
          t={t}
        />
      )}

      <ChatInputBarDialogs
        isPollModalOpen={isPollModalOpen}
        setIsPollModalOpen={setIsPollModalOpen}
        onSubmitPoll={onSubmitPoll}
        inputText={inputText}
        isCustomScheduleOpen={isCustomScheduleOpen}
        setIsCustomScheduleOpen={setIsCustomScheduleOpen}
        onScheduleMessage={onScheduleMessage}
        isTooManyUploadsOpen={isTooManyUploadsOpen}
        setIsTooManyUploadsOpen={setIsTooManyUploadsOpen}
        t={t}
      />
    </div>
  );
}
export type { ChatInputBarProps } from '@/shared/ui/chat-input/chat-input-types.ts';
