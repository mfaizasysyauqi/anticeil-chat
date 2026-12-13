import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from '@/core/i18n/index';
import {
  gamesAppsApi,
  type LiveActivityPresence,
  type RegisteredGame,
} from '@/shared/api/user-settings/games-apps-api';
import { usePermissionsSettings } from '@/shared/hooks/permissions-evaluator';
import { useOverlaySettings } from '@/shared/hooks/overlay/use-overlay-settings';
import { useOverlayRealtimeEvents } from '@/features/overlay/presentation/hooks/use-overlay-realtime-events';
import { overlayRepository } from '@/features/overlay/data/repositories/overlay-repository';
import { OverlayActivityWidget } from '@/features/overlay/presentation/components/overlay-activity-widget';
import { OverlayChatWidget } from '@/features/overlay/presentation/components/overlay-chat-widget';
import { OverlayWidgetDock } from '@/features/overlay/presentation/components/overlay-widget-dock';
import {
  OverlayStreamsWidget,
  OverlayVideoWidget,
} from '@/features/overlay/presentation/components/overlay-media-widgets';
import { OverlayNotificationStack } from '@/features/overlay/presentation/components/overlay-notification-stack';
import { OverlayQuickActionsWidget } from '@/features/overlay/presentation/components/overlay-quick-actions-widget';
import { OverlayVoiceWidget } from '@/features/overlay/presentation/components/overlay-voice-widget';
import type {
  AppOverlayControllerProps,
  LiveCallParticipantInfo,
  OverlayNotificationItem,
} from '@/features/overlay/presentation/components/overlay-hud-types';
import type {
  OverlayActionPayload,
  OverlayChatMessage,
  OverlayContextPayload,
} from '@/shared/contracts/overlay/overlay';
import { useOverlayNotifications } from '@/features/overlay/presentation/hooks/use-overlay-notifications';
import { useOverlayKeybinds } from '@/features/overlay/presentation/hooks/use-overlay-keybinds';
import { useOverlayHudViewModel } from '@/features/overlay/presentation/hooks/use-overlay-hud-view-model';
import { useOverlayInteractiveRegions } from '@/features/overlay/presentation/hooks/use-overlay-interactive-regions';
import { useOverlayWindowSync } from '@/features/overlay/presentation/hooks/use-overlay-window-sync';
import { useOverlayFrameRelay } from '@/features/overlay/presentation/hooks/use-overlay-frame-relay';
import { useFriendNowPlaying } from '@/features/overlay/presentation/hooks/use-friend-now-playing';
import { useRunningGameDetection } from '@/features/overlay/presentation/hooks/use-running-game-detection';
import { useOverlayOpenWidgets } from '@/features/overlay/presentation/hooks/use-overlay-open-widgets';

