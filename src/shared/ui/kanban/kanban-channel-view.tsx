import { useState } from 'react';
import { Columns3, Plus, Search, Loader2 } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { cn } from '@/shared/utils/index';
import { CHANNEL_HORIZONTAL_PADDING } from '@/core/constants/layout';
import type { KanbanCard, KanbanColumn as KanbanColumnType } from '@/shared/contracts/kanban/index';
import type { ColonyChannel, Colony, ColonyMember } from '@/core/types';
import { KanbanCardDialog } from '@/shared/ui/kanban/kanban-card-dialog.tsx';
import { useTranslation } from '@/core/i18n/index';
import { useChatBackground } from '@/shared/hooks/use-chat-background';
import { chatBackgroundStyle } from '@/shared/utils/chat-background';
import { useKanbanCards } from '@/shared/hooks/kanban/use-kanban-cards';
import { KanbanColumn } from '@/shared/ui/kanban/kanban-column.tsx';

export interface KanbanChannelViewProps {
  activeChannel: ColonyChannel;
  activeColony: Colony | null;
  displayMembers: ColonyMember[];
  currentUser: any;
  onOpenSidebar: () => void;
  horizontalPadding?: string;
  onCardsUpdate?: (cards: KanbanCard[]) => void;
}

const DEFAULT_COLUMNS: KanbanColumnType[] = [
  { id: 'todo', title: 'To Do', color: 'bg-info/10 text-info-text border-info/20' },
  { id: 'in_progress', title: 'In Progress', color: 'bg-warning/10 text-warning-text border-warning/20' },
  { id: 'review', title: 'Review', color: 'bg-accent-purple/10 text-accent-purple-text border-accent-purple/20' },
  { id: 'done', title: 'Done', color: 'bg-success/10 text-success-text border-success/20' },
];

export function KanbanChannelView({
  activeChannel,
  activeColony,
  displayMembers,
  currentUser,
  horizontalPadding = CHANNEL_HORIZONTAL_PADDING,
  onCardsUpdate,
}: KanbanChannelViewProps) {
  const { t } = useTranslation();
  const chatBackground = useChatBackground();
  const [searchQuery, setSearchQuery] = useState('');
  const [priorityFilter, setPriorityFilter] = useState<string>('all');
  const [isAddCardOpen, setIsAddCardOpen] = useState(false);
  const [targetColumnId, setTargetColumnId] = useState('todo');

  const {
    isLoading,
    isSubmitting,
    filteredCards,
    handleMoveCard,
    handleDeleteCard,
    handleCreateCardSubmit,
  } = useKanbanCards({
    activeChannel,
    activeColony,
    onCardsUpdate,
    searchQuery,
    priorityFilter,
  });

  return (
    <div
      style={chatBackgroundStyle(chatBackground)}
      className="flex-1 flex flex-col h-full min-h-0 bg-background overflow-hidden select-none"
    >
      <div className={cn('flex h-12 items-center gap-2 border-b border-sidebar-border bg-background shrink-0', horizontalPadding)}>
        <div className="relative min-w-0 flex-1 max-w-xs">
          <Search className="size-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('Cari kartu tugas atau tag...')}
            className="h-8 pl-8 text-xs bg-card border-border"
          />
        </div>

        <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto scrollbar-none sm:flex-none sm:justify-end">
          <span className="text-2xs font-semibold text-muted-foreground mr-1 hidden lg:inline">
            {t('Prioritas:')}
          </span>
          {[
            { id: 'all', label: t('Semua') },
            { id: 'urgent', label: t('Urgent') },
            { id: 'high', label: t('High') },
            { id: 'medium', label: t('Medium') },
            { id: 'low', label: t('Low') },
          ].map((p) => (
            <button
              key={p.id}
              onClick={() => setPriorityFilter(p.id)}
              className={cn(
                'px-2.5 py-1 rounded-full text-xs font-medium transition-all shrink-0 cursor-pointer border',
                priorityFilter === p.id
                  ? 'bg-primary text-primary-foreground border-primary font-semibold'
                  : 'bg-card text-muted-foreground border-border hover:bg-accent hover:text-accent-foreground'
              )}
            >
              {p.label}
            </button>
          ))}
        </div>

        <Button
          size="sm"
          onClick={() => {
            setTargetColumnId('todo');
            setIsAddCardOpen(true);
          }}
          className="h-8 shrink-0 gap-1.5 text-xs font-semibold shadow-xs cursor-pointer"
        >
          <Plus className="size-3.5" />
          <span className="hidden sm:inline">{t('Tambah Kartu')}</span>
        </Button>
      </div>

      <div className={cn('flex-1 min-h-0 overflow-x-auto overflow-y-hidden py-4 sm:py-6 custom-scrollbar', horizontalPadding)}>
        {isLoading ? (
          <div className="h-64 flex flex-col items-center justify-center text-muted-foreground gap-2">
            <Loader2 className="size-8 animate-spin text-warning-text" />
            <span className="text-xs font-medium">{t('Memuat kartu tugas dari database...')}</span>
          </div>
        ) : (
          (() => {
            const visibleColumns = DEFAULT_COLUMNS.filter((col) =>
              filteredCards.some((c) => c.columnId === col.id),
            );

            if (visibleColumns.length === 0) {
              return (
                <div className="w-full h-64 flex flex-col items-center justify-center text-muted-foreground gap-3">
                  <Columns3 className="size-10 stroke-1 opacity-50" />
                  <span className="text-sm font-medium">{t('Belum ada daftar kartu di board ini.')}</span>
                  <Button
                    size="sm"
                    onClick={() => {
                      setTargetColumnId('todo');
                      setIsAddCardOpen(true);
                    }}
                    className="gap-1.5 text-xs h-8 cursor-pointer"
                  >
                    <Plus className="size-4" />
                    {t('Tambah Kartu Pertama')}
                  </Button>
                </div>
              );
            }

            return (
              <div className="flex gap-4 h-full min-w-max items-start">
                {visibleColumns.map((col) => {
                  const columnCards = filteredCards.filter((c) => c.columnId === col.id);

                  return (
                    <KanbanColumn
                      key={col.id}
                      column={col}
                      cards={columnCards}
                      onAddCard={() => {
                        setTargetColumnId(col.id);
                        setIsAddCardOpen(true);
                      }}
                      onMoveCard={handleMoveCard}
                      onDeleteCard={handleDeleteCard}
                    />
                  );
                })}
              </div>
            );
          })()
        )}
      </div>

      <KanbanCardDialog
        isOpen={isAddCardOpen}
        onOpenChange={setIsAddCardOpen}
        channelName={activeChannel.name}
        defaultColumnId={targetColumnId}
        displayMembers={displayMembers}
        currentUser={currentUser}
        isSubmitting={isSubmitting}
        onSubmit={handleCreateCardSubmit}
      />
    </div>
  );
}
