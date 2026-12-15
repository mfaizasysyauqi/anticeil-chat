import type React from 'react';
import { toast } from 'sonner';
import type { MentionOption } from '@/shared/ui/chat-input/mention-autocomplete.tsx';
import type { ColonyChannel } from '@/core/types';
import { cn } from '@/shared/utils/index';

interface ChatInputTextareaProps {
  textareaRef: React.RefObject<HTMLTextAreaElement | null>;
  inputText: string;
  setInputText: (text: string) => void;
  maxMessageChars: number;
  onPaste: (e: React.ClipboardEvent) => void;
  currentUser?: any;
  requireAuth?: (action: () => void, title?: string, desc?: string) => void;
  updateMentionState: (text: string, cursorPos?: number) => void;
  isSlashOpen: boolean;
  setIsSlashOpen: (open: boolean) => void;
  setSlashSelectedIndex: React.Dispatch<React.SetStateAction<number>>;
  isMentionOpen: boolean;
  setIsMentionOpen: (open: boolean) => void;
  filteredMentionItems: MentionOption[];
  mentionSelectedIndex: number;
  setMentionSelectedIndex: React.Dispatch<React.SetStateAction<number>>;
  handleSelectMention: (item: MentionOption) => void;
  onSendMessage: () => void;
  myTimeoutUntil: string | null;
  activeChannel: ColonyChannel | null;
  isMultiline: boolean;
  tx: (key: string, params?: Record<string, any>) => string;
  t: (key: string, params?: Record<string, any>) => string;
}

export function ChatInputTextarea({
  textareaRef,
  inputText,
  setInputText,
  maxMessageChars,
  onPaste,
  currentUser,
  requireAuth,
  updateMentionState,
  isSlashOpen,
  setIsSlashOpen,
  setSlashSelectedIndex,
  isMentionOpen,
  setIsMentionOpen,
  filteredMentionItems,
  mentionSelectedIndex,
  setMentionSelectedIndex,
  handleSelectMention,
  onSendMessage,
  myTimeoutUntil,
  activeChannel,
  isMultiline,
  tx,
  t,
}: ChatInputTextareaProps) {
  return (
    <textarea
      ref={textareaRef}
      rows={1}
      value={inputText}
      maxLength={maxMessageChars + 4000}
      onPaste={onPaste}
      onClick={(e) => {
        if (!currentUser && requireAuth) {
          requireAuth(
            () => textareaRef.current?.focus(),
            t('Kirim Pesan'),
            t('Masuk ke Anticeil untuk mengirim pesan di saluran ini.'),
          );
          return;
        }
        updateMentionState(e.currentTarget.value, e.currentTarget.selectionStart);
      }}
      onKeyUp={(e) => {
        if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) {
          updateMentionState(e.currentTarget.value, e.currentTarget.selectionStart);
        }
      }}
      onChange={(e) => {
        if (!currentUser && requireAuth) {
          requireAuth(
            () => textareaRef.current?.focus(),
            t('Kirim Pesan'),
            t('Masuk ke Anticeil untuk mengirim pesan di saluran ini.'),
          );
          return;
        }
        setInputText(e.target.value);
        if (!isSlashOpen && e.target.value.startsWith('/')) {
          setIsSlashOpen(true);
        }
        updateMentionState(e.target.value, e.target.selectionStart);
      }}
      onKeyDown={(e) => {
        if (isMentionOpen && filteredMentionItems.length > 0) {
          if (e.key === 'Escape') {
            setIsMentionOpen(false);
            return;
          }
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            setMentionSelectedIndex((prev) => (prev + 1) % filteredMentionItems.length);
            return;
          }
          if (e.key === 'ArrowUp') {
            e.preventDefault();
            setMentionSelectedIndex(
              (prev) => (prev - 1 + filteredMentionItems.length) % filteredMentionItems.length,
            );
            return;
          }
          if ((e.key === 'Enter' || e.key === 'Tab') && !e.shiftKey) {
            e.preventDefault();
            const item = filteredMentionItems[mentionSelectedIndex] || filteredMentionItems[0];
            if (item) {
              handleSelectMention(item);
            }
            return;
          }
        }

        if (inputText.startsWith('/') && isSlashOpen) {
          if (e.key === 'Escape') {
            setIsSlashOpen(false);
            return;
          }
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            setSlashSelectedIndex((prev) => prev + 1);
            return;
          }
          if (e.key === 'ArrowUp') {
            e.preventDefault();
            setSlashSelectedIndex((prev) => Math.max(0, prev - 1));
            return;
          }
        }
        if (e.key === 'Enter' && !e.shiftKey) {
          if ((e.nativeEvent as any).isComposing) return;
          e.preventDefault();
          if (!currentUser && requireAuth) {
            requireAuth(
              () => onSendMessage(),
              t('Kirim Pesan'),
              t('Masuk ke Anticeil untuk mengirim pesan di saluran ini.'),
            );
            return;
          }
          if (inputText.length > maxMessageChars) {
            toast.error(
              t('Pesan melebihi batas karakter! Upgrade ke Anticeil Pollen / Nectar / Royal untuk mengirim hingga 4.000 karakter.'),
            );
            return;
          }
          onSendMessage();
        }
      }}
      disabled={!activeChannel || Boolean(myTimeoutUntil)}
      placeholder={
        myTimeoutUntil
          ? t('Anda sedang dibisukan sementara (timeout)...')
          : !currentUser
            ? t('Masuk ke akun Anda untuk mengirim pesan di sini...')
            : activeChannel
              ? activeChannel.category === 'DIRECT MESSAGES' || activeChannel.isDirectMessage
                ? tx('Message @{{name}}', { name: activeChannel.name })
                : tx('Message #{{name}}', { name: activeChannel.name })
              : t('Pilih atau buat channel terlebih dahulu...')
      }
      className={cn(
        "border-0 outline-none focus:outline-none focus:ring-0 text-sm px-1 py-1.5 bg-transparent placeholder:text-muted-foreground/90 text-foreground font-medium disabled:opacity-50 resize-none min-h-[32px] max-h-[calc(50vh-2rem)] overflow-y-auto custom-scrollbar leading-relaxed",
        isMultiline ? "order-first basis-full max-h-[calc(50vh-60px)]" : "flex-1",
      )}
    />
  );
}

export type { ChatInputTextareaProps };
