import { useState, useEffect, useCallback, useRef } from 'react';
import dayjs from 'dayjs';
import { toast } from 'sonner';
import { useTranslation } from '@/core/i18n/index';
import type { ColonyChannel, Colony } from '@/features/chat/domain/entities/chat-types';
import { assignmentsApi } from '@/features/assignments/index';
import type { KanbanCard, KanbanPriority } from '@/features/kanban/domain/entities/index';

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
  const [cards, setCards] = useState<KanbanCard[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const onCardsUpdateRef = useRef(onCardsUpdate);
  useEffect(() => {
    onCardsUpdateRef.current = onCardsUpdate;
  }, [onCardsUpdate]);

  const fetchCards = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await assignmentsApi.getAssignments(activeChannel.id, activeColony?.id);
      let rawList: any[] = Array.isArray(data) ? data : [];
      if (rawList.length === 0) {
        try {
          const { api } = await import('@/core/network/api');
          const kvRes = await api.get<{ cards?: any[] }>(`/v1/colony/channels/${encodeURIComponent(activeChannel.id)}/kanban`);
          if (Array.isArray(kvRes?.cards)) rawList = kvRes.cards;
        } catch {}
      }
      if (rawList.length > 0) {
        const mapped: KanbanCard[] = rawList.map((d: any) => ({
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
        setCards(mapped);
        onCardsUpdateRef.current?.(mapped);
      } else {
        setCards([]);
      }
    } catch (err) {
      console.error('Failed to load kanban cards from backend', err);
      setCards([]);
    } finally {
      setIsLoading(false);
    }
  }, [activeChannel.id, activeColony?.id, activeChannel.name, activeColony?.name]);

  useEffect(() => {
    fetchCards();
  }, [fetchCards]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onUpdated = (e: Event) => {
      const detail = (e as CustomEvent<{ channelId?: string }>).detail;
      if (detail?.channelId && detail.channelId !== activeChannel.id) return;
      fetchCards();
    };
    window.addEventListener('anticeil_kanban_updated', onUpdated);
    return () => window.removeEventListener('anticeil_kanban_updated', onUpdated);
  }, [fetchCards, activeChannel.id]);

  const filteredCards = cards.filter((card) => {
    const matchesSearch =
      card.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (card.description && card.description.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (card.tags && card.tags.some((t) => t.toLowerCase().includes(searchQuery.toLowerCase())));
    const matchesPriority = priorityFilter === 'all' || card.priority === priorityFilter;
    return matchesSearch && matchesPriority;
  });

  const handleMoveCard = async (cardId: string, direction: 'left' | 'right') => {
    const colOrder = ['todo', 'in_progress', 'review', 'done'];
    const targetCard = cards.find((c) => c.id === cardId);
    if (!targetCard) return;

    const currentIndex = colOrder.indexOf(targetCard.columnId);
    const nextIndex = direction === 'right' ? currentIndex + 1 : currentIndex - 1;
    if (nextIndex < 0 || nextIndex >= colOrder.length) return;
    const newCol = colOrder[nextIndex];
    const completedAt = newCol === 'done' ? dayjs().toISOString() : undefined;

    const updated = cards.map((c) =>
      c.id === cardId ? { ...c, columnId: newCol, completedAt } : c
    );
    setCards(updated);
    onCardsUpdate?.(updated);

    try {
      await assignmentsApi.updateAssignment(cardId, {
        columnId: newCol,
        completedAt: completedAt || null,
      });
    } catch {
      toast.error(t('Gagal memperbarui status kartu di database.'));
      fetchCards();
    }
  };

  const handleDeleteCard = async (cardId: string) => {
    const previous = [...cards];
    const updated = cards.filter((c) => c.id !== cardId);
    setCards(updated);
    onCardsUpdate?.(updated);

    try {
      await assignmentsApi.deleteAssignment(cardId);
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
    if (!cardData.title.trim() || isSubmitting) return;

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

    setIsSubmitting(true);
    try {
      const created = await assignmentsApi.createAssignment(payload);
      const newCard: KanbanCard = {
        ...payload,
        id: created.id || `card-${Date.now()}`,
        createdAt: dayjs().toISOString(),
        completedAt: cardData.columnId === 'done' ? dayjs().toISOString() : undefined,
      };
      const updated = [newCard, ...cards];
      setCards(updated);
      onCardsUpdate?.(updated);
      toast.success(t('Kartu tugas berhasil disimpan ke database! 🎉'));
    } catch (err) {
      toast.error(t('Gagal menyimpan kartu ke database.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return {
    cards,
    isLoading,
    isSubmitting,
    filteredCards,
    handleMoveCard,
    handleDeleteCard,
    handleCreateCardSubmit,
  };
}
