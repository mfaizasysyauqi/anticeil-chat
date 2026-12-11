import { EyeOff, Flag, Languages, MessageSquare, Pencil, Pin, Reply, Trash2 } from 'lucide-react';
import { Separator } from '@/shared/ui/separator';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from '@/shared/ui/dropdown-menu';
import { cn } from '@/shared/utils/index';
import { isTriviallyUntranslatableText } from '@/features/chat/services/translation-service';
import type { MessageTranslationViewState } from '@/features/chat/presentation/hooks/use-chat-translations';
import type { ColonyMessage } from '@/features/chat/domain/entities/chat-types';

type Translate = (key: string, params?: Record<string, any>) => string;

export interface MessageActionBarProps {
  msg: ColonyMessage;
  t: Translate;
  isOwnMessage: boolean;
  isDeleteMenuOpen: boolean;
  setIsDeleteMenuOpen: (open: boolean) => void;
  onToggleReaction: (id: string, emoji: string, opts?: { isSuper?: boolean }) => void;
  onReply?: (msg: ColonyMessage) => void;
  onEditMessage?: (msgId: string, content: string) => void;
  currentPoll?: unknown;
  activityAtt?: unknown;
  onStartEdit: (content: string) => void;
  onTogglePin: (id: string) => void;
  onTranslateMessage?: (msg: ColonyMessage) => void;
  isTranslating?: boolean;
  translationEntry?: MessageTranslationViewState;
  onStartThread: (name: string, content: string) => void;
  onReport: (reason: string) => void;
  currentUser?: { role?: string } | null;
  onDeleteMessage: (id: string, scope?: 'me' | 'everyone') => void;
}

export function MessageActionBar({
  msg,
  t,
  isOwnMessage,
  isDeleteMenuOpen,
  setIsDeleteMenuOpen,
  onToggleReaction,
  onReply,
  onEditMessage,
  currentPoll,
  activityAtt,
  onStartEdit,
  onTogglePin,
  onTranslateMessage,
  isTranslating,
  translationEntry,
  onStartThread,
  onReport,
  currentUser,
  onDeleteMessage,
}: MessageActionBarProps) {
  return (
    <div
      className={cn(
        'absolute right-3 -top-3.5 items-center bg-background border border-border/80 shadow-md rounded-md p-0.5 gap-0.5 z-10',
        isDeleteMenuOpen ? 'flex' : 'hidden group-hover:flex',
      )}
    >
      <button
        onClick={() => onToggleReaction(msg.id, '🔥', { isSuper: true })}
        className="px-1.5 py-1 hover:bg-primary/15 text-primary rounded text-xs font-bold transition-colors cursor-pointer"
        title={t('Super Reaction (Pollen+)')}
      >
        ⚡🔥
      </button>
      <button
        onClick={() => onToggleReaction(msg.id, '👍')}
        className="p-1 hover:bg-muted rounded text-xs transition-colors"
        title={t('Like')}
      >
        👍
      </button>
      <button
        onClick={() => onToggleReaction(msg.id, '❤️')}
        className="p-1 hover:bg-muted rounded text-xs transition-colors"
        title={t('Love')}
      >
        ❤️
      </button>
      <button
        onClick={() => onToggleReaction(msg.id, '🔥')}
        className="p-1 hover:bg-muted rounded text-xs transition-colors"
        title={t('Fire')}
      >
        🔥
      </button>
      <button
        onClick={() => onToggleReaction(msg.id, '🎉')}
        className="p-1 hover:bg-muted rounded text-xs transition-colors"
        title={t('Party')}
      >
        🎉
      </button>

      <Separator orientation="vertical" className="h-4 mx-0.5" />

      {onReply && (
        <button
          onClick={() => onReply(msg)}
          className="p-1 hover:bg-muted text-muted-foreground hover:text-foreground rounded transition-colors"
          title={t('Balas Pesan (Reply)')}
        >
          <Reply className="w-3.5 h-3.5" />
        </button>
      )}

      {isOwnMessage && onEditMessage && !currentPoll && !activityAtt && (
        <button
          type="button"
          onClick={() => onStartEdit(msg.content)}
          className="p-1 hover:bg-muted text-muted-foreground hover:text-foreground rounded transition-colors cursor-pointer"
          title={t('Edit Pesan')}
        >
          <Pencil className="w-3.5 h-3.5" />
        </button>
      )}

      <button
        onClick={() => onTogglePin(msg.id)}
        className={cn(
          'p-1 rounded text-xs transition-colors',
          msg.isPinned
            ? 'text-primary bg-primary/10 hover:bg-primary/20'
            : 'text-muted-foreground hover:bg-muted hover:text-foreground'
        )}
        title={msg.isPinned ? t('Lepas Sematan (Unpin)') : t('Sematkan Pesan (Pin)')}
      >
        <Pin className="w-3.5 h-3.5" />
      </button>

      {onTranslateMessage && msg.content && !isTriviallyUntranslatableText(msg.content) && (
        <button
          type="button"
          disabled={isTranslating}
          onClick={() => onTranslateMessage(msg)}
          className={cn(
            'p-1 rounded transition-colors cursor-pointer',
            translationEntry?.visible
              ? 'text-primary bg-primary/10 hover:bg-primary/20'
              : 'text-muted-foreground hover:bg-muted hover:text-foreground',
          )}
          title={
            translationEntry?.visible
              ? t('Sembunyikan Terjemahan')
              : t('Lihat Terjemahan')
          }
        >
          <Languages className="w-3.5 h-3.5" />
        </button>
      )}

      <button
        onClick={() =>
          onStartThread(
            t('Diskusi: {{preview}}', { preview: msg.content.slice(0, 30) }),
            msg.content,
          )
        }
        className="p-1 hover:bg-muted text-muted-foreground hover:text-foreground rounded transition-colors"
        title={t('Mulai Thread Baru')}
      >
        <MessageSquare className="w-3.5 h-3.5" />
      </button>

      {!isOwnMessage && msg.senderRole !== 'system' && (
        <button
          type="button"
          onClick={() => onReport(t('Spam atau penipuan / phishing'))}
          className="p-1 hover:bg-warning/10 text-muted-foreground hover:text-warning-text rounded transition-colors cursor-pointer"
          title={t('Laporkan Pesan')}
        >
          <Flag className="w-3.5 h-3.5" />
        </button>
      )}

      <Separator orientation="vertical" className="h-4 mx-0.5" />

      <DropdownMenu open={isDeleteMenuOpen} onOpenChange={setIsDeleteMenuOpen}>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            className="p-1 hover:bg-destructive/10 text-muted-foreground hover:text-destructive-text rounded transition-colors cursor-pointer"
            title={t('Hapus Pesan')}
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          <DropdownMenuItem
            onClick={() => onDeleteMessage(msg.id, 'me')}
            className="gap-2 text-xs cursor-pointer"
          >
            <EyeOff className="w-3.5 h-3.5" />
            <span>{t('Hapus untuk saya')}</span>
          </DropdownMenuItem>
          {(isOwnMessage ||
            currentUser?.role === 'owner' ||
            currentUser?.role === 'admin') && (
            <DropdownMenuItem
              onClick={() => onDeleteMessage(msg.id, 'everyone')}
              className="gap-2 text-xs text-destructive-text focus:text-destructive-text focus:bg-destructive/10 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{t('Hapus untuk semua orang')}</span>
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
