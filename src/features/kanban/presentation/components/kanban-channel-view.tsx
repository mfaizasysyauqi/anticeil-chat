import { useState } from 'react';
import { Columns3, Plus, Search, Loader2 } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { cn } from '@/shared/utils/index';
import { CHANNEL_HORIZONTAL_PADDING } from '@/core/constants/layout';
import type { KanbanCard, KanbanColumn as KanbanColumnType } from '@/features/kanban/domain/entities/index';
import type { ColonyChannel, Colony, ColonyMember } from '@/features/chat/domain/entities/chat-types';
import { KanbanCardDialog } from '@/features/kanban/presentation/components/kanban-card-dialog';
import { SidebarNavToggle } from '@/shared/ui/sidebar-nav-toggle';
import { useTranslation } from '@/core/i18n/index';
import { useKanbanCards } from '@/features/kanban/presentation/components/use-kanban-cards';
import { KanbanColumn } from '@/features/kanban/presentation/components/kanban-column';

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
  onOpenSidebar,
  horizontalPadding = CHANNEL_HORIZONTAL_PADDING,
  onCardsUpdate,
}: KanbanChannelViewProps) {
  const { t } = useTranslation();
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
    <div className="flex-1 flex flex-col h-full min-h-0 bg-background overflow-hidden select-none">
      <div className={cn('h-12 border-b border-border flex items-center justify-between shrink-0 bg-background z-10', horizontalPadding)}>
        <div className="flex items-center gap-2 min-w-0">
          <SidebarNavToggle onClick={onOpenSidebar} />
          <div className="size-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <Columns3 className="w-4 h-4" />
          </div>
          <div>
            <h1 className="text-sm font-bold text-foreground flex items-center gap-2">
              #{activeChannel.name}
              <span className="text-xss font-semibold px-2 py-0.5 rounded-full bg-primary/15 text-primary">
                {t('Kanban Board')}
              </span>
            </h1>
            <p className="text-2xs text-muted-foreground truncate hidden xs:block">
              {activeChannel.description || t('Papan kerja kolaboratif untuk manajemen tugas tim')}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button
            size="sm"
            onClick={() => {
              setTargetColumnId('todo');
              setIsAddCardOpen(true);
            }}
            className="h-8 gap-1.5 text-xs font-semibold shadow-xs cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{t('Tambah Kartu')}</span>
            <span className="sm:hidden">{t('Kartu')}</span>
          </Button>
        </div>
      </div>

      <div className={cn('py-2.5 border-b border-border/50 flex flex-wrap items-center justify-between gap-2 shrink-0 bg-muted/20', horizontalPadding)}>
        <div className="relative flex-1 max-w-xs min-w-[160px]">
          <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('Cari kartu tugas atau tag...')}
            className="h-8 pl-8 text-xs bg-card border-border"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none">
          <span className="text-2xs font-semibold text-muted-foreground mr-1 hidden sm:inline">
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
      </div>

      <div className={cn('flex-1 min-h-0 overflow-x-auto overflow-y-hidden py-4 sm:py-6 custom-scrollbar', horizontalPadding)}>
        {isLoading ? (
          <div className="h-64 flex flex-col items-center justify-center text-muted-foreground gap-2">
            <Loader2 className="w-8 h-8 animate-spin text-warning-text" />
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
                  <Columns3 className="w-10 h-10 stroke-1 opacity-50" />
                  <span className="text-sm font-medium">{t('Belum ada daftar kartu di board ini.')}</span>
                  <Button
                    size="sm"
                    onClick={() => {
                      setTargetColumnId('todo');
                      setIsAddCardOpen(true);
                    }}
                    className="gap-1.5 text-xs h-8 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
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
