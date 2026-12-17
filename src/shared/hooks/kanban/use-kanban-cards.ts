import { useEffect, useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import { toast } from 'sonner';
import { useTranslation } from '@/core/i18n/index';
import type { ColonyChannel, Colony } from '@/core/types';
import { assignmentsApi } from '@/shared/api/assignments/repositories/assignments-repository';
import type { KanbanCard, KanbanPriority } from '@/shared/contracts/kanban/index';
import { filterKanbanCards } from '@/shared/domain/kanban/filter-kanban-cards';
import { resolveKanbanColumnMove } from '@/shared/domain/kanban/resolve-kanban-column-move';

export interface UseKanbanCardsParams {
  activeChannel: ColonyChannel;
  activeColony: Colony | null;
  onCardsUpdate?: (cards: KanbanCard[]) => void;
  searchQuery: string;
  priorityFilter: string;
}

export function useKanbanCards({
  activeChannel,
  activeColony,
  onCardsUpdate,
  searchQuery,
  priorityFilter,
}: UseKanbanCardsParams) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const kanbanKey = ['kanban-cards', activeChannel.id, activeColony?.id ?? ''] as const;

  const onCardsUpdateRef = useRef(onCardsUpdate);
  useEffect(() => {
    onCardsUpdateRef.current = onCardsUpdate;
  }, [onCardsUpdate]);

  const cardsQuery = useQuery({
    queryKey: kanbanKey,
    queryFn: async (): Promise<KanbanCard[]> => {
      const data = await assignmentsApi.getAssignments(activeChannel.id, activeColony?.id);
      let rawList: any[] = Array.isArray(data) ? data : [];

      if (rawList.length === 0) {
        try {
          const { api } = await import('@/core/network/api');
          const kvRes = await api.get<{ cards?: any[] }>(
            `/v1/colony/channels/${encodeURIComponent(activeChannel.id)}/kanban`,
          );
          if (Array.isArray(kvRes?.cards)) rawList = kvRes.cards;
        } catch {}
      }

      return rawList.map((d: any) => ({
        id: d.id,
        title: d.title,
        description: d.description || '',
        columnId: d.columnId || 'todo',
        channelId: d.channelId || activeChannel.id,
        channelName: d.channelName || activeChannel.name,
        colonyId: d.colonyId || activeColony?.id || 'anticeil',
        hubName: d.hubName || activeColony?.name || 'Anticeil',
        assigneeId: d.assigneeId || d.userId,
        assigneeName: d.assigneeName || 'Member',
        assigneeAvatar: d.assigneeAvatar || null,
        priority: (d.priority || 'medium') as KanbanPriority,
        dueDate: d.dueDate || undefined,
        tags: Array.isArray(d.tags) ? d.tags : [],
        createdAt: d.createdAt || new Date().toISOString(),
        completedAt: d.completedAt || undefined,
      }));
    },
  });

  const cards = cardsQuery.data ?? [];
  const { refetch } = cardsQuery;

  const setCards = (updater: KanbanCard[] | ((prev: KanbanCard[]) => KanbanCard[])): void => {
    queryClient.setQueryData<KanbanCard[]>(kanbanKey, (prev) => {
      const current = prev ?? [];
      return typeof updater === 'function' ? updater(current) : updater;
    });
  };

  useEffect(() => {
    const data = cardsQuery.data;
    if (data && data.length > 0) {
      onCardsUpdateRef.current?.(data);
    }
  }, [cardsQuery.data]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onUpdated = (e: Event) => {
      const detail = (e as CustomEvent<{ channelId?: string }>).detail;
      if (detail?.channelId && detail.channelId !== activeChannel.id) return;
      void refetch();
    };
    window.addEventListener('anticeil_kanban_updated', onUpdated);
    return () => window.removeEventListener('anticeil_kanban_updated', onUpdated);
  }, [refetch, activeChannel.id]);

  const updateMutation = useMutation({
    mutationFn: (params: {
      cardId: string;
      updates: { columnId: string; completedAt: string | null };
    }) => assignmentsApi.updateAssignment(params.cardId, params.updates),
  });

  const deleteMutation = useMutation({
    mutationFn: (cardId: string) => assignmentsApi.deleteAssignment(cardId),
  });

  const createMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) => assignmentsApi.createAssignment(payload),
  });

  const filteredCards = filterKanbanCards({ cards, searchQuery, priorityFilter });

  const handleMoveCard = async (cardId: string, direction: 'left' | 'right') => {
    const current = queryClient.getQueryData<KanbanCard[]>(kanbanKey) ?? [];
    const targetCard = current.find((c) => c.id === cardId);
    if (!targetCard) return;

    const move = resolveKanbanColumnMove({ card: targetCard, direction });
    if (!move) return;
    const newCol = move.columnId;
    const completedAt = move.isDone ? dayjs().toISOString() : undefined;

    const updated = current.map((c) =>
      c.id === cardId ? { ...c, columnId: newCol, completedAt } : c
    );
    setCards(updated);
    onCardsUpdate?.(updated);

    try {
      await updateMutation.mutateAsync({
        cardId,
        updates: { columnId: newCol, completedAt: completedAt || null },
      });
    } catch {
      toast.error(t('Gagal memperbarui status kartu di database.'));
      void refetch();
    }
  };

  const handleDeleteCard = async (cardId: string) => {
    const previous = [...(queryClient.getQueryData<KanbanCard[]>(kanbanKey) ?? [])];
    const updated = previous.filter((c) => c.id !== cardId);
    setCards(updated);
    onCardsUpdate?.(updated);

    try {
      await deleteMutation.mutateAsync(cardId);
      toast.success(t('Kartu tugas berhasil dihapus dari database'));
    } catch {
      toast.error(t('Gagal menghapus kartu dari database.'));
      setCards(previous);
      onCardsUpdate?.(previous);
    }
  };

  const handleCreateCardSubmit = async (cardData: {
    title: string;
    description?: string;
    columnId: string;
    priority: KanbanPriority;
    assigneeId: string;
    assigneeName: string;
    assigneeAvatar?: string;
    dueDate?: string;
    tags?: string[];
  }) => {
    if (!cardData.title.trim() || createMutation.isPending) return;

    const payload = {
      title: cardData.title.trim(),
      description: cardData.description || '',
      columnId: cardData.columnId,
      channelId: activeChannel.id,
      channelName: activeChannel.name,
      colonyId: activeColony?.id || 'anticeil',
      hubName: activeColony?.name || 'Komunitas',
      assigneeId: cardData.assigneeId,
      assigneeName: cardData.assigneeName,
      assigneeAvatar: cardData.assigneeAvatar || null,
      priority: cardData.priority,
      dueDate: cardData.dueDate,
      tags: cardData.tags || [],
    };

    try {
      const created = await createMutation.mutateAsync(payload);
      const newCard: KanbanCard = {
        ...payload,
        id: created.id || `card-${Date.now()}`,
        createdAt: dayjs().toISOString(),
        completedAt: cardData.columnId === 'done' ? dayjs().toISOString() : undefined,
      };
      setCards((prev) => [newCard, ...prev]);
      onCardsUpdate?.([newCard, ...cards]);
      toast.success(t('Kartu tugas berhasil disimpan ke database!'));
    } catch {
      toast.error(t('Gagal menyimpan kartu ke database.'));
    }
  };

  return {
    cards,
    isLoading: cardsQuery.isLoading,
    isSubmitting: createMutation.isPending,
    filteredCards,
    handleMoveCard,
    handleDeleteCard,
    handleCreateCardSubmit,
  };
}
