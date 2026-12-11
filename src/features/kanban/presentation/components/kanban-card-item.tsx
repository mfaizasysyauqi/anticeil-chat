import { Calendar, Tag, AlertCircle, ArrowLeft, ArrowRight, Trash2 } from 'lucide-react';
import dayjs from 'dayjs';
import { Button } from '@/shared/ui/button';
import { useTranslation } from '@/core/i18n/index';
import { cn } from '@/shared/utils/index';
import { CommunityAvatar } from '@/features/chat/presentation/components/chat-avatar';
import type { KanbanCard } from '@/features/kanban/domain/entities/index';

export interface KanbanCardItemProps {
  card: KanbanCard;
  columnId: string;
  onMove: (cardId: string, direction: 'left' | 'right') => void;
  onDelete: (cardId: string) => void;
}

export function KanbanCardItem({ card, columnId, onMove, onDelete }: KanbanCardItemProps) {
  const { t } = useTranslation();
  const isOverdue =
    card.dueDate &&
    dayjs(card.dueDate).isBefore(dayjs(), 'day') &&
    card.columnId !== 'done';

  return (
    <div
      className="p-3 bg-background hover:bg-muted/40 border border-border/80 rounded-lg shadow-2xs transition-all flex flex-col gap-2 group relative"
    >
      <div className="flex items-center justify-between gap-1">
        <span
          className={cn(
            'text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full',
            card.priority === 'urgent'
              ? 'bg-destructive/15 text-destructive-text border border-destructive/30'
              : card.priority === 'high'
              ? 'bg-warning/15 text-warning-text border border-warning/30'
              : card.priority === 'medium'
              ? 'bg-info/15 text-info-text border border-info/30'
              : 'bg-muted text-muted-foreground border border-border'
          )}
        >
          {card.priority}
        </span>

        {card.dueDate && (
          <div
            className={cn(
              'flex items-center gap-1 text-xss font-medium',
              isOverdue ? 'text-destructive-text font-bold' : 'text-muted-foreground'
            )}
          >
            {isOverdue && <AlertCircle className="w-2.5 h-2.5" />}
            <Calendar className="w-2.5 h-2.5" />
            <span>{dayjs(card.dueDate).format('DD MMM')}</span>
          </div>
        )}
      </div>

      <h4 className="text-xs font-bold text-foreground leading-snug">
        {card.title}
      </h4>

      {card.description && (
        <p className="text-2xs text-muted-foreground line-clamp-2 leading-relaxed">
          {card.description}
        </p>
      )}

      {card.tags && card.tags.length > 0 && (
        <div className="flex flex-wrap gap-1 mt-0.5">
          {card.tags.map((tag, tIdx) => (
            <span
              key={tIdx}
              className="text-[9px] font-medium px-1.5 py-0.5 rounded bg-muted text-muted-foreground flex items-center gap-1"
            >
              <Tag className="w-2 h-2" />
              {tag}
            </span>
          ))}
        </div>
      )}

      <div className="pt-2 border-t border-border/40 flex items-center justify-between gap-2 mt-1">
        <div className="flex items-center gap-1.5 min-w-0">
          <CommunityAvatar
            name={card.assigneeName || t('Member')}
            imageUrl={card.assigneeAvatar}
            size={20}
          />
          <span className="text-2xs text-muted-foreground truncate max-w-[100px]">
            {card.assigneeName}
          </span>
        </div>

        <div className="flex items-center gap-1">
          {columnId !== 'todo' && (
            <Button
              variant="ghost"
              size="icon"
              onClick={() => onMove(card.id, 'left')}
              title={t('Pindah ke kolom sebelumnya')}
              className="size-6 text-muted-foreground hover:text-foreground hover:bg-muted rounded"
            >
              <ArrowLeft className="w-3 h-3" />
            </Button>
          )}
          {columnId !== 'done' && (
            <Button
              variant="ghost"
              size="icon"
              onClick={() => onMove(card.id, 'right')}
              title={t('Pindah ke kolom berikutnya')}
              className="size-6 text-muted-foreground hover:text-foreground hover:bg-muted rounded"
            >
              <ArrowRight className="w-3 h-3" />
            </Button>
          )}
          <Button
            variant="ghost"
            size="icon"
            onClick={() => onDelete(card.id)}
            title={t('Hapus kartu')}
            className="size-6 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded"
          >
            <Trash2 className="w-3 h-3" />
          </Button>
        </div>
      </div>
    </div>
  );
}
