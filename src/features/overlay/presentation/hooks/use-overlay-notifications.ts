import { useCallback, useState } from 'react';
import { overlayRepository } from '@/features/overlay/data/repositories/overlay-repository';
import type { OverlayNotificationItem } from '@/features/overlay/presentation/components/overlay-hud-types';
import type { useOverlaySettings } from '@/features/overlay/presentation/hooks/use-overlay-settings';
import type { usePermissionsSettings } from '@/features/user-settings/lib/permissions-evaluator';

export interface UseOverlayNotificationsParams {
  overlayActive: boolean;
  overlay: ReturnType<typeof useOverlaySettings>['overlay'];
  isDesktop: boolean;
  perms: ReturnType<typeof usePermissionsSettings>;
}

export function useOverlayNotifications({
  overlayActive,
  overlay,
  isDesktop,
  perms,
}: UseOverlayNotificationsParams) {
  const [notifications, setNotifications] = useState<OverlayNotificationItem[]>([]);

  const pushOverlayNotification = useCallback(
    (item: Omit<OverlayNotificationItem, 'id' | 'createdAt'>) => {
      if (!overlayActive || !overlay.widgetNotifications) return;

      const enabledMap: Record<OverlayNotificationItem['category'], boolean> = {
        messages: overlay.overlayNotifMessages,
        welcome: overlay.overlayNotifWelcome,
        'go-live': overlay.overlayNotifGoLive,
        'game-activity': overlay.overlayNotifGameActivity && perms.allowGameDmsAndInvites,
        'now-playing': overlay.overlayNotifNowPlaying,
      };
      if (!enabledMap[item.category]) return;
      const isItemDm = Boolean(
        item.channelId && (item.channelId.startsWith('dm-') || item.channelId.startsWith('gdm-')),
      );
      if (isItemDm && item.category === 'messages' && perms.gameDmsVisibility === 'none') {
        return;
      }

      const notif: OverlayNotificationItem = {
        ...item,
        id: `ovl_n_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        createdAt: Date.now(),
      };
      setNotifications((prev) => [notif, ...prev].slice(0, 4));

      if (isDesktop && typeof document !== 'undefined' && !document.hasFocus()) {
        void overlayRepository.sendNativeNotification(notif.title, notif.body);
      }

      window.setTimeout(() => {
        setNotifications((prev) => prev.filter((n) => n.id !== notif.id));
      }, 5000);
    },
    [overlayActive, overlay, isDesktop, perms.allowGameDmsAndInvites, perms.gameDmsVisibility],
  );

  return { notifications, setNotifications, pushOverlayNotification };
}
