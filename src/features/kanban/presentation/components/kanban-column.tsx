import { Plus } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { useTranslation } from '@/core/i18n/index';
import { cn } from '@/shared/utils/index';
import type { KanbanCard, KanbanColumn } from '@/features/kanban/domain/entities/index';
import { KanbanCardItem } from '@/features/kanban/presentation/components/kanban-card-item';

export interface KanbanColumnProps {
  column: KanbanColumn;
  cards: KanbanCard[];
  onAddCard: () => void;
  onMoveCard: (cardId: string, direction: 'left' | 'right') => void;
  onDeleteCard: (cardId: string) => void;
}

export function KanbanColumn({ column, cards, onAddCard, onMoveCard, onDeleteCard }: KanbanColumnProps) {
  const { t } = useTranslation();
  return (
    <div className="w-72 sm:w-80 h-full flex flex-col bg-card border border-border rounded-xl overflow-hidden shadow-xs shrink-0">
      <div className="p-3 border-b border-border flex items-center justify-between bg-muted/30">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-foreground">{t(column.title)}</span>
          <span className={cn('text-xss font-bold px-1.5 py-0.5 rounded-full border', column.color)}>
            {cards.length}
          </span>
        </div>
        <Button
          variant="ghost"
          size="icon"
          onClick={onAddCard}
          className="size-6 text-muted-foreground hover:text-foreground hover:bg-accent rounded-md cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
        </Button>
      </div>

      <div className="flex-1 overflow-y-auto p-2.5 space-y-2.5 custom-scrollbar">
        {cards.length === 0 ? (
          <div className="h-28 flex flex-col items-center justify-center text-center p-3 text-muted-foreground/60 border border-dashed border-border/60 rounded-lg">
            <p className="text-xs">{t('Belum ada kartu di kolom ini')}</p>
          </div>
        ) : (
          cards.map((card) => (
            <KanbanCardItem
              key={card.id}
              card={card}
              columnId={column.id}
              onMove={onMoveCard}
              onDelete={onDeleteCard}
            />
          ))
        )}
      </div>
    </div>
  );
}
