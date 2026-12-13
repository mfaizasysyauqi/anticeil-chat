import { useState, useEffect, useCallback, useMemo } from 'react';
import { toast } from 'sonner';
import { translate as t } from '@/core/i18n';
import { eventBus } from '@/core/events/eventBus';
import type { NotificationItem, NotificationsTab } from '@/shared/contracts/notifications/notification';
import { belongsToUser, countUnread } from '@/shared/contracts/notifications/usecases/notification-visibility.ts';
import { notificationsApi } from '@/shared/api/notifications/notifications-repository';

export function useNotifications(initialData: NotificationItem[] = [], userId?: string) {
  const resolvedUserId = userId || (() => {
    try {
      const stored = localStorage.getItem('anticeil_current_user');
      if (stored) return JSON.parse(stored)?.id;
    } catch {}
    return undefined;
  })();

  const [notifications, setNotifications] = useState<NotificationItem[]>(initialData);
  const [activeTab, setActiveTab] = useState<NotificationsTab>('all');
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);

  const fetchNotifications = useCallback(async () => {
    if (!resolvedUserId) {
      setNotifications([]);
      setLoadError(false);
      return;
    }
    setIsLoading(true);
    try {
      const data = await notificationsApi.getNotifications(resolvedUserId);
      if (Array.isArray(data)) {
        setNotifications(data.filter((n) => belongsToUser({ notification: n, resolvedUserId })));
        setLoadError(false);
      }
    } catch {
      setLoadError(true);
    } finally {
      setIsLoading(false);
    }
  }, [resolvedUserId]);

  useEffect(() => {
    fetchNotifications();
    const handleUpdate = () => fetchNotifications();
    const unsubscribeNew = eventBus.on('notifications:new', () => fetchNotifications());
    const unsubscribeRead = eventBus.on('notifications:read', ({ id, all }) => {
      if (all) setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      else if (id) setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    });
    const unsubscribeDeleted = eventBus.on('notifications:deleted', ({ id, all }) => {
      if (all) setNotifications([]);
      else if (id) setNotifications((prev) => prev.filter((n) => n.id !== id));
    });
    const handleLogout = () => setNotifications([]);
    window.addEventListener('anticeil_notification_updated', handleUpdate);
    window.addEventListener('anticeil_logout', handleLogout);
    return () => {
      unsubscribeNew();
      unsubscribeRead();
      unsubscribeDeleted();
      window.removeEventListener('anticeil_notification_updated', handleUpdate);
      window.removeEventListener('anticeil_logout', handleLogout);
    };
  }, [fetchNotifications]);

  const handleMarkAsRead = async (id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)),
    );
    try {
      await notificationsApi.markAsRead(id);
      eventBus.emit('notifications:read', { id });
      window.dispatchEvent(new CustomEvent('anticeil_unread_counts_dirty'));
    } catch {
      // Ignored
    }
  };

  const handleMarkAllAsRead = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    try {
      await notificationsApi.markAllAsRead();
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
      await notificationsApi.deleteNotification(id);
    } catch {
      // Ignored
    }
  };

  const handleClearAllNotifications = async () => {
    setNotifications([]);
    try {
      await notificationsApi.clearAllNotifications();
      toast.success(t('Semua notifikasi berhasil dihapus.'));
    } catch {
      // Ignored
    }
  };

  const unreadCount = useMemo(() => countUnread(notifications), [notifications]);

  return {
    notifications,
    setNotifications,
    activeTab,
    setActiveTab,
    isLoading,
    loadError,
    unreadCount,
    handleMarkAsRead,
    handleMarkAllAsRead,
    handleDeleteNotification,
    handleClearAllNotifications,
    refetch: fetchNotifications,
  };
}
