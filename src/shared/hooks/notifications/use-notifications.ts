import { useState, useEffect, useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { translate as t } from '@/core/i18n';
import { eventBus } from '@/core/events/eventBus';
import type { NotificationItem, NotificationsTab } from '@/shared/contracts/notifications/notification';
import { belongsToUser, countUnread } from '@/shared/contracts/notifications/usecases/notification-visibility.ts';
import { notificationsApi } from '@/shared/api/notifications/notifications-repository';

function resolveStoredUserId(): string | undefined {
  try {
    const stored = localStorage.getItem('anticeil_current_user');
    if (stored) return JSON.parse(stored)?.id;
  } catch {}
  return undefined;
}

export function useNotifications(initialData: NotificationItem[] = [], userId?: string) {
  const queryClient = useQueryClient();
  const resolvedUserId = userId || resolveStoredUserId();
  const queryKey = ['notifications', resolvedUserId ?? ''] as const;

  const [activeTab, setActiveTab] = useState<NotificationsTab>('all');

  const query = useQuery({
    queryKey,
    queryFn: async (): Promise<NotificationItem[]> => {
      const data = await notificationsApi.getNotifications(resolvedUserId as string);
      return Array.isArray(data)
        ? data.filter((n) => belongsToUser({ notification: n, resolvedUserId }))
        : [];
    },
    enabled: Boolean(resolvedUserId),
    initialData: initialData.length > 0 && resolvedUserId ? initialData : undefined,
  });

  const { refetch } = query;

  const setNotifications = (
    updater: NotificationItem[] | ((prev: NotificationItem[]) => NotificationItem[]),
  ): void => {
    queryClient.setQueryData<NotificationItem[]>(queryKey, (prev) => {
      const current = prev ?? [];
      return typeof updater === 'function' ? updater(current) : updater;
    });
  };

  const markReadMutation = useMutation({
    mutationFn: (id: string) => notificationsApi.markAsRead(id),
  });

  const markAllReadMutation = useMutation({
    mutationFn: () => notificationsApi.markAllAsRead(),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => notificationsApi.deleteNotification(id),
  });

  const clearAllMutation = useMutation({
    mutationFn: () => notificationsApi.clearAllNotifications(),
  });

  useEffect(() => {
    const key = ['notifications', resolvedUserId ?? ''];
    const updateCache = (
      updater: (prev: NotificationItem[]) => NotificationItem[],
    ) => {
      queryClient.setQueryData<NotificationItem[]>(key, (prev) => updater(prev ?? []));
    };

    const handleUpdate = () => {
      void refetch();
    };

    const unsubscribeNew = eventBus.on('notifications:new', () => {
      void refetch();
    });

    const unsubscribeRead = eventBus.on('notifications:read', ({ id, all }) => {
      if (all) {
        updateCache((prev) => prev.map((n) => ({ ...n, isRead: true })));
      } else if (id) {
        updateCache((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
      }
    });

    const unsubscribeDeleted = eventBus.on('notifications:deleted', ({ id, all }) => {
      if (all) updateCache(() => []);
      else if (id) updateCache((prev) => prev.filter((n) => n.id !== id));
    });

    const handleLogout = () => updateCache(() => []);
    window.addEventListener('anticeil_notification_updated', handleUpdate);
    window.addEventListener('anticeil_logout', handleLogout);

    return () => {
      unsubscribeNew();
      unsubscribeRead();
      unsubscribeDeleted();
      window.removeEventListener('anticeil_notification_updated', handleUpdate);
      window.removeEventListener('anticeil_logout', handleLogout);
    };
  }, [refetch, queryClient, resolvedUserId]);

  const handleMarkAsRead = async (id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    try {
      await markReadMutation.mutateAsync(id);
      eventBus.emit('notifications:read', { id });
      window.dispatchEvent(new CustomEvent('anticeil_unread_counts_dirty'));
    } catch {
      // Ignored
    }
  };

  const handleMarkAllAsRead = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    try {
      await markAllReadMutation.mutateAsync();
      eventBus.emit('notifications:read', { all: true });
      window.dispatchEvent(new CustomEvent('anticeil_unread_counts_dirty'));
      toast.success(t('Semua notifikasi telah ditandai dibaca.'));
    } catch {
      // Ignored
    }
  };

  const handleDeleteNotification = async (id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
    try {
      await deleteMutation.mutateAsync(id);
    } catch {
      // Ignored
    }
  };

  const handleClearAllNotifications = async () => {
    setNotifications([]);
    try {
      await clearAllMutation.mutateAsync();
      toast.success(t('Semua notifikasi berhasil dihapus.'));
    } catch {
      // Ignored
    }
  };

  const notifications = query.data ?? [];
  const unreadCount = useMemo(() => countUnread(notifications), [notifications]);

  return {
    notifications,
    setNotifications,
    activeTab,
    setActiveTab,
    isLoading: query.isLoading,
    loadError: query.isError,
    unreadCount,
    handleMarkAsRead,
    handleMarkAllAsRead,
    handleDeleteNotification,
    handleClearAllNotifications,
    refetch,
  };
}
