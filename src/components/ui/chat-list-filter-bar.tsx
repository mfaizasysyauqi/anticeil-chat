import React from 'react';
import { X, Plus } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useTranslation } from '@/core/i18n';
import type { ChatList } from '@/features/chat/api/chat-prefs-api';

export type ChatListFilter = 'all' | 'unread' | 'favourites' | 'archived' | 'blocked' | string;

export interface ChatListFilterBarProps {
  activeFilter: ChatListFilter;
  onSelectFilter: (filter: ChatListFilter) => void;
  unreadCount?: number;
  favouritesCount?: number;
  archivedCount?: number;
  blockedCount?: number;
  showBlockedFilter?: boolean;
  lists: ChatList[];
  itemCountsByList?: Record<string, number>;
  onDeleteList?: (listId: string) => void;
  onOpenNewList?: () => void;
  className?: string;
}

export function ChatListFilterBar({
  activeFilter,
  onSelectFilter,
  unreadCount = 0,
  favouritesCount = 0,
  archivedCount = 0,
  blockedCount = 0,
  showBlockedFilter = false,
  lists,
  itemCountsByList = {},
  onDeleteList,
  onOpenNewList,
  className,
}: ChatListFilterBarProps) {
  const { t } = useTranslation();

  const pillClass = (active: boolean) =>
    cn(
      'h-7 px-3 rounded-full text-xs font-semibold border transition-colors cursor-pointer inline-flex items-center gap-1.5 shrink-0',
      active
        ? 'bg-primary/15 text-primary border-primary/40'
        : 'bg-muted/40 text-muted-foreground border-border hover:bg-muted hover:text-foreground',
    );

  return (
    <div
      className={cn(
        'flex items-center gap-1.5 overflow-x-auto scrollbar-none py-2 border-b border-border/60 shrink-0',
        className,
      )}
    >
      <button
        type="button"
        onClick={() => onSelectFilter('all')}
        className={pillClass(activeFilter === 'all')}
      >
        <span>{t('Semua')}</span>
      </button>

      <button
        type="button"
        onClick={() => onSelectFilter('unread')}
        className={pillClass(activeFilter === 'unread')}
      >
        <span>{t('Belum Dibaca')}</span>
        {unreadCount > 0 && <span className="text-[10px] opacity-80">{unreadCount}</span>}
      </button>

      <button
        type="button"
        onClick={() => onSelectFilter('favourites')}
        className={pillClass(activeFilter === 'favourites')}
      >
        <span>{t('Favorit')}</span>
        {favouritesCount > 0 && <span className="text-[10px] opacity-80">{favouritesCount}</span>}
      </button>

      <button
        type="button"
        onClick={() => onSelectFilter('archived')}
        className={pillClass(activeFilter === 'archived')}
      >
        <span>{t('Diarsipkan')}</span>
        {archivedCount > 0 && <span className="text-[10px] opacity-80">{archivedCount}</span>}
      </button>

      {showBlockedFilter && (
        <button
          type="button"
          onClick={() => onSelectFilter('blocked')}
          className={pillClass(activeFilter === 'blocked')}
        >
          <span>{t('Diblokir')}</span>
          {blockedCount > 0 && <span className="text-[10px] opacity-80">{blockedCount}</span>}
        </button>
      )}

      {lists.map((list) => {
        const count = itemCountsByList[list.id] ?? 0;
        const isActive = activeFilter === list.id;
        return (
          <div
            key={list.id}
            onClick={() => onSelectFilter(list.id)}
            className={cn(pillClass(isActive), 'group pr-2')}
          >
            <span className="truncate max-w-[120px]">{list.name}</span>
            {count > 0 && <span className="text-[10px] opacity-80">{count}</span>}
            {onDeleteList && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (isActive) onSelectFilter('all');
                  onDeleteList(list.id);
                }}
                className="ml-0.5 rounded-full p-0.5 opacity-60 hover:opacity-100 hover:bg-background/60 cursor-pointer"
                title={t('Hapus list')}
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        );
      })}

      {onOpenNewList && (
        <button
          type="button"
          onClick={onOpenNewList}
          className="h-7 px-2.5 rounded-full text-xs font-semibold border border-dashed border-border text-muted-foreground hover:text-primary hover:border-primary/50 transition-colors cursor-pointer inline-flex items-center gap-1 shrink-0"
          title={t('Buat List Baru')}
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{t('New list')}</span>
        </button>
      )}
    </div>
  );
}
