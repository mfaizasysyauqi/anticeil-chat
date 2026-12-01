import { Capacitor } from '@capacitor/core';

const notifiedMessageIds = new Set<string>();
let webPermissionRequested = false;
let capacitorChannelReady = false;

function isDesktopNotificationsEnabled(): boolean {
  try {
    const raw = localStorage.getItem('anticeil_user_settings');
    if (!raw) return true;
    const parsed = JSON.parse(raw);
    if (parsed?.notifications?.enableDesktopNotifications === false) {
      return false;
    }
  } catch {}
  return true;
}

function getTauriInvoke(): ((cmd: string, args?: Record<string, unknown>) => Promise<unknown>) | null {
  if (typeof window === 'undefined') return null;
  const w = window as any;
  return w.__TAURI_INTERNALS__?.invoke || w.__TAURI__?.core?.invoke || null;
}

export interface IncomingNotificationPayload {
  messageId?: string;
  channelId: string;
  activeChannelId?: string;
  title: string;
  body: string;
}

/**
 * Show a native OS pop-up notification for incoming messages across:
 * 1) Tauri Desktop (`show_native_notification` -> `tauri-plugin-notification`)
 * 2) Capacitor Mobile (`@capacitor/local-notifications`)
 * 3) Web Browser (`window.Notification` fallback)
 */
export async function showMessageNotification({
  messageId,
  channelId,
  activeChannelId,
  title,
  body,
}: IncomingNotificationPayload): Promise<void> {
  if (typeof window === 'undefined') return;
  if (!isDesktopNotificationsEnabled()) return;

  // Skip if user is already focused on the exact active conversation
  if (typeof document !== 'undefined' && document.hasFocus() && activeChannelId === channelId) {
    return;
  }

  if (messageId) {
    if (notifiedMessageIds.has(messageId)) return;
    notifiedMessageIds.add(messageId);
    if (notifiedMessageIds.size > 100) {
      const oldest = notifiedMessageIds.values().next().value;
      if (oldest) notifiedMessageIds.delete(oldest);
    }
  }

  const safeTitle = title.trim() || 'Anticeil';
  const safeBody = body.trim() || 'Pesan baru';

  // 1. Tauri Desktop
  const tauriInvoke = getTauriInvoke();
  if (tauriInvoke) {
    try {
      await tauriInvoke('show_native_notification', {
        title: safeTitle,
        body: safeBody,
      });
      return;
    } catch {}
  }

  // 2. Capacitor Mobile (Android / iOS)
  if (Capacitor.isNativePlatform()) {
    try {
      const { LocalNotifications } = await import('@capacitor/local-notifications');
      let perm = await LocalNotifications.checkPermissions();
      if (perm.display === 'prompt' || perm.display === 'prompt-with-rationale') {
        perm = await LocalNotifications.requestPermissions();
      }
      if (perm.display !== 'granted') return;

      if (!capacitorChannelReady && Capacitor.getPlatform() === 'android') {
        capacitorChannelReady = true;
        await LocalNotifications.createChannel({
          id: 'anticeil_messages',
          name: 'Pesan Masuk',
          description: 'Notifikasi pesan dari teman, Group DM, dan Colony',
          importance: 4,
          visibility: 1,
        }).catch(() => {});
      }

      const notifId = Math.floor((Date.now() % 2_000_000_000) + Math.random() * 1000);
      await LocalNotifications.schedule({
        notifications: [
          {
            id: notifId,
            title: safeTitle,
            body: safeBody,
            channelId: 'anticeil_messages',
            schedule: { at: new Date(Date.now() + 50) },
            extra: { channelId },
          },
        ],
      });
      return;
    } catch {}
  }

  // 3. Web Browser Notification API fallback
  if ('Notification' in window) {
    try {
      if (Notification.permission === 'granted') {
        new Notification(safeTitle, { body: safeBody, tag: channelId });
      } else if (Notification.permission === 'default' && !webPermissionRequested) {
        webPermissionRequested = true;
        const result = await Notification.requestPermission();
        if (result === 'granted') {
          new Notification(safeTitle, { body: safeBody, tag: channelId });
        }
      }
    } catch {}
  }
}
