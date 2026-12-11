import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from '@/core/i18n/index';
import { gamesAppsApi, type LiveActivityPresence, type RegisteredGame } from '@/features/user-settings/data/datasources/games-apps-api';
import { usePermissionsSettings } from '@/features/user-settings/lib/permissions-evaluator';
import { useOverlaySettings } from '@/features/overlay/presentation/hooks/use-overlay-settings';
import { useOverlayRealtimeEvents } from '@/features/overlay/presentation/hooks/use-overlay-realtime-events';
import { desktopOverlayBridge } from '@/features/overlay/data/datasources/overlay-api';
import { OverlayActivityWidget } from '@/features/overlay/presentation/components/overlay-activity-widget';
import { OverlayChatWidget } from '@/features/overlay/presentation/components/overlay-chat-widget';
import { OverlayEditToolbar } from '@/features/overlay/presentation/components/overlay-edit-toolbar';
import { OverlayStreamsWidget, OverlayVideoWidget } from '@/features/overlay/presentation/components/overlay-media-widgets';
import { OverlayNotificationStack } from '@/features/overlay/presentation/components/overlay-notification-stack';
import { OverlayQuickActionsWidget } from '@/features/overlay/presentation/components/overlay-quick-actions-widget';
import { OverlayVoiceWidget } from '@/features/overlay/presentation/components/overlay-voice-widget';
import type {
  AppOverlayControllerProps,
  LiveCallParticipantInfo,
} from '@/features/overlay/presentation/components/overlay-hud-types';
import { useOverlayNotifications } from '@/features/overlay/presentation/hooks/use-overlay-notifications';
import { useOverlayKeybinds } from '@/features/overlay/presentation/hooks/use-overlay-keybinds';
import { useOverlayHudViewModel } from '@/features/overlay/presentation/hooks/use-overlay-hud-view-model';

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

  const chatInputRef = useRef<HTMLInputElement | null>(null);
  const peerShareStateRef = useRef<Record<string, boolean>>({});
  const isDesktop = desktopOverlayBridge.isDesktopRuntime();

  const overlayActive = isLoggedIn && isOverlayAllowed;

  const { notifications, setNotifications, pushOverlayNotification } = useOverlayNotifications({
    overlayActive,
    overlay,
    isDesktop,
    perms,
  });

  useEffect(() => {
    if (!isDesktop) return;
    const shouldPinWindow = Boolean(
      overlayActive &&
        overlay.alwaysOnTopDesktop &&
        (isUnlocked || (overlay.isVoiceWidgetPinned && activeCallChannelId)),
    );
    void desktopOverlayBridge.setAlwaysOnTop(shouldPinWindow);
  }, [isDesktop, overlayActive, overlay.alwaysOnTopDesktop, overlay.isVoiceWidgetPinned, isUnlocked, activeCallChannelId]);

  useOverlayKeybinds({
    overlayActive,
    customKeybinds,
    overlay,
    isUnlocked,
    setIsUnlocked,
    chatInputRef,
    activeChannel,
    pushOverlayNotification,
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
  });

  if (!shouldRender) {
    return null;
  }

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
