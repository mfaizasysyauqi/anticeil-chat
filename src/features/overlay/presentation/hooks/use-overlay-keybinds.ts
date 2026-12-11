import React, { useEffect } from 'react';
import { OVERLAY_COMMAND_EVENT, type OverlayCommandDetail } from '@/features/overlay/data/datasources/overlay-api';
import { matchesKeybindEvent } from '@/features/overlay/utils/keybind-utils';
import type { AppOverlayControllerProps, OverlayNotificationItem } from '@/features/overlay/presentation/components/overlay-hud-types';
import type { useOverlaySettings } from '@/features/overlay/presentation/hooks/use-overlay-settings';

export interface UseOverlayKeybindsParams {
  overlayActive: boolean;
  customKeybinds: ReturnType<typeof useOverlaySettings>['customKeybinds'];
  overlay: ReturnType<typeof useOverlaySettings>['overlay'];
  isUnlocked: boolean;
  setIsUnlocked: React.Dispatch<React.SetStateAction<boolean>>;
  chatInputRef: React.RefObject<HTMLInputElement | null>;
  activeChannel: AppOverlayControllerProps['activeChannel'];
  pushOverlayNotification: (item: Omit<OverlayNotificationItem, 'id' | 'createdAt'>) => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function useOverlayKeybinds({
  overlayActive,
  customKeybinds,
  overlay,
  isUnlocked,
  setIsUnlocked,
  chatInputRef,
  activeChannel,
  pushOverlayNotification,
  t,
}: UseOverlayKeybindsParams) {
  useEffect(() => {
    if (!overlayActive) return;

    const activateChatBind = customKeybinds.find(
      (k) => k.action === 'Activate Overlay Chat' && k.keybind,
    )?.keybind;

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('[data-overlay-keybind-capture="true"]')) {
        return;
      }

      if (e.key === 'Escape' && isUnlocked) {
        e.preventDefault();
        setIsUnlocked(false);
        return;
      }

      const isTypingInInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);

      if (matchesKeybindEvent(e, overlay.overlayLockKeybind)) {
        if (isTypingInInput && !e.ctrlKey && !e.altKey && !e.metaKey) return;
        e.preventDefault();
        setIsUnlocked((prev) => !prev);
        return;
      }

      if (activateChatBind && matchesKeybindEvent(e, activateChatBind)) {
        if (isTypingInInput && !e.ctrlKey && !e.altKey && !e.metaKey) return;
        e.preventDefault();
        setIsUnlocked(true);
        window.setTimeout(() => chatInputRef.current?.focus(), 60);
      }
    };

    const handleOverlayCommand = (e: Event) => {
      const detail = (e as CustomEvent<OverlayCommandDetail>).detail;
      if (!detail) return;
      if (detail.type === 'toggle-lock') setIsUnlocked((prev) => !prev);
      else if (detail.type === 'open-unlocked') setIsUnlocked(true);
      else if (detail.type === 'lock-hud' || detail.type === 'close-hud') setIsUnlocked(false);
      else if (detail.type === 'focus-chat') {
        setIsUnlocked(true);
        window.setTimeout(() => chatInputRef.current?.focus(), 60);
      } else if (detail.type === 'test-notification') {
        pushOverlayNotification({
          category: detail.category || 'messages',
          title: detail.title || t('Notifikasi Overlay Aktif'),
          body: detail.body || t('Notifikasi langsung dari Anticeil Overlay berjalan normal.'),
          channelId: activeChannel?.id,
        });
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener(OVERLAY_COMMAND_EVENT, handleOverlayCommand);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener(OVERLAY_COMMAND_EVENT, handleOverlayCommand);
    };
  }, [
    overlayActive,
    overlay.overlayLockKeybind,
    customKeybinds,
    isUnlocked,
    activeChannel?.id,
    pushOverlayNotification,
    t,
  ]);
}
