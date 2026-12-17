import { useCallback } from 'react';
import { useMutation } from '@tanstack/react-query';
import type { KanbanCard } from '@/shared/contracts/kanban/index';;
import type { ColonyChannel } from '@/core/types';

export function useKanbanCardsUpdate(activeChannel: ColonyChannel | null) {
  const persistMutation = useMutation({
    mutationFn: (params: { channelId: string; cards: KanbanCard[] }) =>
      import('@/core/network/api').then(({ api }) =>
        api.put(`/v1/colony/channels/${encodeURIComponent(params.channelId)}/kanban`, {
          cards: params.cards,
        }),
      ),
  });

  const { mutate } = persistMutation;

  return useCallback(
    (newCards: KanbanCard[]) => {
      if (!activeChannel) return;

      try {
        localStorage.setItem(`anticeil_kanban_${activeChannel.id}`, JSON.stringify(newCards));
      } catch (err) {
        console.error('Failed to persist kanban cards:', err);
      }

      mutate({ channelId: activeChannel.id, cards: newCards });
    },
    [activeChannel, mutate],
  );
}
