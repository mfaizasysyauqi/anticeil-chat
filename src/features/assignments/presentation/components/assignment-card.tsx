import { CheckCircle2, Circle, Calendar, AlertCircle, ExternalLink, Trash2, Pencil } from 'lucide-react';
import dayjs, { type Dayjs } from 'dayjs';
import { Button } from '@/shared/ui/button';
import { cn } from '@/shared/utils';
import { useTranslation } from '@/core/i18n';
import type { AssignmentItem } from '@/features/assignments/domain/entities/assignment';

export interface AssignmentCardProps {
  item: AssignmentItem;
  now: Dayjs;
  onToggle: (item: AssignmentItem) => void;
  onOpenBoard?: (colonyId: string, channelId: string) => void;
  onEdit?: (item: AssignmentItem) => void;
  onDelete?: (assignmentId: string) => void;
}

export function AssignmentCard({
  item,
  now,
  onToggle,
  onOpenBoard,
  onEdit,
  onDelete,
}: AssignmentCardProps) {
  const { t } = useTranslation();
  const isDone = item.columnId === 'done';
  const isOverdue =
    item.dueDate && dayjs(item.dueDate).isBefore(now, 'day') && !isDone;

  return (
    <div
      className={cn(
        'p-3.5 sm:p-4 rounded-xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 group',
        isDone
          ? 'bg-card/40 border-border/50 opacity-70'
          : isOverdue
          ? 'bg-card border-destructive/30 hover:border-destructive/60 shadow-xs'
          : 'bg-card border-border hover:border-primary/50 shadow-xs'
      )}
    >
      <div className="flex items-start gap-3 min-w-0">
        <button
          type="button"
          onClick={() => onToggle(item)}
          className="mt-0.5 text-muted-foreground hover:text-primary transition-colors cursor-pointer shrink-0"
          title={isDone ? 'Tandai belum selesai' : 'Tandai selesai'}
        >
          {isDone ? (
            <CheckCircle2 className="w-5 h-5 text-success-text" />
          ) : (
            <Circle className="w-5 h-5 hover:stroke-primary" />
          )}
        </button>

        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <h3
              className={cn(
                'text-sm font-bold text-foreground',
                isDone && 'line-through text-muted-foreground'
              )}
            >
              {item.title}
            </h3>

            <span
              className={cn(
                'text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full',
                item.priority === 'urgent'
                  ? 'bg-destructive/15 text-destructive-text border border-destructive/30'
                  : item.priority === 'high'
                  ? 'bg-warning/15 text-warning-text border border-warning/30'
                  : item.priority === 'medium'
                  ? 'bg-info/15 text-info-text border border-info/30'
                  : 'bg-muted text-muted-foreground border border-border'
              )}
            >
              {item.priority}
            </span>

            <span className="text-xss font-semibold px-2 py-0.5 rounded bg-muted/60 text-muted-foreground border border-border/50">
              {item.columnId === 'todo'
                ? 'To Do'
                : item.columnId === 'in_progress'
                ? 'In Progress'
                : item.columnId === 'review'
                ? 'Review'
                : 'Done'}
            </span>
          </div>

          {item.description && (
            <p className="text-xs text-muted-foreground line-clamp-1">
              {item.description}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground pt-0.5">
            {item.dueDate && (
              <span
                className={cn(
                  'flex items-center gap-1 font-medium',
                  isOverdue ? 'text-destructive-text font-bold' : 'text-muted-foreground'
                )}
              >
                {isOverdue && <AlertCircle className="w-3 h-3 text-destructive-text" />}
                <Calendar className="w-3 h-3" />
                <span>{t('Tenggat:')} {dayjs(item.dueDate).format('DD MMMM YYYY')}</span>
              </span>
            )}

            {item.hubName && (
              <>
                <span>•</span>
                <span className="font-semibold text-foreground/80">
                  {item.hubName}
                </span>
              </>
            )}

            {item.channelName && (
              <>
                <span>•</span>
                <span className="font-mono text-muted-foreground">
                  #{item.channelName}
                </span>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1.5 justify-end shrink-0 pl-8 sm:pl-0">
        <Button
          variant="outline"
          size="sm"
          onClick={() => onOpenBoard?.(item.colonyId, item.channelId)}
          className="h-8 px-2.5 text-xs font-semibold gap-1.5 cursor-pointer hover:bg-primary hover:text-primary-foreground hover:border-primary transition-all"
        >
          <span>{t('Buka di Papan')}</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </Button>

        {onEdit && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => onEdit(item)}
            className="h-8 px-2.5 text-xs text-muted-foreground hover:text-foreground cursor-pointer gap-1.5"
            title={t('Edit Tugas')}
          >
            <Pencil className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{t('Edit')}</span>
          </Button>
        )}

        {onDelete && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              onDelete(item.id);
            }}
            className="h-8 px-2.5 text-xs text-destructive-text hover:text-destructive-text hover:border-destructive/50 cursor-pointer gap-1.5"
            title={t('Hapus tugas')}
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{t('Hapus')}</span>
          </Button>
        )}
      </div>
    </div>
  );
}