export type {
  AppOverlayControllerProps,
  LiveCallParticipantInfo,
  OverlayNotificationItem,
} from '@/features/overlay/presentation/components/overlay-hud-types';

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
  onOpenOverlaySettings,
}: AppOverlayControllerProps) {
  const { t } = useTranslation();
  const isLoggedIn = Boolean(currentUser?.id);
  const { overlay, customKeybinds, updateOverlay } = useOverlaySettings(isLoggedIn);
  const perms = usePermissionsSettings();

  const isOverlayAllowed = Boolean(overlay.enableOverlay || overlay.enableLegacyOverlay);
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [callParticipants, setCallParticipants] = useState<LiveCallParticipantInfo[]>([]);
  const [liveActivity, setLiveActivity] = useState<LiveActivityPresence | null>(null);
  const [registeredGames, setRegisteredGames] = useState<RegisteredGame[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [isSendingChat, setIsSendingChat] = useState(false);
  const { openWidgets, toggleWidget } = useOverlayOpenWidgets();
  const [syncedContext, setSyncedContext] = useState<OverlayContextPayload | null>(null);
  const [contextSyncToken, setContextSyncToken] = useState(0);

  const chatInputRef = useRef<HTMLInputElement | null>(null);
  const peerShareStateRef = useRef<Record<string, boolean>>({});
  const isDesktop = overlayRepository.isDesktopRuntime();
  const isOverlayWindow = overlayRepository.isOverlayWindow();

  const overlayActive = isLoggedIn && isOverlayAllowed;

  const effectiveIsMuted =
    isOverlayWindow && typeof syncedContext?.isMuted === 'boolean'
      ? syncedContext.isMuted
      : isMuted;
  const effectiveIsDeafened =
    isOverlayWindow && typeof syncedContext?.isDeafened === 'boolean'
      ? syncedContext.isDeafened
      : isDeafened;
  const effectiveParticipants =
    isOverlayWindow && syncedContext?.participants
      ? syncedContext.participants
      : callParticipants;

  const { notifications, setNotifications, pushOverlayNotification } = useOverlayNotifications({
    overlayActive,
    overlay,
    isDesktop: isDesktop && !isOverlayWindow,
    perms,
  });

  const forwardNotification = useCallback(
    (item: Omit<OverlayNotificationItem, 'id' | 'createdAt'>) => {
      pushOverlayNotification(item);
      if (isDesktop && !isOverlayWindow) {
        overlayRepository.emitOverlayNotification(item);
      }
    },
    [pushOverlayNotification, isDesktop, isOverlayWindow],
  );

  useEffect(() => {
    if (!isDesktop || !isOverlayWindow) return;
    return overlayRepository.onOverlayNotification((notification) => {
      pushOverlayNotification(notification);
    });
  }, [isDesktop, isOverlayWindow, pushOverlayNotification]);

  const recentMessages: OverlayChatMessage[] = useMemo(
    () =>
      messages.slice(-8).map((message) => ({
        id: message.id,
        senderId: message.senderId,
        senderName: message.senderName,
        content: message.content,
      })),
    [messages],
  );

  const hudMessages: OverlayChatMessage[] =
    isOverlayWindow && syncedContext?.recentMessages
      ? syncedContext.recentMessages
      : recentMessages;

  useOverlayInteractiveRegions({ isDesktop, isOverlayWindow, isUnlocked });

  useOverlayFrameRelay({
    enabled: isDesktop && overlayActive && overlay.enableOverlay,
    isOverlayWindow,
  });

  useOverlayWindowSync({
    isDesktop,
    isOverlayWindow,
    overlayActive,
    overlay,
    isUnlocked,
    setIsUnlocked,
    activeColonyId: activeColony?.id,
    activeChannelId: activeChannel?.id,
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
  });

  const runOrForward = (action: OverlayActionPayload, run: () => void) => {
    if (isOverlayWindow) {
      overlayRepository.emitOverlayAction(action);
      return;
    }
    run();
  };

  const handleReturnToCall = onReturnToCall
    ? () => runOrForward({ type: 'return-to-call' }, onReturnToCall)
    : undefined;

  const handleSelectChannel = (channelId: string) => {
    runOrForward({ type: 'select-channel', channelId }, () =>
      onSelectChannel?.(channelId),
    );
  };

  useOverlayKeybinds({
    overlayActive,
    customKeybinds,
    overlay,
    isUnlocked,
    setIsUnlocked,
    chatInputRef,
    activeChannel,
    pushOverlayNotification: forwardNotification,
    t,
  });

  useOverlayRealtimeEvents({
    overlayActive,
    socket,
    activeCallChannelId,
    currentUserId: currentUser?.id,
    callParticipants,
    peerShareStateRef,
    setCallParticipants,
    pushOverlayNotification: forwardNotification,
    gameDmsVisibility: perms.gameDmsVisibility,
    activeColonyId: activeColony?.id,
    currentActivityAppId: selectedActivityAppId,
    t,
  });

  useFriendNowPlaying({
    enabled: !isOverlayWindow && overlayActive && overlay.overlayNotifNowPlaying,
    pushNotification: forwardNotification,
    translate: t,
  });

  useRunningGameDetection({ enabled: isLoggedIn && !isOverlayWindow });

  useEffect(() => {
    if (!overlayActive || !isUnlocked || !overlay.widgetActivity) return;
    let active = true;
    Promise.all([gamesAppsApi.getActiveActivity(), gamesAppsApi.getRegisteredGames()])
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

  const {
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
  } = useOverlayHudViewModel({
    overlay,
    updateOverlay,
    perms,
    channels,
    messages: hudMessages,
    activeChannel,
    activeCallChannelId,
    selectedActivityAppId,
    currentUser,
    currentUserName,
    onSendQuickMessage: isOverlayWindow
      ? (content) => overlayRepository.emitOverlayAction({ type: 'send-chat', content })
      : onSendQuickMessage,
    isMuted: effectiveIsMuted,
    callParticipants: effectiveParticipants,
    notifications,
    setNotifications,
    isUnlocked,
    overlayActive,
    chatInput,
    setChatInput,
    isSendingChat,
    setIsSendingChat,
    openWidgets,
  });

  if (!shouldRender) {
    return null;
  }

  return createPortal(
    <>
      {isUnlocked && (
        <OverlayWidgetDock
          overlay={overlay}
          openWidgets={openWidgets}
          onToggleWidget={toggleWidget}
          opacity={opacity}
          isDesktop={isDesktop}
          onUpdateOverlay={updateOverlay}
          onOpenSettings={() =>
            runOrForward({ type: 'open-overlay-settings' }, () =>
              onOpenOverlaySettings?.(),
            )
          }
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
          isMuted={effectiveIsMuted}
          isDeafened={effectiveIsDeafened}
          activeCallChannelId={activeCallChannelId}
          onToggleMute={() =>
            runOrForward({ type: 'toggle-mute' }, () => setIsMuted?.(!isMuted))
          }
          onToggleDeafen={() =>
            runOrForward({ type: 'toggle-deafen' }, () => setIsDeafened?.(!isDeafened))
          }
          onEndCall={() => runOrForward({ type: 'end-call' }, () => onEndCall?.())}
          onPositionCommit={handleSaveWidgetPosition}
        />
      )}

      {showChatWidget && (
        <OverlayChatWidget
          opacity={opacity}
          position={getPos('chat')}
          activeChannel={activeChannel}
          channels={channels}
          onSelectChannel={handleSelectChannel}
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
          onReturnToCall={handleReturnToCall}
          onOpenRegisteredGames={
            onOpenRegisteredGames
              ? () =>
                  runOrForward(
                    { type: 'open-registered-games' },
                    onOpenRegisteredGames,
                  )
              : undefined
          }
          onCloseOverlay={() => setIsUnlocked(false)}
          onPositionCommit={handleSaveWidgetPosition}
        />
      )}

      {showVideoWidget && (
        <OverlayVideoWidget
          opacity={opacity}
          position={getPos('video')}
          participants={videoParticipants}
          onReturnToCall={handleReturnToCall}
          onCloseOverlay={() => setIsUnlocked(false)}
          onPositionCommit={handleSaveWidgetPosition}
        />
      )}

      {showStreamsWidget && (
        <OverlayStreamsWidget
          opacity={opacity}
          position={getPos('streams')}
          participants={streamParticipants}
          onReturnToCall={handleReturnToCall}
          onCloseOverlay={() => setIsUnlocked(false)}
          onPositionCommit={handleSaveWidgetPosition}
        />
      )}

      {hasVisibleNotifications && (
        <OverlayNotificationStack
          notifications={notifications}
          clickableLocked={clickableLocked}
          isUnlocked={isUnlocked}
          onSelectChannel={handleSelectChannel}
          onDismiss={handleDismissNotification}
        />
      )}
    </>,
    document.body,
  );
}
