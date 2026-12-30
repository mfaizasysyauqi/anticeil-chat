import React, { useMemo } from 'react';
import { getAntApp } from '@/shared/contracts/ant-apps/ant-apps-registry';
import type { usePermissionsSettings } from '@/shared/hooks/permissions-evaluator';
import type { useOverlaySettings } from '@/shared/hooks/overlay/use-overlay-settings';
import type {
  AppOverlayControllerProps,
  LiveCallParticipantInfo,
  OverlayNotificationItem,
  OverlayWidgetPosition,
} from '@/features/overlay/presentation/components/overlay-hud-types';
import { resolveOverlayWidgetPosition } from '@/features/overlay/domain/usecases/resolve-overlay-widget-position';
import { isOverlayWindowMode } from '@/shared/utils/overlay-window';
import type { OverlayChatMessage } from '@/shared/contracts/overlay/overlay';

export interface UseOverlayHudViewModelParams {
  overlay: ReturnType<typeof useOverlaySettings>['overlay'];
  updateOverlay: ReturnType<typeof useOverlaySettings>['updateOverlay'];
  perms: ReturnType<typeof usePermissionsSettings>;
  channels: AppOverlayControllerProps['channels'];
  messages: OverlayChatMessage[];
  activeChannel: AppOverlayControllerProps['activeChannel'];
  activeCallChannelId: AppOverlayControllerProps['activeCallChannelId'];
  selectedAntAppId: AppOverlayControllerProps['selectedAntAppId'];
  currentUser: AppOverlayControllerProps['currentUser'];
  currentUserName: AppOverlayControllerProps['currentUserName'];
  onSendQuickMessage: AppOverlayControllerProps['onSendQuickMessage'];
  isMuted: AppOverlayControllerProps['isMuted'];
  callParticipants: LiveCallParticipantInfo[];
  notifications: OverlayNotificationItem[];
  setNotifications: React.Dispatch<React.SetStateAction<OverlayNotificationItem[]>>;
  isUnlocked: boolean;
  overlayActive: boolean;
  chatInput: string;
  setChatInput: React.Dispatch<React.SetStateAction<string>>;
  isSendingChat: boolean;
  setIsSendingChat: React.Dispatch<React.SetStateAction<boolean>>;
  openWidgets: Record<string, boolean>;
}

