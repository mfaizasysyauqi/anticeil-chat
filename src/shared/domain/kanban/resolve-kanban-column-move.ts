import type { KanbanCard } from '@/shared/contracts/kanban/index';

const COLUMN_ORDER = ['todo', 'in_progress', 'review', 'done'];

interface ResolveKanbanColumnMoveParams {
  card: KanbanCard;
  direction: 'left' | 'right';
}

interface KanbanColumnMove {
  columnId: string;
  isDone: boolean;
}

export function resolveKanbanColumnMove({
  card,
  direction,
}: ResolveKanbanColumnMoveParams): KanbanColumnMove | null {
  const currentIndex = COLUMN_ORDER.indexOf(card.columnId);
  const nextIndex = direction === 'right' ? currentIndex + 1 : currentIndex - 1;
  if (nextIndex < 0 || nextIndex >= COLUMN_ORDER.length) return null;
  const columnId = COLUMN_ORDER[nextIndex];
  return { columnId, isDone: columnId === 'done' };
}
