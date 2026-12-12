import type { KanbanCard } from '@/shared/contracts/kanban/index';

interface FilterKanbanCardsParams {
  cards: KanbanCard[];
  searchQuery: string;
  priorityFilter: string;
}

export function filterKanbanCards({
  cards,
  searchQuery,
  priorityFilter,
}: FilterKanbanCardsParams): KanbanCard[] {
  const query = searchQuery.toLowerCase();
  return cards.filter((card) => {
    const matchesSearch =
      card.title.toLowerCase().includes(query) ||
      (card.description && card.description.toLowerCase().includes(query)) ||
      (card.tags && card.tags.some((tag) => tag.toLowerCase().includes(query)));
    const matchesPriority = priorityFilter === 'all' || card.priority === priorityFilter;
    return matchesSearch && matchesPriority;
  });
}