export function useOverlayHudViewModel({
  overlay,
  updateOverlay,
  perms,
  channels,
  messages,
  activeChannel,
  activeCallChannelId,
  selectedAntAppId,
  currentUser,
  currentUserName,
  onSendQuickMessage,
  isMuted,
  callParticipants,
  notifications,
  setNotifications,
  isUnlocked,
  overlayActive,
  chatInput,
  setChatInput,
  isSendingChat,
  setIsSendingChat,
  openWidgets,
}: UseOverlayHudViewModelParams) {
  const effectiveCallParticipants = useMemo<LiveCallParticipantInfo[]>(() => {
    const base: LiveCallParticipantInfo[] =
      callParticipants.length > 0
        ? callParticipants
        : activeCallChannelId
        ? [
            {
              userId: currentUser?.id || 'self',
              userName: currentUserName,
              userAvatar: currentUser?.imageUrl || currentUser?.avatar || null,
              hasAudio: !isMuted,
              hasVideo: false,
              isScreenSharing: false,
              isSpeaking: !isMuted,
            },
          ]
        : [];
    if (overlay.overlayDisplayUsers === 'Only While Speaking') {
      return base.filter((p) => p.isSpeaking || p.userId === currentUser?.id);
    }
    return base;
  }, [
    callParticipants,
    activeCallChannelId,
    currentUser,
    currentUserName,
    isMuted,
    overlay.overlayDisplayUsers,
  ]);

  const activeCallChannel = useMemo(
    () => channels.find((c) => c.id === activeCallChannelId) || null,
    [channels, activeCallChannelId],
  );

  const runningAppMeta = useMemo(() => {
    if (!selectedAntAppId) return null;
    return getAntApp(selectedAntAppId) || null;
  }, [selectedAntAppId]);

  const isOverlayChannelDm = Boolean(
    activeChannel?.isDirectMessage ||
      activeChannel?.category === 'DIRECT MESSAGES' ||
      activeChannel?.id?.startsWith('dm-') ||
      activeChannel?.id?.startsWith('gdm-'),
  );

  const isOverlayDmHidden = Boolean(isOverlayChannelDm && perms.gameDmsVisibility === 'none');

  const recentChannelMessages = useMemo(() => {
    if (isOverlayDmHidden) return [];
    const list = messages || [];
    if (isOverlayChannelDm && perms.gameDmsVisibility === 'game-players') {
      const playerIds = new Set(
        [currentUser?.id, ...callParticipants.map((p) => p.userId)].filter(Boolean),
      );
      return list.filter((m) => m.senderId && playerIds.has(m.senderId)).slice(-6);
    }
    return list.slice(-6);
  }, [messages, isOverlayDmHidden, isOverlayChannelDm, perms.gameDmsVisibility, callParticipants, currentUser?.id]);

  const videoParticipants = useMemo(
    () => callParticipants.filter((p) => p.hasVideo),
    [callParticipants],
  );
  const streamParticipants = useMemo(
    () => callParticipants.filter((p) => p.isScreenSharing),
    [callParticipants],
  );

  const getPos = (id: string) =>
    resolveOverlayWidgetPosition({
      widgetId: id,
      savedPositions: overlay.widgetPositions,
    });

  const handleSaveWidgetPosition = (widgetId: string, pos: OverlayWidgetPosition) => {
    updateOverlay({
      widgetPositions: {
        ...(overlay.widgetPositions || {}),
        [widgetId]: pos,
      },
    });
  };

  const handleSendMiniChat = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = chatInput.trim();
    if (!text || isSendingChat || !onSendQuickMessage) return;
    setIsSendingChat(true);
    try {
      await onSendQuickMessage(text);
      setChatInput('');
    } finally {
      setIsSendingChat(false);
    }
  };

  const showVoiceWidget =
    overlay.widgetVoice &&
    (isUnlocked
      ? Boolean(openWidgets.voice)
      : isOverlayWindowMode() && overlay.isVoiceWidgetPinned && Boolean(activeCallChannelId));
  const showQuickActionsWidget =
    overlay.widgetQuickActions && isUnlocked && Boolean(openWidgets.quickActions);
  const showChatWidget = overlay.widgetChat && isUnlocked && Boolean(openWidgets.chat);
  const showActivityWidget =
    overlay.widgetActivity && isUnlocked && Boolean(openWidgets.activity);
  const showVideoWidget = overlay.widgetVideo && isUnlocked && Boolean(openWidgets.video);
  const showStreamsWidget =
    overlay.widgetStreams && isUnlocked && Boolean(openWidgets.streams);
  const hasVisibleNotifications = overlay.widgetNotifications && notifications.length > 0;

  const shouldRender = Boolean(
    overlayActive &&
      typeof document !== 'undefined' &&
      (isUnlocked || showVoiceWidget || hasVisibleNotifications),
  );

  const opacity = Math.min(100, Math.max(55, Number(overlay.overlayOpacity) || 92));
  const clickableLocked = Boolean(overlay.enableClickableRegions);

  const handleDismissNotification = (id: string) => {
    setNotifications((prev) => prev.filter((x) => x.id !== id));
  };

  return {
    effectiveCallParticipants,
    activeCallChannel,
    runningAppMeta,
    isOverlayDmHidden,
    recentChannelMessages,
    videoParticipants,
    streamParticipants,
    getPos,
    handleSaveWidgetPosition,
    handleSendMiniChat,
    showVoiceWidget,
    showQuickActionsWidget,
    showChatWidget,
    showActivityWidget,
    showVideoWidget,
    showStreamsWidget,
    hasVisibleNotifications,
    shouldRender,
    opacity,
    clickableLocked,
    handleDismissNotification,
  };
}
