import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from '@/core/i18n';
import { gamesAppsApi, type LiveActivityPresence, type RegisteredGame } from '@/features/user-settings/api/games-apps-api';
import { ANTICEIL_APPS } from '@/features/voice/data/voice-activities';
import { usePermissionsSettings } from '@/features/user-settings/lib/permissions-evaluator';
import { useOverlaySettings } from '../hooks/use-overlay-settings';
import { useOverlayRealtimeEvents } from '../hooks/use-overlay-realtime-events';
import {
  OVERLAY_COMMAND_EVENT,
  desktopOverlayBridge,
  type OverlayCommandDetail,
} from '../api/overlay-api';
import { matchesKeybindEvent } from '../utils/keybind-utils';
import { OverlayActivityWidget } from './overlay-activity-widget';
import { OverlayChatWidget } from './overlay-chat-widget';
import { OverlayEditToolbar } from './overlay-edit-toolbar';
import { OverlayStreamsWidget, OverlayVideoWidget } from './overlay-media-widgets';
import { OverlayNotificationStack } from './overlay-notification-stack';
import { OverlayQuickActionsWidget } from './overlay-quick-actions-widget';
import { OverlayVoiceWidget } from './overlay-voice-widget';
import type {
  AppOverlayControllerProps,
  LiveCallParticipantInfo,
  OverlayNotificationItem,
  OverlayWidgetPosition,
} from './overlay-hud-types';

export type {
  AppOverlayControllerProps,
  LiveCallParticipantInfo,
  OverlayNotificationItem,
} from './overlay-hud-types';

const DEFAULT_POSITIONS: Record<string, OverlayWidgetPosition> = {
  voice: { x: 20, y: 76 },
  quickActions: { x: 20, y: 318 },
  chat: { x: 300, y: 76 },
  activity: { x: 300, y: 354 },
  video: { x: 632, y: 76 },
  streams: { x: 632, y: 244 },
};

