import React from 'react';
import {
  Archive,
  ArchiveRestore,
  Bell,
  BellOff,
  Check,
  Eraser,
  Heart,
  ListPlus,
  LogOut,
  Mail,
  MailOpen,
  MoreVertical,
  Pin,
  PinOff,
  Plus,
  ShieldBan,
  UserMinus,
} from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useTranslation } from '@/core/i18n';
import {
  formatMuteLabel,
  isItemMuted,
  type ChatPrefs,
  type ChatPrefsAction,
  type MuteDuration,
} from '@/features/chat/api/chat-prefs-api';
import { cn } from '@/lib/utils';

export interface ChatItemContextMenuProps {
  targetId: string;
  kind: 'friend' | 'colony';
  prefs: ChatPrefs;
  isPinned?: boolean;
  onAction: (targetId: string, action: ChatPrefsAction, duration?: MuteDuration) => void;
  onTogglePin?: () => void;
  onToggleListItem: (listId: string, targetId: string) => void;
  onOpenNewList: (targetId: string) => void;
  onBlock?: () => void;
  onClearChat?: () => void;
  onRemoveOrExit?: () => void;
  triggerClassName?: string;
}

export function ChatItemContextMenu({
  targetId,
  kind,
  prefs,
  isPinned = false,
  onAction,
  onTogglePin,
  onToggleListItem,
  onOpenNewList,
  onBlock,
  onClearChat,
  onRemoveOrExit,
  triggerClassName,
}: ChatItemContextMenuProps) {
  const { t } = useTranslation();

  const isArchived = prefs.archivedIds.includes(targetId);
  const isFavourite = prefs.favouriteIds.includes(targetId);
  const isUnread = prefs.unreadIds.includes(targetId);
  const mutedEntry = isItemMuted(prefs, targetId);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          onClick={(e) => e.stopPropagation()}
          className={cn(
            'size-9 rounded-full bg-card hover:bg-muted hover:text-foreground text-muted-foreground border border-border/50 flex items-center justify-center transition-colors cursor-pointer',
            triggerClassName,
          )}
          title={t('Lainnya')}
        >
          <MoreVertical className="w-4 h-4" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        onClick={(e) => e.stopPropagation()}
        className="w-56 bg-popover border-border z-[160] p-1"
      >
        {/* 1. Archive */}
        <DropdownMenuItem
          onClick={() => onAction(targetId, isArchived ? 'unarchive' : 'archive')}
          className="text-xs cursor-pointer gap-2.5 py-2"
        >
          {isArchived ? <ArchiveRestore className="w-4 h-4" /> : <Archive className="w-4 h-4" />}
          <span>{isArchived ? t('Keluarkan dari Arsip') : t('Arsipkan')}</span>
        </DropdownMenuItem>

        {/* 2. Mute notifications (8h / 1w / Always) or Unmute */}
        {mutedEntry ? (
          <DropdownMenuItem
            onClick={() => onAction(targetId, 'unmute')}
            className="text-xs cursor-pointer gap-2.5 py-2"
          >
            <Bell className="w-4 h-4 shrink-0" />
            <div className="flex flex-col min-w-0">
              <span>{t('Bunyikan Notifikasi')}</span>
              <span className="text-[10px] text-muted-foreground">
                {formatMuteLabel(mutedEntry, t)}
              </span>
            </div>
          </DropdownMenuItem>
        ) : (
          <DropdownMenuSub>
            <DropdownMenuSubTrigger className="text-xs cursor-pointer gap-2.5 py-2">
              <BellOff className="w-4 h-4" />
              <span>{t('Bisukan Notifikasi')}</span>
            </DropdownMenuSubTrigger>
            <DropdownMenuSubContent className="w-40 bg-popover border-border z-[170] p-1">
              <DropdownMenuItem
                onClick={() => onAction(targetId, 'mute', '8h')}
                className="text-xs cursor-pointer py-2"
              >
                {t('8 jam')}
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => onAction(targetId, 'mute', '1w')}
                className="text-xs cursor-pointer py-2"
              >
                {t('1 minggu')}
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => onAction(targetId, 'mute', 'always')}
                className="text-xs cursor-pointer py-2"
              >
                {t('Selamanya')}
              </DropdownMenuItem>
            </DropdownMenuSubContent>
          </DropdownMenuSub>
        )}

        {/* 3. Pin / Unpin */}
        {onTogglePin && (
          <DropdownMenuItem
            onClick={onTogglePin}
            className="text-xs cursor-pointer gap-2.5 py-2"
          >
            {isPinned ? <PinOff className="w-4 h-4" /> : <Pin className="w-4 h-4" />}
            <span>{isPinned ? t('Lepas Pin') : t('Sematkan (Pin)')}</span>
          </DropdownMenuItem>
        )}

        {/* 4. Mark as unread / read */}
        <DropdownMenuItem
          onClick={() => onAction(targetId, isUnread ? 'mark_read' : 'mark_unread')}
          className="text-xs cursor-pointer gap-2.5 py-2"
        >
          {isUnread ? <MailOpen className="w-4 h-4" /> : <Mail className="w-4 h-4" />}
          <span>{isUnread ? t('Tandai sudah dibaca') : t('Tandai belum dibaca')}</span>
        </DropdownMenuItem>

        {/* 5. Add to favourites */}
        <DropdownMenuItem
          onClick={() => onAction(targetId, isFavourite ? 'unfavourite' : 'favourite')}
          className="text-xs cursor-pointer gap-2.5 py-2"
        >
          <Heart className={cn('w-4 h-4', isFavourite && 'fill-accent-pink text-accent-pink-text')} />
          <span>{isFavourite ? t('Hapus dari Favorit') : t('Tambah ke Favorit')}</span>
        </DropdownMenuItem>

        {/* 6. Add to list -> Existing Lists + New List */}
        <DropdownMenuSub>
          <DropdownMenuSubTrigger className="text-xs cursor-pointer gap-2.5 py-2">
            <ListPlus className="w-4 h-4" />
            <span>{t('Tambahkan ke list')}</span>
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent className="w-48 bg-popover border-border z-[170] p-1">
            {prefs.lists.map((list) => {
              const inList = list.itemIds.includes(targetId);
              return (
                <DropdownMenuItem
                  key={list.id}
                  onClick={() => onToggleListItem(list.id, targetId)}
                  className="text-xs cursor-pointer justify-between py-2"
                >
                  <span className="truncate">{list.name}</span>
                  {inList && <Check className="w-3.5 h-3.5 text-primary shrink-0" />}
                </DropdownMenuItem>
              );
            })}
            {prefs.lists.length > 0 && <DropdownMenuSeparator />}
            <DropdownMenuItem
              onClick={() => onOpenNewList(targetId)}
              className="text-xs cursor-pointer gap-2 py-2 font-semibold text-primary focus:text-primary"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t('New list')}</span>
            </DropdownMenuItem>
          </DropdownMenuSubContent>
        </DropdownMenuSub>

        {(onBlock || onClearChat || onRemoveOrExit) && <DropdownMenuSeparator />}

        {/* 7. Block (friends) */}
        {onBlock && (
          <DropdownMenuItem
            onClick={onBlock}
            className="text-xs cursor-pointer gap-2.5 py-2 text-destructive focus:text-destructive"
          >
            <ShieldBan className="w-4 h-4" />
            <span>{t('Blokir')}</span>
          </DropdownMenuItem>
        )}

        {/* 8. Clear chat */}
        {onClearChat && (
          <DropdownMenuItem
            onClick={onClearChat}
            className="text-xs cursor-pointer gap-2.5 py-2"
          >
            <Eraser className="w-4 h-4" />
            <span>{t('Bersihkan chat')}</span>
          </DropdownMenuItem>
        )}

        {/* 9. Remove Friend / Exit Colony */}
        {onRemoveOrExit && (
          <DropdownMenuItem
            onClick={onRemoveOrExit}
            className="text-xs cursor-pointer gap-2.5 py-2 text-destructive focus:text-destructive"
          >
            {kind === 'colony' ? <LogOut className="w-4 h-4" /> : <UserMinus className="w-4 h-4" />}
            <span>{kind === 'colony' ? t('Keluar Colony') : t('Hapus Teman')}</span>
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
