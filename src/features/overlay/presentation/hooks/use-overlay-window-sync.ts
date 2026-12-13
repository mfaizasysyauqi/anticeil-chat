import type { Dispatch, SetStateAction } from 'react';
import { useEffect } from 'react';
import { OVERLAY_COMMAND_EVENT } from '@/shared/api/overlay/overlay-api';
import type { OverlaySettings } from '@/shared/api/user-settings/user-settings-api';
import type {
  OverlayActionPayload,
  OverlayChatMessage,
  OverlayCommandDetail,
  OverlayContextPayload,
} from '@/shared/contracts/overlay/overlay';
import { overlayRepository } from '@/features/overlay/data/repositories/overlay-repository';
import { callMediaFrameRegistry } from '@/shared/hooks/call-media-registry';
import type { LiveCallParticipantInfo } from '@/features/overlay/presentation/components/overlay-hud-types';

interface UseOverlayWindowSyncParams {
  isDesktop: boolean;
  isOverlayWindow: boolean;
  overlayActive: boolean;
  overlay: OverlaySettings;
  isUnlocked: boolean;
  setIsUnlocked: Dispatch<SetStateAction<boolean>>;
  activeColonyId?: string;
  activeChannelId?: string;
  activeCallChannelId: string | null;
  isMuted: boolean;
  isDeafened: boolean;
  callParticipants: LiveCallParticipantInfo[];
  recentMessages: OverlayChatMessage[];
  setIsMuted?: (muted: boolean) => void;
  setIsDeafened?: (deafened: boolean) => void;
  onEndCall?: () => void;
  onReturnToCall?: () => void;
  onSelectChannel?: (channelId: string) => void;
  onOpenRegisteredGames?: () => void;
  onOpenOverlaySettings?: () => void;
  onSendQuickMessage?: (content: string) => Promise<void> | void;
  contextSyncToken: number;
  setContextSyncToken: Dispatch<SetStateAction<number>>;
  setSyncedContext: Dispatch<SetStateAction<OverlayContextPayload | null>>;
}

