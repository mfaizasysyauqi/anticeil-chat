import React, { useRef, useEffect, useState } from 'react';
import { Clock } from 'lucide-react';
import { SmallDialog } from '@/shared/ui/small-dialog';
import { VoiceNoteRecorder } from './voice-note-recorder';
import { SlashCommandAutocomplete } from './slash-command-autocomplete';
import { MentionAutocomplete } from './mention-autocomplete';
import { useMentionAutocomplete } from '../hooks/use-mention-autocomplete';
import { useColonyTimeout } from '../hooks/use-colony-timeout';
import { CreatePollModal } from './create-poll-modal';
import { CustomScheduleModal } from './custom-schedule-modal';
import { ChatInputReplyBanner } from './chat-input-reply-banner';
import { ChatInputAttachmentStrip } from './chat-input-attachment-strip';
import { ChatInputOverlimitBanner } from './chat-input-overlimit-banner';
import { ChatInputPlusMenu } from './chat-input-plus-menu';
import type { ChatInputBarProps } from './chat-input-types';
import { ChatInputTextarea } from './chat-input-textarea';
import { ChatInputActions } from './chat-input-actions';
import { cn } from '@/shared/utils';
import { LAYOUT_PAGE_SPACING } from '@/lib/layout-constants';
import { getCurrentMaxMessageChars } from '../utils/text-limit';
import { processFilesBatch } from '../utils/attachment';
import { useTranslation } from '@/core/i18n';

