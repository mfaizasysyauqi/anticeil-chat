import { useState, useEffect, useCallback, useMemo } from 'react';
import { toast } from 'sonner';
import { translate as t } from '@/core/i18n';
import type { NotificationItem, NotificationsTab } from '../types';
import { notificationsApi } from '../api/notifications-api';

function belongsToUser(n: NotificationItem, resolvedUserId?: string): boolean {
  if (!resolvedUserId) return false;
  if (n.actorId && n.actorId === resolvedUserId) return false;
  const targets = n.targetUserIds || (n.targetUserId ? [n.targetUserId] : []);
  if (targets.length > 0) return targets.includes(resolvedUserId);
  return true;
}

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
        setNotifications(data.filter((n) => belongsToUser(n, resolvedUserId)));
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
    const handleCreated = (e: Event) => {
      const item = (e as CustomEvent<NotificationItem>).detail;
      if (!item?.id || !belongsToUser(item, resolvedUserId)) return;
      setNotifications((prev) => (prev.some((n) => n.id === item.id) ? prev : [item, ...prev]));
    };
    const handleReadEvt = (e: Event) => {
      const d = (e as CustomEvent<{ id?: string; all?: boolean }>).detail;
      if (d?.all) setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      else if (d?.id) setNotifications((prev) => prev.map((n) => (n.id === d.id ? { ...n, isRead: true } : n)));
    };
    const handleDeletedEvt = (e: Event) => {
      const d = (e as CustomEvent<{ id?: string; all?: boolean }>).detail;
      if (d?.all) setNotifications([]);
      else if (d?.id) setNotifications((prev) => prev.filter((n) => n.id !== d.id));
    };
    const handleLogout = () => setNotifications([]);
    window.addEventListener('anticeil_notification_updated', handleUpdate);
    window.addEventListener('anticeil_notification_created', handleCreated);
    window.addEventListener('anticeil_notification_read', handleReadEvt);
    window.addEventListener('anticeil_notification_deleted', handleDeletedEvt);
    window.addEventListener('anticeil_logout', handleLogout);
    return () => {
      window.removeEventListener('anticeil_notification_updated', handleUpdate);
      window.removeEventListener('anticeil_notification_created', handleCreated);
      window.removeEventListener('anticeil_notification_read', handleReadEvt);
      window.removeEventListener('anticeil_notification_deleted', handleDeletedEvt);
      window.removeEventListener('anticeil_logout', handleLogout);
    };
  }, [fetchNotifications, resolvedUserId]);

  const handleMarkAsRead = async (id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)),
    );
    try {
      await notificationsApi.markAsRead(id);
    } catch {
      // Ignored
    }
  };

  const handleMarkAllAsRead = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    try {
      await notificationsApi.markAllAsRead();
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

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.isRead).length,
    [notifications],
  );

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
