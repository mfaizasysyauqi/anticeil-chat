import { Capacitor } from '@capacitor/core';
import { translate as t } from '@/core/i18n';
import { playPreviewSound } from '@/shared/utils/sound-preview';
import {
  DEFAULT_USER_SETTINGS,
  type NotificationSettings,
} from '@/shared/api/user-settings/user-settings-api';
import { loadColonyNotifCache } from '@/shared/api/notifications/notifications-api';
import { isOverlayWindowMode } from '@/shared/utils/overlay-window';

const notifiedMessageIds = new Set<string>();
let webPermissionRequested = false;
let capacitorChannelReady = false;
let flashInterval: number | null = null;
let originalDocTitle: string | null = null;

export function getCachedNotificationSettings(): NotificationSettings {
  try {
    const raw = localStorage.getItem('anticeil_user_settings');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed?.notifications && typeof parsed.notifications === 'object') {
        return { ...DEFAULT_USER_SETTINGS.notifications, ...parsed.notifications };
      }
    }
  } catch {}
  return { ...DEFAULT_USER_SETTINGS.notifications };
}

export function isChannelOrColonyMuted(opts: {
  channelId?: string | null;
  colonyId?: string | null;
  isMention?: boolean;
}): boolean {
  const { channelId, colonyId, isMention } = opts;

  if (colonyId && colonyId !== 'anticeil') {
    const colPref = loadColonyNotifCache(colonyId);
    const activeMute =
      colPref.isMuted &&
      (!colPref.mutedUntil || Number.isNaN(Date.parse(colPref.mutedUntil)) || Date.parse(colPref.mutedUntil) > Date.now());
    if (colPref.level === 'nothing') return true;
    if (colPref.level === 'mentions' && !isMention) return true;
    if (activeMute && !isMention) return true;
  }

  if (channelId) {
    try {
      const raw = localStorage.getItem(`anticeil_channel_notif_${channelId}`);
      if (raw) {
        const chPref = JSON.parse(raw);
        const activeMute =
          Boolean(chPref?.isMuted) &&
          (!chPref.mutedUntil || Number.isNaN(Date.parse(chPref.mutedUntil)) || Date.parse(chPref.mutedUntil) > Date.now());
        if (chPref?.level === 'nothing') return true;
        if (chPref?.level === 'mentions' && !isMention) return true;
        if (activeMute && !isMention) return true;
      }
    } catch {}
  }

  return false;
}

export function playNotificationAudio(
  kind: 'message' | 'current_channel' | 'ring',
  opts: { channelId?: string | null; colonyId?: string | null; isMention?: boolean } = {}
): void {
  if (typeof window === 'undefined' || isOverlayWindowMode()) return;
  const settings = getCachedNotificationSettings();
  if (settings.disableAllSounds) return;

  if (kind !== 'ring' && isChannelOrColonyMuted(opts)) return;
  if (kind === 'message' && !settings.soundNewMessage) return;
  if (kind === 'current_channel' && !settings.soundCurrentChannel) return;
  if (kind === 'ring' && !settings.soundIncomingRing) return;

  playPreviewSound(kind === 'ring' ? 'ring' : 'message');
}

export function stopTaskbarFlashing(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (flashInterval !== null) {
    window.clearInterval(flashInterval);
    flashInterval = null;
  }
  if (originalDocTitle !== null) {
    document.title = originalDocTitle;
    originalDocTitle = null;
  }
}

export function triggerTaskbarFlashing(previewLabel: string): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const settings = getCachedNotificationSettings();
  if (!settings.enableTaskbarFlashing) return;
  if (!document.hidden && document.hasFocus()) return;

  if (originalDocTitle === null) {
    originalDocTitle = document.title;
  }
  const flashTitle = `(🔔) ${previewLabel}`.slice(0, 72);
  let toggle = true;
  if (flashInterval !== null) {
    window.clearInterval(flashInterval);
  }
  document.title = flashTitle;

  const clearOnActive = () => {
    if (!document.hidden || document.hasFocus()) {
      stopTaskbarFlashing();
      window.removeEventListener('focus', clearOnActive);
      document.removeEventListener('visibilitychange', clearOnActive);
    }
  };
  window.addEventListener('focus', clearOnActive);
  document.addEventListener('visibilitychange', clearOnActive);

  let ticks = 0;
  flashInterval = window.setInterval(() => {
    ticks += 1;
    if (document.hasFocus() || ticks > 12) {
      stopTaskbarFlashing();
      window.removeEventListener('focus', clearOnActive);
      document.removeEventListener('visibilitychange', clearOnActive);
      return;
    }
    toggle = !toggle;
    document.title = toggle ? flashTitle : (originalDocTitle || 'Anticeil');
  }, 900);
}

function getTauriInvoke(): ((cmd: string, args?: Record<string, unknown>) => Promise<unknown>) | null {
  if (typeof window === 'undefined') return null;
  const w = window as any;
  return w.__TAURI_INTERNALS__?.invoke || w.__TAURI__?.core?.invoke || null;
}

export interface IncomingNotificationPayload {
  messageId?: string;
  channelId: string;
  colonyId?: string;
  activeChannelId?: string;
  isMention?: boolean;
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
  colonyId,
  activeChannelId,
  isMention,
  title,
  body,
}: IncomingNotificationPayload): Promise<void> {
  if (typeof window === 'undefined' || isOverlayWindowMode()) return;

  if (isChannelOrColonyMuted({ channelId, colonyId, isMention })) {
    return;
  }

  const safeTitle = title.trim() || 'Anticeil';
  const safeBody = body.trim() || 'Pesan baru';

  triggerTaskbarFlashing(safeTitle);

  const settings = getCachedNotificationSettings();
  if (settings.enableDesktopNotifications === false) return;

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
          name: t('Pesan Masuk'),
          description: t('Notifikasi pesan dari teman, Group DM, dan Colony'),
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
