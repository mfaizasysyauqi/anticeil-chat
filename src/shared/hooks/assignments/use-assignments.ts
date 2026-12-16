import { useState, useEffect, useCallback } from 'react';
import { toast } from 'sonner';
import { eventBus } from '@/core/events/eventBus';
import { useTranslation } from '@/core/i18n';
import type { AssignmentItem } from '@/shared/contracts/assignments/assignment';
import { assignmentsApi } from '@/shared/api/assignments/repositories/assignments-repository.ts';
import { authenticationSession } from '@/shared/hooks/chat-init.shared';

export function useAssignments(initialData: AssignmentItem[] = []) {
  const { t } = useTranslation();
  const [assignments, setAssignments] = useState<AssignmentItem[]>(initialData);
  const [isLoading, setIsLoading] = useState(false);

  const fetchAssignments = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await assignmentsApi.getAssignments();
      if (Array.isArray(data)) {
        setAssignments(data);
      }
    } catch {
      // Keep optimistic
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const load = () => {
      if (authenticationSession.hasSession()) {
        fetchAssignments();
      }
    };
    load();
    return eventBus.on('auth:session-changed', load);
  }, [fetchAssignments]);

  // Listen for channel/colony deletions to automatically cascade-remove assignments
  useEffect(() => {
    const handleChannelDeleted = (e: any) => {
      const deletedChannelId = e?.detail?.channelId;
      if (deletedChannelId) {
        setAssignments((prev) => prev.filter((a) => a.channelId !== deletedChannelId));
      }
    };
    const handleColonyDeleted = (e: any) => {
      const deletedColonyId = e?.detail?.colonyId;
      if (deletedColonyId) {
        setAssignments((prev) =>
          prev.filter(
            (a) =>
              (a as any).colonyId !== deletedColonyId &&
              (a as any).hubId !== deletedColonyId
          )
        );
      }
    };

    window.addEventListener('anticeil_channel_deleted', handleChannelDeleted);
    window.addEventListener('anticeil_colony_deleted', handleColonyDeleted);
    return () => {
      window.removeEventListener('anticeil_channel_deleted', handleChannelDeleted);
      window.removeEventListener('anticeil_colony_deleted', handleColonyDeleted);
    };
  }, []);

  const handleToggleComplete = async (cardId: string) => {
    const target = assignments.find((c) => c.id === cardId);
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
          : c,
      ),
    );

    try {
      await assignmentsApi.updateAssignment(cardId, {
        columnId: nextCol,
        completedAt: nextCompletedAt || null,
      });
      toast.success(isDone ? t('Tugas dipindahkan ke To Do.') : t('Tugas selesai!'));
    } catch {
      toast.error(t('Gagal memperbarui status tugas.'));
    }
  };

  const handleCreateAssignment = async (data: Partial<AssignmentItem>) => {
    try {
      const created = await assignmentsApi.createAssignment(data);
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
      await assignmentsApi.updateAssignment(cardId, updates as any);
      toast.success(t('Tugas berhasil diperbarui.'));
    } catch {
      toast.error(t('Gagal memperbarui tugas.'));
    }
  };

  const handleDeleteAssignment = async (cardId: string) => {
    setAssignments((prev) => prev.filter((c) => c.id !== cardId));
    try {
      await assignmentsApi.deleteAssignment(cardId);
      toast.success(t('Tugas dihapus.'));
    } catch {
      // Ignored
    }
  };

  return {
    assignments,
    setAssignments,
    isLoading,
    handleToggleComplete,
    handleCreateAssignment,
    handleUpdateAssignment,
    handleDeleteAssignment,
    refetch: fetchAssignments,
  };
}