export function ChatInputBar({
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
  onSendMessage,
  onSendVoiceNote,
  onFileSelect,
  onOpenGiftModal,
  onOpenSubscriptionModal,
  onOpenCreateThreadModal,
  onScheduleMessage,
  onSubmitPoll,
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
  onSelectEmoji,
  onSendSticker,
  onSendGif,
  onOpenQuickAddEmoji,
  onOpenQuickAddSticker,
  isTemplatePopoverOpen,
  setIsTemplatePopoverOpen,
  replyingTo,
  onCancelReply,
  appsSearchQuery,
  setAppsSearchQuery,
  onLaunchActivity,
  hideGifsAndStickers = false,
  requireAuth,
  t,
}: ChatInputBarProps) {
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
  const {
    isMentionOpen,
    setIsMentionOpen,
    mentionQuery,
    mentionSelectedIndex,
    setMentionSelectedIndex,
    filteredMentionItems,
    updateMentionState,
    handleSelectMention,
    handleOpenMentionDirectly,
  } = useMentionAutocomplete({ inputText, setInputText, textareaRef, members, roles, t });

  const [, setSubscriptionTick] = useState(0);
  useEffect(() => {
    const bump = () => setSubscriptionTick((n) => n + 1);
    window.addEventListener('anticeil_subscription_changed', bump);
    return () => window.removeEventListener('anticeil_subscription_changed', bump);
  }, []);

  const maxMessageChars = getCurrentMaxMessageChars();

  const [isTooManyUploadsOpen, setIsTooManyUploadsOpen] = useState(false);
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [editingAttachmentIdx, setEditingAttachmentIdx] = useState<number | null>(null);
  const [editingAttachmentName, setEditingAttachmentName] = useState<string>('');

  const attachmentsList = stagedAttachments && stagedAttachments.length > 0
    ? stagedAttachments
    : stagedAttachment
    ? [stagedAttachment]
    : [];

  useEffect(() => {
    const handleLimitEvent = () => setIsTooManyUploadsOpen(true);
    window.addEventListener('anticeil_too_many_uploads', handleLimitEvent);
    return () => window.removeEventListener('anticeil_too_many_uploads', handleLimitEvent);
  }, []);

  const removeAttachment = (index: number) => {
    if (setStagedAttachments) {
      setStagedAttachments((prev) => prev.filter((_, i) => i !== index));
    }
    if (index === 0 && setStagedAttachment) {
      setStagedAttachment(null);
    }
    if (editingAttachmentIdx === index) {
      setEditingAttachmentIdx(null);
    }
  };

  const toggleSpoiler = (index: number) => {
    if (setStagedAttachments) {
      setStagedAttachments((prev) =>
        prev.map((item, i) => (i === index ? { ...item, isSpoiler: !item.isSpoiler } : item))
      );
    }
  };

  const saveRename = (index: number) => {
    const trimmed = editingAttachmentName.trim();
    if (trimmed && setStagedAttachments) {
      setStagedAttachments((prev) =>
        prev.map((item, i) => (i === index ? { ...item, name: trimmed } : item))
      );
    }
    setEditingAttachmentIdx(null);
  };

  const getRetentionOptions = () => {
    const isDmChannel = Boolean(
      activeChannel?.category === 'DIRECT MESSAGES' ||
        activeChannel?.id?.startsWith('dm-') ||
        activeChannel?.id?.startsWith('gdm-'),
    );
    return {
      scope: (isDmChannel || !activeColony?.id || activeColony.id === 'anticeil'
        ? 'personal'
        : 'colony') as 'personal' | 'colony',
      colonyId: activeColony?.id,
      channelId: activeChannel?.id,
    };
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    const files = e.clipboardData?.files;
    if (files && files.length > 0) {
      e.preventDefault();
      processFilesBatch(
        files,
        attachmentsList.length,
        (newAtt) => {
          if (setStagedAttachments) {
            setStagedAttachments((prev) => [...prev, newAtt]);
          } else {
            setStagedAttachment(newAtt);
          }
        },
        () => setIsTooManyUploadsOpen(true),
        { colonyBoostTier: activeColony?.boostTier || 0, retention: getRetentionOptions() }
      );
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingOver(false);
    const files = e.dataTransfer?.files;
    if (files && files.length > 0) {
      processFilesBatch(
        files,
        attachmentsList.length,
        (newAtt) => {
          if (setStagedAttachments) {
            setStagedAttachments((prev) => [...prev, newAtt]);
          } else {
            setStagedAttachment(newAtt);
          }
        },
        () => setIsTooManyUploadsOpen(true),
        { colonyBoostTier: activeColony?.boostTier || 0, retention: getRetentionOptions() }
      );
    }
  };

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
      {isRecordingVoice ? (
        <VoiceNoteRecorder
          onSendVoiceNote={(blob, duration) => {
            setIsRecordingVoice(false);
            onSendVoiceNote?.(blob, duration);
          }}
          onCancel={() => setIsRecordingVoice(false)}
        />
      ) : (
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={cn(
            'w-full min-h-[52px] max-h-[50vh] flex items-end gap-2.5 rounded-[12px] bg-muted/70 dark:bg-card border transition-all shadow-xs px-3 py-2',
            isDraggingOver
              ? 'border-primary ring-2 ring-primary/40 bg-primary/5'
              : 'border-border hover:border-foreground/30 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20'
          )}
        >
          <input
            type="file"
            multiple
            ref={fileInputRef}
            onChange={onFileSelect}
            accept="image/*,video/*,audio/*,.pdf,.doc,.docx,.txt,.csv,.json,.xlsx,.pptx,.md,.rtf,.zip,.rar,.7z"
            className="hidden"
          />

        <ChatInputPlusMenu
          open={isPlusMenuOpen}
          onOpenChange={setIsPlusMenuOpen}
          currentUser={currentUser}
          requireAuth={requireAuth}
          fileInputRef={fileInputRef}
          activeChannel={activeChannel}
          onStartVoiceNote={() => setIsRecordingVoice(true)}
          onOpenCreateThreadModal={onOpenCreateThreadModal}
          onOpenPoll={() => setIsPollModalOpen(true)}
          onOpenApps={() => setTimeout(() => setIsTemplatePopoverOpen(true), 50)}
          onOpenMention={handleOpenMentionDirectly}
          onQuickSchedule={handleQuickSchedule}
          onOpenCustomSchedule={() => setIsCustomScheduleOpen(true)}
          t={t}
        />

        <ChatInputTextarea
          textareaRef={textareaRef}
          inputText={inputText}
          setInputText={setInputText}
          maxMessageChars={maxMessageChars}
          onPaste={handlePaste}
          currentUser={currentUser}
          requireAuth={requireAuth}
          updateMentionState={updateMentionState}
          isSlashOpen={isSlashOpen}
          setIsSlashOpen={setIsSlashOpen}
          setSlashSelectedIndex={setSlashSelectedIndex}
          isMentionOpen={isMentionOpen}
          setIsMentionOpen={setIsMentionOpen}
          filteredMentionItems={filteredMentionItems}
          mentionSelectedIndex={mentionSelectedIndex}
          setMentionSelectedIndex={setMentionSelectedIndex}
          handleSelectMention={handleSelectMention}
          onSendMessage={onSendMessage}
          myTimeoutUntil={myTimeoutUntil}
          activeChannel={activeChannel}
          tx={tx}
          t={t}
        />

        {/* Right Action Icons: Negative Counter (Discord style on overlimit), Gift, GIF, Sticker, Emoji, Apps & Send */}
        <ChatInputActions
          inputText={inputText}
          maxMessageChars={maxMessageChars}
          attachmentsCount={attachmentsList.length}
          activeChannel={activeChannel}
          activeColony={activeColony}
          currentUser={currentUser}
          requireAuth={requireAuth}
          onOpenGiftModal={onOpenGiftModal}
          onSendMessage={onSendMessage}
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
          onSelectEmoji={onSelectEmoji}
          onSendSticker={onSendSticker}
          onSendGif={onSendGif}
          onOpenQuickAddEmoji={onOpenQuickAddEmoji}
          onOpenQuickAddSticker={onOpenQuickAddSticker}
          hideGifsAndStickers={hideGifsAndStickers}
          isTemplatePopoverOpen={isTemplatePopoverOpen}
          setIsTemplatePopoverOpen={setIsTemplatePopoverOpen}
          appsSearchQuery={appsSearchQuery}
          setAppsSearchQuery={setAppsSearchQuery}
          onLaunchActivity={onLaunchActivity}
          t={t}
        />
      </div>
      )}

      {inputText.length > maxMessageChars && (
        <ChatInputOverlimitBanner
          overBy={inputText.length - maxMessageChars}
          onOpenSubscription={handleOpenSubscription}
          t={t}
        />
      )}

      {/* Create Poll Dialog (Discord Style) */}
      <CreatePollModal
        open={isPollModalOpen}
        onOpenChange={setIsPollModalOpen}
        onSubmitPoll={(question, options, allowMultiple, durationHours) => {
          onSubmitPoll?.(question, options, allowMultiple, durationHours);
        }}
        onSchedulePoll={() => {
          setIsPollModalOpen(false);
          setIsCustomScheduleOpen(true);
        }}
      />

      {/* Custom Schedule Dialog (connected to calendar DB) */}
      <CustomScheduleModal
        open={isCustomScheduleOpen}
        onOpenChange={setIsCustomScheduleOpen}
        currentText={inputText}
        onSchedule={async (date, text) => {
          await onScheduleMessage?.(date, text);
        }}
      />

      {/* Discord-style Too Many Uploads Dialog (Image 1) */}
      <SmallDialog
        open={isTooManyUploadsOpen}
        onOpenChange={setIsTooManyUploadsOpen}
        onClose={() => setIsTooManyUploadsOpen(false)}
        title={t('Too many uploads!')}
        description={t('You can only upload 10 files at a time!')}
        confirmLabel={t('Got It')}
        hideCancel={true}
        variant="default"
        onConfirm={() => setIsTooManyUploadsOpen(false)}
        showCloseButton={true}
      />
    </div>
  );
}
export type { ChatInputBarProps } from './chat-input-types';
