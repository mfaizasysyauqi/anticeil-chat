import React, { useRef } from 'react';
import { VoiceNoteRecorder } from '@/shared/ui/chat-input/voice-note-recorder.tsx';
import { ChatInputPlusMenu } from '@/shared/ui/chat-input/chat-input-plus-menu.tsx';
import { ChatInputTextarea } from '@/shared/ui/chat-input/chat-input-textarea.tsx';
import { ChatInputActions } from '@/shared/ui/chat-input/chat-input-actions.tsx';
import { cn } from '@/shared/utils/index';
import type { ChatInputBarProps } from '@/shared/ui/chat-input/chat-input-types.ts';
import type { useMentionAutocomplete } from '@/shared/hooks/chat-input/use-mention-autocomplete.ts';
import type { useChatInputAttachments } from '@/shared/hooks/chat-input/use-chat-input-attachments.ts';
import { useMultilineTextareaLayout } from '@/shared/hooks/chat-input/use-multiline-textarea-layout.ts';
import { useChatBackground } from '@/shared/hooks/use-chat-background';

export interface ChatInputComposerProps extends ChatInputBarProps {
  mention: ReturnType<typeof useMentionAutocomplete>;
  attachmentState: ReturnType<typeof useChatInputAttachments>;
  isRecordingVoice: boolean;
  setIsRecordingVoice: React.Dispatch<React.SetStateAction<boolean>>;
  fileInputRef: React.RefObject<HTMLInputElement>;
  textareaRef: React.RefObject<HTMLTextAreaElement>;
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
  onLaunchAntApp,
  onShareLocation,
}: ChatInputComposerProps) {
  const chatBackground = useChatBackground();
  const hasChatBackgroundImage = Boolean(chatBackground.imageUrl?.trim());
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

  const actionsRef = useRef<HTMLDivElement>(null);
  const isMultiline = useMultilineTextareaLayout({
    textareaRef,
    actionsRef,
    text: inputText,
    fixTextareaHeight: () => {
      const textarea = textareaRef.current;
      if (!textarea) return;
      textarea.style.height = 'auto';
      textarea.style.height = `${textarea.scrollHeight}px`;
    },
  });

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
            'w-full min-h-[52px] max-h-[50vh] flex items-end gap-2.5 rounded-xl border transition-all shadow-xs px-3 py-2',
            hasChatBackgroundImage
              ? 'bg-card/60 backdrop-blur-md'
              : 'bg-muted/70 dark:bg-card',
            isMultiline && 'flex-wrap',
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
          onShareLocation={onShareLocation}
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
          isMultiline={isMultiline}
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
          actionsRef={actionsRef}
          isMultiline={isMultiline}
          isTemplatePopoverOpen={isTemplatePopoverOpen}
          setIsTemplatePopoverOpen={setIsTemplatePopoverOpen}
          appsSearchQuery={appsSearchQuery}
          setAppsSearchQuery={setAppsSearchQuery}
          onLaunchAntApp={onLaunchAntApp}
          t={t}
        />
      </div>
      )}
    </>
  );
}
