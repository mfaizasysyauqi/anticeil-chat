import { useCallback } from 'react';
import type { KanbanCard } from '@/features/kanban/index';
import type { ColonyChannel } from '@/features/chat/domain/entities/chat-types';

export function useKanbanCardsUpdate(activeChannel: ColonyChannel | null) {
  return useCallback(
    (newCards: KanbanCard[]) => {
      if (!activeChannel) return;
      try {
        localStorage.setItem(`anticeil_kanban_${activeChannel.id}`, JSON.stringify(newCards));
      } catch (err) {
        console.error('Failed to persist kanban cards:', err);
      }
      import('@/core/network/api')
        .then(({ api }) =>
          api.put(`/v1/colony/channels/${encodeURIComponent(activeChannel.id)}/kanban`, { cards: newCards }),
        )
        .catch(() => {});
    },
    [activeChannel],
  );
}
