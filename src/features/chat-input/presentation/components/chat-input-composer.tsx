import React from 'react';
import { VoiceNoteRecorder } from '@/features/chat-input/presentation/components/voice-note-recorder';
import { ChatInputPlusMenu } from '@/features/chat-input/presentation/components/chat-input-plus-menu';
import { ChatInputTextarea } from '@/features/chat-input/presentation/components/chat-input-textarea';
import { ChatInputActions } from '@/features/chat-input/presentation/components/chat-input-actions';
import { cn } from '@/shared/utils/index';
import type { ChatInputBarProps } from '@/features/chat-input/presentation/components/chat-input-types';
import type { useMentionAutocomplete } from '@/features/chat-input/presentation/hooks/use-mention-autocomplete';
import type { useChatInputAttachments } from '@/features/chat-input/presentation/hooks/use-chat-input-attachments';

export interface ChatInputComposerProps extends ChatInputBarProps {
  mention: ReturnType<typeof useMentionAutocomplete>;
  attachmentState: ReturnType<typeof useChatInputAttachments>;
  isRecordingVoice: boolean;
  setIsRecordingVoice: React.Dispatch<React.SetStateAction<boolean>>;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  textareaRef: React.RefObject<HTMLTextAreaElement | null>;
  isPlusMenuOpen: boolean;
  setIsPlusMenuOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isSlashOpen: boolean;
  setIsSlashOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setSlashSelectedIndex: React.Dispatch<React.SetStateAction<number>>;
  maxMessageChars: number;
  myTimeoutUntil: string | null;
  tx: (key: string, params?: Record<string, any>) => string;
  handleQuickSchedule: (preset: 'tomorrow-9am' | 'tomorrow-1pm' | 'monday-9am') => Promise<void>;
  setIsPollModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setIsCustomScheduleOpen: React.Dispatch<React.SetStateAction<boolean>>;
  handleOpenMentionDirectly: () => void;
}

export function ChatInputComposer({
  mention,
  attachmentState,
  isRecordingVoice,
  setIsRecordingVoice,
  onSendVoiceNote,
  fileInputRef,
  onFileSelect,
  isPlusMenuOpen,
  setIsPlusMenuOpen,
  currentUser,
  requireAuth,
  activeChannel,
  activeColony,
  onOpenCreateThreadModal,
  setIsPollModalOpen,
  setIsTemplatePopoverOpen,
  handleOpenMentionDirectly,
  handleQuickSchedule,
  setIsCustomScheduleOpen,
  t,
  textareaRef,
  inputText,
  setInputText,
  maxMessageChars,
  isSlashOpen,
  setIsSlashOpen,
  setSlashSelectedIndex,
  onSendMessage,
  myTimeoutUntil,
  tx,
  onOpenGiftModal,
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
  hideGifsAndStickers = false,
  isTemplatePopoverOpen,
  appsSearchQuery,
  setAppsSearchQuery,
  onLaunchActivity,
}: ChatInputComposerProps) {
  const {
    isMentionOpen,
    setIsMentionOpen,
    mentionSelectedIndex,
    setMentionSelectedIndex,
    filteredMentionItems,
    updateMentionState,
    handleSelectMention,
  } = mention;
  const {
    attachmentsList,
    isDraggingOver,
    handlePaste,
    handleDragOver,
    handleDragLeave,
    handleDrop,
  } = attachmentState;

  return (
    <>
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
    </>
  );
}
