import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { eventBus } from '@/core/events/eventBus';
import { useTranslation } from '@/core/i18n';
import type { AssignmentItem } from '@/shared/contracts/assignments/assignment';
import { assignmentsApi } from '@/shared/api/assignments/repositories/assignments-repository.ts';
import { authenticationSession } from '@/shared/hooks/chat-init.shared';

const ASSIGNMENTS_KEY = ['assignments'] as const;

export function useAssignments(initialData: AssignmentItem[] = []) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ASSIGNMENTS_KEY,
    queryFn: async () => {
      const data = await assignmentsApi.getAssignments();
      return Array.isArray(data) ? data : [];
    },
    enabled: authenticationSession.hasSession(),
    initialData: initialData.length > 0 ? initialData : undefined,
  });

  const { refetch } = query;

  useEffect(() => {
    const load = () => {
      if (authenticationSession.hasSession()) void refetch();
    };
    return eventBus.on('auth:session-changed', load);
  }, [refetch]);

  const setAssignments = (
    updater: AssignmentItem[] | ((prev: AssignmentItem[]) => AssignmentItem[]),
  ): void => {
    queryClient.setQueryData<AssignmentItem[]>(ASSIGNMENTS_KEY, (prev) => {
      const current = prev ?? [];
      return typeof updater === 'function' ? updater(current) : updater;
    });
  };

  const createMutation = useMutation({
    mutationFn: (data: Partial<AssignmentItem>) => assignmentsApi.createAssignment(data),
  });

  const updateMutation = useMutation({
    mutationFn: ({ cardId, updates }: { cardId: string; updates: Record<string, unknown> }) =>
      assignmentsApi.updateAssignment(cardId, updates as any),
  });

  const deleteMutation = useMutation({
    mutationFn: (cardId: string) => assignmentsApi.deleteAssignment(cardId),
  });

  // Listen for channel/colony deletions to automatically cascade-remove assignments
  useEffect(() => {
    const removeAssignments = (predicate: (item: AssignmentItem) => boolean) => {
      queryClient.setQueryData<AssignmentItem[]>(ASSIGNMENTS_KEY, (prev) =>
        (prev ?? []).filter((item) => !predicate(item)),
      );
    };

    const handleChannelDeleted = (e: any) => {
      const deletedChannelId = e?.detail?.channelId;
      if (deletedChannelId) {
        removeAssignments((a) => a.channelId === deletedChannelId);
      }
    };

    const handleColonyDeleted = (e: any) => {
      const deletedColonyId = e?.detail?.colonyId;
      if (deletedColonyId) {
        removeAssignments(
          (a) =>
            (a as any).colonyId === deletedColonyId ||
            (a as any).hubId === deletedColonyId
        );
      }
    };

    window.addEventListener('anticeil_channel_deleted', handleChannelDeleted);
    window.addEventListener('anticeil_colony_deleted', handleColonyDeleted);
    return () => {
      window.removeEventListener('anticeil_channel_deleted', handleChannelDeleted);
      window.removeEventListener('anticeil_colony_deleted', handleColonyDeleted);
    };
  }, [queryClient]);

  const handleToggleComplete = async (cardId: string) => {
    const current = queryClient.getQueryData<AssignmentItem[]>(ASSIGNMENTS_KEY) ?? [];
    const target = current.find((c) => c.id === cardId);
    if (!target) return;

    const isDone = target.columnId === 'done';
    const nextCol = isDone ? 'todo' : 'done';
    const nextCompletedAt = isDone ? undefined : new Date().toISOString();

    setAssignments((prev) =>
      prev.map((c) =>
        c.id === cardId
          ? {
              ...c,
              columnId: nextCol,
              completedAt: nextCompletedAt,
            }
          : c
      )
    );

    try {
      await updateMutation.mutateAsync({
        cardId,
        updates: { columnId: nextCol, completedAt: nextCompletedAt || null },
      });
      toast.success(isDone ? t('Tugas dipindahkan ke To Do.') : t('Tugas selesai!'));
    } catch {
      toast.error(t('Gagal memperbarui status tugas.'));
    }
  };

  const handleCreateAssignment = async (data: Partial<AssignmentItem>) => {
    try {
      const created = await createMutation.mutateAsync(data);
      if (created && created.id) {
        setAssignments((prev) => [created, ...prev]);
        toast.success(t('Tugas "{{title}}" berhasil dibuat!', { title: created.title }));
        return created;
      }
    } catch {
      toast.error(t('Gagal membuat tugas.'));
    }
    return null;
  };

  const handleUpdateAssignment = async (cardId: string, updates: Partial<AssignmentItem>) => {
    setAssignments((prev) =>
      prev.map((c) => (c.id === cardId ? { ...c, ...updates } : c))
    );
    try {
      await updateMutation.mutateAsync({ cardId, updates });
      toast.success(t('Tugas berhasil diperbarui.'));
    } catch {
      toast.error(t('Gagal memperbarui tugas.'));
    }
  };

  const handleDeleteAssignment = async (cardId: string) => {
    setAssignments((prev) => prev.filter((c) => c.id !== cardId));
    try {
      await deleteMutation.mutateAsync(cardId);
      toast.success(t('Tugas dihapus.'));
    } catch {
      // Ignored
    }
  };

  return {
    assignments: query.data ?? [],
    setAssignments,
    isLoading: query.isLoading,
    handleToggleComplete,
    handleCreateAssignment,
    handleUpdateAssignment,
    handleDeleteAssignment,
    refetch: query.refetch,
  };
}
