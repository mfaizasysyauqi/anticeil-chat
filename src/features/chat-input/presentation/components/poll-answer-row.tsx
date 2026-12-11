import React from 'react';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/shared/ui/popover';
import { Smile, Trash2 } from 'lucide-react';
import { useTranslation } from '@/core/i18n/index';
import type { PollAnswerDraft } from '@/features/chat-input/presentation/components/poll-types';

const COMMON_EMOJIS = ['👍', '👎', '❤️', '🔥', '🎉', '😂', '✨', '🚀', '💡', '🍕', '☕', '✅', '❌', '💯', '🤔', '👀', '🎮', '🎵'];

export interface PollAnswerRowProps {
  ans: PollAnswerDraft;
  index: number;
  answersLength: number;
  activeEmojiIndex: number | null;
  setActiveEmojiIndex: React.Dispatch<React.SetStateAction<number | null>>;
  onSelectEmoji: (index: number, emoji: string) => void;
  onClearEmoji: (index: number, e: React.MouseEvent) => void;
  onTextChange: (index: number, val: string) => void;
  onRemoveAnswer: (index: number) => void;
}

export function PollAnswerRow({
  ans,
  index: i,
  answersLength,
  activeEmojiIndex,
  setActiveEmojiIndex,
  onSelectEmoji,
  onClearEmoji,
  onTextChange,
  onRemoveAnswer,
}: PollAnswerRowProps) {
  const { t } = useTranslation();

  return (
    <div
      className="flex items-center gap-2 bg-background border border-border rounded-lg px-2.5 py-1.5 focus-within:border-primary focus-within:ring-1 focus-within:ring-primary transition-all"
    >
      {/* Emoji Picker Popover */}
      <Popover
        open={activeEmojiIndex === i}
        onOpenChange={(isOpen) => setActiveEmojiIndex(isOpen ? i : null)}
      >
        <PopoverTrigger asChild>
          <button
            type="button"
            className="w-6 h-6 rounded flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors shrink-0 cursor-pointer"
            title={t('Pilih Emoji')}
          >
            {ans.emoji ? (
              <span className="text-base leading-none">{ans.emoji}</span>
            ) : (
              <Smile className="w-4 h-4 opacity-70 hover:opacity-100" />
            )}
          </button>
        </PopoverTrigger>
        <PopoverContent
          side="bottom"
          align="start"
          className="w-56 p-2 bg-popover border border-border text-popover-foreground rounded-xl shadow-xl z-50"
        >
          <div className="text-xss font-bold text-muted-foreground uppercase px-1 mb-1.5">
            {t('Pilih Emoji')}
          </div>
          <div className="grid grid-cols-6 gap-1">
            {COMMON_EMOJIS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => onSelectEmoji(i, emoji)}
                className="w-7 h-7 rounded hover:bg-muted flex items-center justify-center text-base cursor-pointer transition-colors"
              >
                {emoji}
              </button>
            ))}
          </div>
          {ans.emoji && (
            <button
              type="button"
              onClick={(e) => onClearEmoji(i, e)}
              className="mt-2 w-full text-center text-2xs text-destructive hover:underline pt-1 border-t border-border cursor-pointer"
            >
              {t('Hapus Emoji')}
            </button>
          )}
        </PopoverContent>
      </Popover>

      {/* Answer Text Input */}
      <input
        type="text"
        value={ans.text}
        onChange={(e) => onTextChange(i, e.target.value)}
        placeholder={t('Type your answer')}
        maxLength={55}
        className="flex-1 bg-transparent border-0 outline-none p-0 text-xs text-foreground placeholder:text-muted-foreground/70"
      />

      {/* Remove Option Button */}
      {answersLength > 2 && (
        <button
          type="button"
          onClick={() => onRemoveAnswer(i)}
          className="p-1 text-muted-foreground hover:text-destructive hover:bg-muted rounded transition-colors cursor-pointer shrink-0"
          title={t('Hapus opsi')}
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
}
