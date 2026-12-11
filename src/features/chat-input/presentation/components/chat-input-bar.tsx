import { useRef, useEffect, useState } from 'react';
import { Clock } from 'lucide-react';
import { SlashCommandAutocomplete } from '@/features/chat-input/presentation/components/slash-command-autocomplete';
import { MentionAutocomplete } from '@/features/chat-input/presentation/components/mention-autocomplete';
import { useMentionAutocomplete } from '@/features/chat-input/presentation/hooks/use-mention-autocomplete';
import { useColonyTimeout } from '@/features/chat-input/presentation/hooks/use-colony-timeout';
import { ChatInputReplyBanner } from '@/features/chat-input/presentation/components/chat-input-reply-banner';
import { ChatInputAttachmentStrip } from '@/features/chat-input/presentation/components/chat-input-attachment-strip';
import { ChatInputOverlimitBanner } from '@/features/chat-input/presentation/components/chat-input-overlimit-banner';
import type { ChatInputBarProps } from '@/features/chat-input/presentation/components/chat-input-types';
import { cn } from '@/shared/utils/index';
import { LAYOUT_PAGE_SPACING } from '@/core/constants/layout';
import { getCurrentMaxMessageChars } from '@/features/chat-input/utils/text-limit';
import { useTranslation } from '@/core/i18n/index';
import { useChatInputAttachments } from '@/features/chat-input/presentation/hooks/use-chat-input-attachments';
import { ChatInputComposer } from '@/features/chat-input/presentation/components/chat-input-composer';
import { ChatInputBarDialogs } from '@/features/chat-input/presentation/components/chat-input-bar-dialogs';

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
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [isPlusMenuOpen, setIsPlusMenuOpen] = useState(false);
  const [isPollModalOpen, setIsPollModalOpen] = useState(false);
  const [isCustomScheduleOpen, setIsCustomScheduleOpen] = useState(false);
  const [slashSelectedIndex, setSlashSelectedIndex] = useState(0);
  const [isSlashOpen, setIsSlashOpen] = useState(true);
  const [isRecordingVoice, setIsRecordingVoice] = useState(false);

  const { myTimeoutUntil } = useColonyTimeout({ activeColony, currentUser });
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
        'sticky bottom-0 z-20 shrink-0 bg-background flex flex-col gap-1.5',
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
          <Clock className="w-4 h-4 shrink-0 text-warning-text" />
          <span>
            {t('Anda sedang dalam timeout sementara hingga')} {new Date(myTimeoutUntil).toLocaleString('id-ID')}.
          </span>
        </div>
      )}

      {/* Voice Note Recorder Mode or Textarea Input Box */}
      <ChatInputComposer
        {...props}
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
export type { ChatInputBarProps } from '@/features/chat-input/presentation/components/chat-input-types';