export function AppOverlayController({
  currentUser,
  currentUserName,
  activeColony,
  activeChannel,
  channels,
  messages,
  activeCallChannelId,
  selectedActivityAppId,
  isMuted,
  setIsMuted,
  isDeafened,
  setIsDeafened,
  socket,
  onSendQuickMessage,
  onReturnToCall,
  onEndCall,
  onSelectChannel,
  onOpenRegisteredGames,
}: AppOverlayControllerProps) {
  const { t } = useTranslation();
  const isLoggedIn = Boolean(currentUser?.id);
  const { overlay, customKeybinds, updateOverlay } = useOverlaySettings(isLoggedIn);
  const perms = usePermissionsSettings();

  const isOverlayAllowed = Boolean(overlay.enableOverlay || overlay.enableLegacyOverlay);
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [callParticipants, setCallParticipants] = useState<LiveCallParticipantInfo[]>([]);
  const [notifications, setNotifications] = useState<OverlayNotificationItem[]>([]);
  const [liveActivity, setLiveActivity] = useState<LiveActivityPresence | null>(null);
  const [registeredGames, setRegisteredGames] = useState<RegisteredGame[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [isSendingChat, setIsSendingChat] = useState(false);

  const chatInputRef = useRef<HTMLInputElement | null>(null);
  const peerShareStateRef = useRef<Record<string, boolean>>({});
  const isDesktop = desktopOverlayBridge.isDesktopRuntime();

  const overlayActive = isLoggedIn && isOverlayAllowed;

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
        void desktopOverlayBridge.sendNativeNotification(notif.title, notif.body);
      }

      window.setTimeout(() => {
        setNotifications((prev) => prev.filter((n) => n.id !== notif.id));
      }, 5000);
    },
    [overlayActive, overlay, isDesktop, perms.allowGameDmsAndInvites, perms.gameDmsVisibility],
  );

  useEffect(() => {
    if (!isDesktop) return;
    const shouldPinWindow = Boolean(
      overlayActive &&
        overlay.alwaysOnTopDesktop &&
        (isUnlocked || (overlay.isVoiceWidgetPinned && activeCallChannelId)),
    );
    void desktopOverlayBridge.setAlwaysOnTop(shouldPinWindow);
  }, [isDesktop, overlayActive, overlay.alwaysOnTopDesktop, overlay.isVoiceWidgetPinned, isUnlocked, activeCallChannelId]);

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

  useOverlayRealtimeEvents({
    overlayActive,
    socket,
    activeCallChannelId,
    currentUserId: currentUser?.id,
    callParticipants,
    peerShareStateRef,
    setCallParticipants,
    pushOverlayNotification,
    gameDmsVisibility: perms.gameDmsVisibility,
    t,
  });

  useEffect(() => {
    if (!overlayActive || !isUnlocked || !overlay.widgetActivity) return;
    let active = true;
    void Promise.all([gamesAppsApi.getActiveActivity(), gamesAppsApi.getRegisteredGames()])
      .then(([act, games]) => {
        if (!active) return;
        setLiveActivity(act);
        setRegisteredGames(games);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [overlayActive, isUnlocked, overlay.widgetActivity]);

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

  if (
    !overlayActive ||
    typeof document === 'undefined' ||
    (!isUnlocked && !showVoiceWidget && !hasVisibleNotifications)
  ) {
    return null;
  }

  const opacity = Math.min(100, Math.max(55, Number(overlay.overlayOpacity) || 92));
  const clickableLocked = Boolean(overlay.enableClickableRegions);

  const handleDismissNotification = (id: string) => {
    setNotifications((prev) => prev.filter((x) => x.id !== id));
  };

  return createPortal(
    <>
      {isUnlocked && (
        <OverlayEditToolbar
          overlay={overlay}
          opacity={opacity}
          isDesktop={isDesktop}
          onUpdateOverlay={updateOverlay}
          onLock={() => setIsUnlocked(false)}
        />
      )}

      {showVoiceWidget && (
        <OverlayVoiceWidget
          overlay={overlay}
          opacity={opacity}
          position={getPos('voice')}
          isUnlocked={isUnlocked}
          clickableLocked={clickableLocked}
          activeCallChannelId={activeCallChannelId}
          activeCallChannel={activeCallChannel}
          participants={effectiveCallParticipants}
          onPositionCommit={handleSaveWidgetPosition}
          onTogglePin={() => updateOverlay({ isVoiceWidgetPinned: !overlay.isVoiceWidgetPinned })}
          onUnlock={() => setIsUnlocked(true)}
        />
      )}

      {showQuickActionsWidget && (
        <OverlayQuickActionsWidget
          opacity={opacity}
          position={getPos('quickActions')}
          isMuted={isMuted}
          isDeafened={isDeafened}
          activeCallChannelId={activeCallChannelId}
          onToggleMute={() => setIsMuted?.(!isMuted)}
          onToggleDeafen={() => setIsDeafened?.(!isDeafened)}
          onEndCall={onEndCall}
          onPositionCommit={handleSaveWidgetPosition}
        />
      )}

      {showChatWidget && (
        <OverlayChatWidget
          opacity={opacity}
          position={getPos('chat')}
          activeChannel={activeChannel}
          isOverlayDmHidden={isOverlayDmHidden}
          recentChannelMessages={recentChannelMessages}
          chatInput={chatInput}
          chatInputRef={chatInputRef}
          isSendingChat={isSendingChat}
          canSend={Boolean(onSendQuickMessage)}
          onChatInputChange={setChatInput}
          onSubmit={handleSendMiniChat}
          onPositionCommit={handleSaveWidgetPosition}
        />
      )}

      {showActivityWidget && (
        <OverlayActivityWidget
          opacity={opacity}
          position={getPos('activity')}
          runningAppMeta={runningAppMeta}
          liveActivity={liveActivity}
          activeColony={activeColony}
          registeredGames={registeredGames}
          onReturnToCall={onReturnToCall}
          onOpenRegisteredGames={onOpenRegisteredGames}
          onCloseOverlay={() => setIsUnlocked(false)}
          onPositionCommit={handleSaveWidgetPosition}
        />
      )}

      {showVideoWidget && (
        <OverlayVideoWidget
          opacity={opacity}
          position={getPos('video')}
          participants={videoParticipants}
          onReturnToCall={onReturnToCall}
          onCloseOverlay={() => setIsUnlocked(false)}
          onPositionCommit={handleSaveWidgetPosition}
        />
      )}

      {showStreamsWidget && (
        <OverlayStreamsWidget
          opacity={opacity}
          position={getPos('streams')}
          participants={streamParticipants}
          onReturnToCall={onReturnToCall}
          onCloseOverlay={() => setIsUnlocked(false)}
          onPositionCommit={handleSaveWidgetPosition}
        />
      )}

      {hasVisibleNotifications && (
        <OverlayNotificationStack
          notifications={notifications}
          clickableLocked={clickableLocked}
          isUnlocked={isUnlocked}
          onSelectChannel={onSelectChannel}
          onDismiss={handleDismissNotification}
        />
      )}
    </>,
    document.body,
  );
}
