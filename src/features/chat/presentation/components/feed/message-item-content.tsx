import React from 'react';
import { Languages, Loader2, ShieldAlert } from 'lucide-react';
import { isTriviallyUntranslatableText } from '@/features/chat/services/translation-service';
import type { MessageTranslationViewState } from '@/features/chat/presentation/hooks/use-chat-translations';
import { DecryptedMessageText } from '@/features/chat/utils/format-message';
import type { ColonyMessage, DiscordPollData } from '@/features/chat/domain/entities/chat-types';

type Translator = (key: string, params?: Record<string, any>) => string;

export function MessageEditBox({
  msg,
  editDraft,
  setEditDraft,
  setIsEditing,
  onEditMessage,
  t,
}: {
  msg: ColonyMessage;
  editDraft: string;
  setEditDraft: React.Dispatch<React.SetStateAction<string>>;
  setIsEditing: (value: boolean) => void;
  onEditMessage?: (messageId: string, newContent: string) => void;
  t: Translator;
}) {
  return (
    <div className="mt-1 space-y-1.5">
      <textarea
        value={editDraft}
        onChange={(e) => setEditDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.preventDefault();
            setIsEditing(false);
            setEditDraft(msg.content);
          } else if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            const trimmed = editDraft.trim();
            if (trimmed && trimmed !== msg.content) {
              onEditMessage?.(msg.id, trimmed);
            }
            setIsEditing(false);
          }
        }}
        rows={Math.min(6, Math.max(1, editDraft.split('\n').length))}
        autoFocus
        className="w-full rounded-md bg-muted/60 border border-border px-2.5 py-1.5 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary resize-none"
      />
      <div className="flex items-center justify-between text-xss text-muted-foreground">
        <span>{t('escape untuk batal • enter untuk simpan')}</span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setIsEditing(false);
              setEditDraft(msg.content);
            }}
            className="hover:text-foreground transition-colors cursor-pointer"
          >
            {t('Batal')}
          </button>
          <button
            type="button"
            onClick={() => {
              const trimmed = editDraft.trim();
              if (trimmed && trimmed !== msg.content) {
                onEditMessage?.(msg.id, trimmed);
              }
              setIsEditing(false);
            }}
            className="text-primary font-medium hover:underline cursor-pointer"
          >
            {t('Simpan')}
          </button>
        </div>
      </div>
    </div>
  );
}

export function MessageContentBlock({
  msg,
  isEditing,
  editDraft,
  setEditDraft,
  setIsEditing,
  onEditMessage,
  currentPoll,
  safeDmTextWarning,
  revealSafeDmText,
  setRevealSafeDmText,
  onTranslateMessage,
  isTranslating,
  translationEntry,
  onHideTranslation,
  isOwnMessage,
  activeColony,
  t,
}: {
  msg: ColonyMessage;
  isEditing: boolean;
  editDraft: string;
  setEditDraft: React.Dispatch<React.SetStateAction<string>>;
  setIsEditing: (value: boolean) => void;
  onEditMessage?: (messageId: string, newContent: string) => void;
  currentPoll: DiscordPollData | null;
  safeDmTextWarning: 'explicit' | 'suspicious' | null;
  revealSafeDmText: boolean;
  setRevealSafeDmText: (value: boolean) => void;
  onTranslateMessage?: (msg: ColonyMessage) => void;
  isTranslating: boolean;
  translationEntry?: MessageTranslationViewState;
  onHideTranslation?: (messageId: string) => void;
  isOwnMessage: boolean;
  activeColony?: any;
  t: Translator;
}) {
  if (isEditing) {
    return (
      <MessageEditBox
        msg={msg}
        editDraft={editDraft}
        setEditDraft={setEditDraft}
        setIsEditing={setIsEditing}
        onEditMessage={onEditMessage}
        t={t}
      />
    );
  }
  if (!msg.content || (currentPoll && msg.content.includes('POLL:'))) return null;
  if (safeDmTextWarning && !revealSafeDmText) {
    return (
      <div className="my-1 flex items-center justify-between gap-3 px-3 py-2 rounded-lg border border-warning/30 bg-warning/10 text-xs text-warning-text">
        <span className="flex items-center gap-2 min-w-0">
          <ShieldAlert className="w-3.5 h-3.5 text-warning-text shrink-0" />
          <span className="truncate">
            {safeDmTextWarning === 'suspicious'
              ? t('Tautan atau pesan mencurigakan disembunyikan oleh Safe DM.')
              : t('Konten DM sensitif disembunyikan oleh Safe DM.')}
          </span>
        </span>
        <button
          type="button"
          onClick={() => setRevealSafeDmText(true)}
          className="shrink-0 text-2xs font-semibold text-warning-text hover:underline cursor-pointer"
        >
          {t('Tampilkan')}
        </button>
      </div>
    );
  }
  return (
    <div className="text-xs leading-relaxed text-foreground/90 break-words">
      <DecryptedMessageText
        content={msg.content}
        channelId={msg.channelId}
        warnUnverifiedLinks={Boolean(
          activeColony &&
            activeColony.id !== 'anticeil' &&
            activeColony.safetySettings?.dmSpamProtection?.warnUnverifiedLinks !== false,
        )}
      />
      {msg.editedAt && (
        <span className="ml-1.5 text-xss text-muted-foreground/70 select-none">
          ({t('diedit')})
        </span>
      )}
      {onTranslateMessage &&
        !isOwnMessage &&
        msg.senderRole !== 'system' &&
        !translationEntry?.visible &&
        !isTriviallyUntranslatableText(msg.content) && (
          <button
            type="button"
            disabled={isTranslating}
            onClick={() => onTranslateMessage(msg)}
            className="ml-2 inline-flex items-center gap-1 text-xss text-muted-foreground/80 hover:text-primary transition-colors cursor-pointer select-none"
          >
            {isTranslating ? (
              <Loader2 className="w-2.5 h-2.5 animate-spin" />
            ) : (
              <Languages className="w-2.5 h-2.5" />
            )}
            <span>{isTranslating ? t('Menerjemahkan...') : t('Lihat Terjemahan')}</span>
          </button>
        )}
      {translationEntry?.visible && (
        <div className="mt-1.5 pl-2.5 border-l-2 border-primary/50 bg-primary/[0.04] rounded-r-md py-1 pr-2 space-y-0.5">
          <p className="text-xs text-foreground/90 leading-relaxed break-words">
            {translationEntry.sameLanguage
              ? t('Teks sudah dalam bahasa target.')
              : translationEntry.translatedText}
          </p>
          <div className="flex items-center gap-2 text-xss text-muted-foreground select-none">
            <span className="flex items-center gap-1">
              <Languages className="w-2.5 h-2.5 text-primary" />
              <span>
                {t('Terjemahan ({{lang}})', {
                  lang: translationEntry.targetLang.toUpperCase(),
                })}
              </span>
            </span>
            <span>•</span>
            <button
              type="button"
              onClick={() => onHideTranslation?.(msg.id)}
              className="hover:text-foreground hover:underline cursor-pointer"
            >
              {t('Sembunyikan')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