export function useOverlayWindowSync({
  isDesktop,
  isOverlayWindow,
  overlayActive,
  overlay,
  isUnlocked,
  setIsUnlocked,
  activeColonyId,
  activeChannelId,
  activeCallChannelId,
  isMuted,
  isDeafened,
  callParticipants,
  recentMessages,
  setIsMuted,
  setIsDeafened,
  onEndCall,
  onReturnToCall,
  onSelectChannel,
  onOpenRegisteredGames,
  onOpenOverlaySettings,
  onSendQuickMessage,
  contextSyncToken,
  setContextSyncToken,
  setSyncedContext,
}: UseOverlayWindowSyncParams) {
  useEffect(() => {
    if (!isDesktop || isOverlayWindow) return;
    const shouldPinWindow = Boolean(
      overlayActive &&
        overlay.alwaysOnTopDesktop &&
        (isUnlocked || (overlay.isVoiceWidgetPinned && activeCallChannelId)),
    );
    overlayRepository.setAlwaysOnTop(shouldPinWindow).catch(() => {});
  }, [
    isDesktop,
    isOverlayWindow,
    overlayActive,
    overlay.alwaysOnTopDesktop,
    overlay.isVoiceWidgetPinned,
    isUnlocked,
    activeCallChannelId,
  ]);

  useEffect(() => {
    if (!isDesktop || isOverlayWindow) return;
    if (overlayActive && overlay.enableOverlay) {
      overlayRepository.showOverlayWindow(overlayRepository.buildOverlayUrl()).catch(() => {});
    } else {
      overlayRepository.setOverlayWindowVisible(false).catch(() => {});
    }
  }, [isDesktop, isOverlayWindow, overlayActive, overlay.enableOverlay]);

  useEffect(() => {
    if (!isDesktop || isOverlayWindow) return;
    overlayRepository.setOverlayMonitor(overlay.overlayMonitorIndex ?? 0).catch(() => {});
  }, [isDesktop, isOverlayWindow, overlay.overlayMonitorIndex]);

  useEffect(() => {
    if (!isDesktop || isOverlayWindow) return;
    const accelerator = overlayActive ? overlay.overlayLockKeybind : '';
    overlayRepository.registerOverlayShortcut(accelerator).catch(() => {});
  }, [isDesktop, isOverlayWindow, overlayActive, overlay.overlayLockKeybind]);

  useEffect(() => {
    if (!isDesktop) return;
    return overlayRepository.onOverlayHotkey(() => {
      setIsUnlocked((previous) => !previous);
    });
  }, [isDesktop, setIsUnlocked]);

  useEffect(() => {
    if (!isDesktop || isOverlayWindow) return;
    overlayRepository.emitOverlayContext({
      colonyId: activeColonyId ?? null,
      channelId: activeChannelId ?? null,
      callChannelId: activeCallChannelId,
      isMuted,
      isDeafened,
      participants: callParticipants,
      recentMessages,
    });
  }, [
    isDesktop,
    isOverlayWindow,
    activeColonyId,
    activeChannelId,
    activeCallChannelId,
    isMuted,
    isDeafened,
    callParticipants,
    recentMessages,
    contextSyncToken,
  ]);

  useEffect(() => {
    if (!isDesktop || !isOverlayWindow) return;
    overlayRepository.emitOverlayAction({ type: 'overlay-ready' });
  }, [isDesktop, isOverlayWindow]);

  useEffect(() => {
    if (!isDesktop || !isOverlayWindow) return;
    return overlayRepository.onOverlayContext((context) => {
      setSyncedContext(context);
      window.dispatchEvent(
        new CustomEvent('anticeil_overlay_context_sync', { detail: context }),
      );
    });
  }, [isDesktop, isOverlayWindow, setSyncedContext]);

  useEffect(() => {
    if (!isDesktop || !isOverlayWindow) return;
    return overlayRepository.onOverlayFrame((frame) => {
      callMediaFrameRegistry.publish(frame);
    });
  }, [isDesktop, isOverlayWindow]);

  useEffect(() => {
    if (!isDesktop || isOverlayWindow) return;
    const forwardCommand = (event: Event) => {
      const detail = (event as CustomEvent<OverlayCommandDetail>).detail;
      if (detail) overlayRepository.emitOverlayCommand(detail);
    };
    window.addEventListener(OVERLAY_COMMAND_EVENT, forwardCommand);
    return () => window.removeEventListener(OVERLAY_COMMAND_EVENT, forwardCommand);
  }, [isDesktop, isOverlayWindow]);

  useEffect(() => {
    if (!isDesktop || !isOverlayWindow) return;
    return overlayRepository.onOverlayCommand((command) => {
      window.dispatchEvent(new CustomEvent(OVERLAY_COMMAND_EVENT, { detail: command }));
    });
  }, [isDesktop, isOverlayWindow]);

  useEffect(() => {
    if (!isDesktop || isOverlayWindow) return;
    return overlayRepository.onOverlayAction((action: OverlayActionPayload) => {
      switch (action.type) {
        case 'toggle-mute':
          setIsMuted?.(!isMuted);
          break;
        case 'toggle-deafen':
          setIsDeafened?.(!isDeafened);
          break;
        case 'end-call':
          onEndCall?.();
          break;
        case 'return-to-call':
          onReturnToCall?.();
          break;
        case 'select-channel':
          onSelectChannel?.(action.channelId);
          break;
        case 'open-registered-games':
          onOpenRegisteredGames?.();
          break;
        case 'open-overlay-settings':
          onOpenOverlaySettings?.();
          break;
        case 'send-chat':
          Promise.resolve(onSendQuickMessage?.(action.content)).catch(() => {});
          break;
        case 'overlay-ready':
          setContextSyncToken((value) => value + 1);
          break;
      }
    });
  }, [
    isDesktop,
    isOverlayWindow,
    isMuted,
    isDeafened,
    setIsMuted,
    setIsDeafened,
    onEndCall,
    onReturnToCall,
    onSelectChannel,
    onOpenRegisteredGames,
    onOpenOverlaySettings,
    onSendQuickMessage,
    setContextSyncToken,
  ]);
}
