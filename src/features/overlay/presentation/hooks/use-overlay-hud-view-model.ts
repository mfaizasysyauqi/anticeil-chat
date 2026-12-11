import React, { useMemo } from 'react';
import { ANTICEIL_APPS } from '@/features/voice/data/voice-activities';
import type { usePermissionsSettings } from '@/features/user-settings/lib/permissions-evaluator';
import type { useOverlaySettings } from '@/features/overlay/presentation/hooks/use-overlay-settings';
import type {
  AppOverlayControllerProps,
  LiveCallParticipantInfo,
  OverlayNotificationItem,
  OverlayWidgetPosition,
} from '@/features/overlay/presentation/components/overlay-hud-types';

export interface UseOverlayHudViewModelParams {
  overlay: ReturnType<typeof useOverlaySettings>['overlay'];
  updateOverlay: ReturnType<typeof useOverlaySettings>['updateOverlay'];
  perms: ReturnType<typeof usePermissionsSettings>;
  channels: AppOverlayControllerProps['channels'];
  messages: AppOverlayControllerProps['messages'];
  activeChannel: AppOverlayControllerProps['activeChannel'];
  activeCallChannelId: AppOverlayControllerProps['activeCallChannelId'];
  selectedActivityAppId: AppOverlayControllerProps['selectedActivityAppId'];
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
}

export function useOverlayHudViewModel({
  overlay,
  updateOverlay,
  perms,
  channels,
  messages,
  activeChannel,
  activeCallChannelId,
  selectedActivityAppId,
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
    if (!selectedActivityAppId) return null;
    return ANTICEIL_APPS.find((a) => a.id === selectedActivityAppId) || null;
  }, [selectedActivityAppId]);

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

  const getPos = (id: string) => {
    const saved = overlay.widgetPositions?.[id];
    if (saved && typeof saved.x === 'number' && typeof saved.y === 'number') {
      return saved;
    }
    return DEFAULT_POSITIONS[id] || { x: 24, y: 80 };
  };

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
    (isUnlocked || (overlay.isVoiceWidgetPinned && Boolean(activeCallChannelId)));
  const showQuickActionsWidget = overlay.widgetQuickActions && isUnlocked;
  const showChatWidget = overlay.widgetChat && isUnlocked;
  const showActivityWidget = overlay.widgetActivity && isUnlocked;
  const showVideoWidget = overlay.widgetVideo && isUnlocked;
  const showStreamsWidget = overlay.widgetStreams && isUnlocked;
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

const DEFAULT_POSITIONS: Record<string, OverlayWidgetPosition> = {
  voice: { x: 20, y: 76 },
  quickActions: { x: 20, y: 318 },
  chat: { x: 300, y: 76 },
  activity: { x: 300, y: 354 },
  video: { x: 632, y: 76 },
  streams: { x: 632, y: 244 },
};
