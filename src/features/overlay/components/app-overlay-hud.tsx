import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  Mic,
  MicOff,
  Headphones,
  Pin,
  PinOff,
  Lock,
  Unlock,
  MessageSquare,
  Send,
  Gamepad2,
  Video,
  MonitorUp,
  PhoneOff,
  X,
  GripVertical,
  Bell,
  Sparkles,
  ExternalLink,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { LAYOUT_SIZES } from '@/core/constants/layout';
import { useTranslation } from '@/core/i18n';
import type { Colony, ColonyChannel, ColonyMessage } from '@/chat/chat-types';
import { gamesAppsApi, type LiveActivityPresence, type RegisteredGame } from '@/features/user-settings/api/games-apps-api';
import { ANTICEIL_APPS } from '@/features/voice/data/voice-activities';
import { usePermissionsSettings } from '@/features/user-settings/lib/permissions-evaluator';
import { DisplayNameText } from '@/features/profile/components/display-name-text';
import { useOverlaySettings } from '../hooks/use-overlay-settings';
import {
  OVERLAY_COMMAND_EVENT,
  desktopOverlayBridge,
  type OverlayCommandDetail,
} from '../api/overlay-api';
import { matchesKeybindEvent } from '../utils/keybind-utils';

export interface LiveCallParticipantInfo {
  socketId?: string;
  userId?: string;
  userName?: string;
  userAvatar?: string | null;
  hasVideo?: boolean;
  hasAudio?: boolean;
  isScreenSharing?: boolean;
  isSpeaking?: boolean;
}

export interface OverlayNotificationItem {
  id: string;
  category: 'messages' | 'welcome' | 'go-live' | 'game-activity' | 'now-playing';
  title: string;
  body: string;
  channelId?: string;
  createdAt: number;
}

export interface AppOverlayControllerProps {
  currentUser?: any;
  currentUserName: string;
  activeColony?: Colony | null;
  activeChannel?: ColonyChannel | null;
  channels: ColonyChannel[];
  messages: ColonyMessage[];
  activeCallChannelId: string | null;
  selectedActivityAppId: string | null;
  isMuted: boolean;
  setIsMuted?: (muted: boolean) => void;
  isDeafened: boolean;
  setIsDeafened?: (deafened: boolean) => void;
  socket?: any;
  onSendQuickMessage?: (content: string) => Promise<void> | void;
  onReturnToCall?: () => void;
  onEndCall?: () => void;
  onSelectChannel?: (channelId: string) => void;
  onOpenRegisteredGames?: () => void;
}

const DEFAULT_POSITIONS: Record<string, { x: number; y: number }> = {
  voice: { x: 20, y: 76 },
  quickActions: { x: 20, y: 318 },
  chat: { x: 300, y: 76 },
  activity: { x: 300, y: 354 },
  video: { x: 632, y: 76 },
  streams: { x: 632, y: 244 },
};

function DraggableWidgetCard({
  widgetId,
  title,
  icon,
  position,
  opacity,
  lockedMode,
  clickableWhenLocked,
  onPositionCommit,
  headerActions,
  className,
  children,
}: {
  widgetId: string;
  title: string;
  icon: React.ReactNode;
  position: { x: number; y: number };
  opacity: number;
  lockedMode: boolean;
  clickableWhenLocked: boolean;
  onPositionCommit: (widgetId: string, pos: { x: number; y: number }) => void;
  headerActions?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  const [dragPos, setDragPos] = useState<{ x: number; y: number } | null>(null);
  const startRef = useRef<{ ptrX: number; ptrY: number; origX: number; origY: number } | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);

  const minWidth = LAYOUT_SIZES.OVERLAY_WIDGET_MIN_WIDTH_PX;
  const activePos = dragPos || position;
  const clampedLeft =
    typeof window !== 'undefined'
      ? Math.max(8, Math.min(window.innerWidth - minWidth, activePos.x))
      : activePos.x;
  const clampedTop =
    typeof window !== 'undefined'
      ? Math.max(56, Math.min(window.innerHeight - 140, activePos.y))
      : activePos.y;

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lockedMode) return;
    e.preventDefault();
    startRef.current = {
      ptrX: e.clientX,
      ptrY: e.clientY,
      origX: clampedLeft,
      origY: clampedTop,
    };

    const onMove = (ev: PointerEvent) => {
      if (!startRef.current) return;
      const dx = ev.clientX - startRef.current.ptrX;
      const dy = ev.clientY - startRef.current.ptrY;
      setDragPos({
        x: Math.max(8, Math.min(window.innerWidth - minWidth, startRef.current.origX + dx)),
        y: Math.max(56, Math.min(window.innerHeight - 120, startRef.current.origY + dy)),
      });
    };

    const onUp = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      if (!startRef.current) return;
      const dx = ev.clientX - startRef.current.ptrX;
      const dy = ev.clientY - startRef.current.ptrY;
      const finalPos = {
        x: Math.round(Math.max(8, Math.min(window.innerWidth - minWidth, startRef.current.origX + dx))),
        y: Math.round(Math.max(56, Math.min(window.innerHeight - 120, startRef.current.origY + dy))),
      };
      startRef.current = null;
      setDragPos(null);
      onPositionCommit(widgetId, finalPos);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  return (
    <div
      ref={cardRef}
      style={{
        left: `${clampedLeft}px`,
        top: `${clampedTop}px`,
        opacity: opacity / 100,
      }}
      className={cn(
        'fixed z-[75] rounded-2xl border border-border/80 bg-popover/95 text-popover-foreground backdrop-blur-md shadow-2xl transition-shadow select-none',
        lockedMode
          ? clickableWhenLocked
            ? 'pointer-events-auto'
            : 'pointer-events-none'
          : 'pointer-events-auto ring-1 ring-primary/35',
        className,
      )}
    >
      <div
        onPointerDown={handlePointerDown}
        className={cn(
          'flex items-center justify-between gap-2 px-3 py-2 border-b border-border/50 text-[11px] font-bold tracking-wide text-muted-foreground',
          !lockedMode && 'cursor-grab active:cursor-grabbing hover:text-foreground',
        )}
      >
        <div className="flex items-center gap-1.5 min-w-0 truncate">
          {!lockedMode && <GripVertical className="w-3.5 h-3.5 text-muted-foreground/70 shrink-0" />}
          {icon}
          <span className="truncate uppercase">{title}</span>
        </div>
        {headerActions && <div className="flex items-center gap-1 shrink-0">{headerActions}</div>}
      </div>
      <div className="p-3">{children}</div>
    </div>
  );
}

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

  // Sync Desktop Tauri Always-on-Top window state
  useEffect(() => {
    if (!isDesktop) return;
    const shouldPinWindow = Boolean(
      overlayActive &&
        overlay.alwaysOnTopDesktop &&
        (isUnlocked || (overlay.isVoiceWidgetPinned && activeCallChannelId)),
    );
    void desktopOverlayBridge.setAlwaysOnTop(shouldPinWindow);
  }, [isDesktop, overlayActive, overlay.alwaysOnTopDesktop, overlay.isVoiceWidgetPinned, isUnlocked, activeCallChannelId]);

  // Global keyboard shortcut listener (`overlayLockKeybind` + `Activate Overlay Chat`) & overlay commands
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

  // Listen to live call participants & realtime Socket events
  useEffect(() => {
    if (!overlayActive || !socket) return;

    const handleCallState = (data: { channelId?: string; participants?: LiveCallParticipantInfo[] }) => {
      if (!data?.channelId || data.channelId !== activeCallChannelId) return;
      if (Array.isArray(data.participants)) {
        setCallParticipants(data.participants);
      }
    };

    const handlePeerMedia = (data: {
      socketId?: string;
      userId?: string;
      hasVideo?: boolean;
      hasAudio?: boolean;
      isScreenSharing?: boolean;
      isSpeaking?: boolean;
    }) => {
      if (!data) return;
      const key = String(data.userId || data.socketId || '');
      if (key && data.isScreenSharing && !peerShareStateRef.current[key]) {
        peerShareStateRef.current[key] = true;
        pushOverlayNotification({
          category: 'go-live',
          title: t('Go Live di Panggilan'),
          body: t('Rekan panggilan mulai membagikan layar.'),
          channelId: activeCallChannelId || undefined,
        });
      } else if (key && data.isScreenSharing === false) {
        peerShareStateRef.current[key] = false;
      }

      setCallParticipants((prev) =>
        prev.map((p) =>
          (data.socketId && p.socketId === data.socketId) ||
          (data.userId && p.userId === data.userId)
            ? {
                ...p,
                hasVideo: data.hasVideo ?? p.hasVideo,
                hasAudio: data.hasAudio ?? p.hasAudio,
                isScreenSharing: data.isScreenSharing ?? p.isScreenSharing,
                isSpeaking: data.isSpeaking ?? p.isSpeaking,
              }
            : p,
        ),
      );
    };

    const handleChatMessage = (msg: any) => {
      if (!msg || msg.senderId === currentUser?.id) return;
      const isDmMsg = Boolean(msg.channelId?.startsWith('dm-') || msg.channelId?.startsWith('gdm-'));
      if (isDmMsg) {
        if (perms.gameDmsVisibility === 'none') return;
        if (
          perms.gameDmsVisibility === 'game-players' &&
          !callParticipants.some((p) => p.userId === msg.senderId)
        ) {
          return;
        }
      }
      const preview = String(msg.content || '').trim() || t('Mengirim lampiran');
      pushOverlayNotification({
        category: 'messages',
        title: msg.senderName || t('Pesan Baru'),
        body: preview.slice(0, 90),
        channelId: msg.channelId,
      });
    };

    const handleActivityEvent = (data: any) => {
      if (!data || data.fromUserId === currentUser?.id) return;
      if (data.action === 'ACTIVITY_LAUNCH' || data.action === 'START_ACTIVITY') {
        const appTitle = data.payload?.appName || data.payload?.appId || 'Activity';
        pushOverlayNotification({
          category: 'game-activity',
          title: t('Aktivitas Dimulai'),
          body: `${appTitle}`,
          channelId: data.channelId,
        });
      }
    };

    const handleFriendSync = (e: Event) => {
      const detail = (e as CustomEvent<any>).detail;
      if (!detail) return;
      pushOverlayNotification({
        category: 'welcome',
        title: t('Aktivitas Pertemanan'),
        body: detail.senderName
          ? `${detail.senderName} berinteraksi dengan Anda.`
          : t('Pembaruan pertemanan baru diterima.'),
      });
    };

    socket.on('COMMUNITY_CALL_STATE', handleCallState);
    socket.on('COMMUNITY_CALL_PEER_MEDIA_UPDATED', handlePeerMedia);
    socket.on('COMMUNITY_CHAT_MESSAGE', handleChatMessage);
    socket.on('COMMUNITY_CALL_ACTIVITY_EVENT', handleActivityEvent);
    window.addEventListener('anticeil_friends_socket_sync', handleFriendSync);

    return () => {
      socket.off('COMMUNITY_CALL_STATE', handleCallState);
      socket.off('COMMUNITY_CALL_PEER_MEDIA_UPDATED', handlePeerMedia);
      socket.off('COMMUNITY_CHAT_MESSAGE', handleChatMessage);
      socket.off('COMMUNITY_CALL_ACTIVITY_EVENT', handleActivityEvent);
      window.removeEventListener('anticeil_friends_socket_sync', handleFriendSync);
    };
  }, [overlayActive, socket, activeCallChannelId, currentUser?.id, pushOverlayNotification, t]);

  // Load real Activity & Registered Games whenever unlocked overlay opens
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

  const handleSaveWidgetPosition = (widgetId: string, pos: { x: number; y: number }) => {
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

  return createPortal(
    <>
      {/* Unlocked Edit Mode Backdrop + Top Control Bar */}
      {isUnlocked && (
        <div className="fixed inset-0 z-[74] bg-backdrop backdrop-blur-[2px]">
          <div className="fixed top-3 left-1/2 -translate-x-1/2 z-[76] w-[min(96vw,740px)] rounded-2xl border border-border bg-popover/95 px-3.5 py-2 shadow-2xl flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-primary/15 text-primary border border-primary/30 text-[10px] font-bold uppercase tracking-wider">
                <Sparkles className="w-3 h-3" />
                <span>{overlay.enableLegacyOverlay && !overlay.enableOverlay ? t('Legacy Overlay') : t('App Overlay')}</span>
              </span>
              <span className="text-[11px] text-muted-foreground hidden sm:inline">
                {t('Seret widget untuk mengatur posisi')}
              </span>
            </div>

            <div className="flex items-center gap-2.5 flex-wrap">
              <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                <span>{opacity}%</span>
                <input
                  type="range"
                  min={55}
                  max={100}
                  value={opacity}
                  onChange={(e) => updateOverlay({ overlayOpacity: Number(e.target.value) })}
                  className="w-16 accent-primary cursor-pointer"
                  aria-label={t('Transparansi Overlay')}
                />
              </div>

              {isDesktop && (
                <Button
                  type="button"
                  size="sm"
                  variant={overlay.alwaysOnTopDesktop ? 'default' : 'outline'}
                  onClick={() => updateOverlay({ alwaysOnTopDesktop: !overlay.alwaysOnTopDesktop })}
                  className="h-7 px-2.5 text-[11px] cursor-pointer"
                >
                  {t('Always on Top')}
                </Button>
              )}

              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => setIsUnlocked(false)}
                className="h-7 px-2.5 text-[11px] font-semibold gap-1.5 cursor-pointer"
              >
                <Lock className="w-3 h-3" />
                <span>{overlay.overlayLockKeybind}</span>
              </Button>

              <Button
                type="button"
                size="icon"
                variant="ghost"
                onClick={() => setIsUnlocked(false)}
                className="h-7 w-7 text-muted-foreground hover:text-foreground cursor-pointer"
                title={t('Tutup')}
              >
                <X className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* 1. Voice Widget */}
      {showVoiceWidget && (
        <DraggableWidgetCard
          widgetId="voice"
          title={activeCallChannel?.name || t('Voice Widget')}
          icon={<Headphones className="w-3.5 h-3.5 text-success-text shrink-0" />}
          position={getPos('voice')}
          opacity={opacity}
          lockedMode={!isUnlocked}
          clickableWhenLocked={clickableLocked}
          onPositionCommit={handleSaveWidgetPosition}
          className={LAYOUT_SIZES.OVERLAY_CARD_SM}
          headerActions={
            (isUnlocked || clickableLocked) && (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => updateOverlay({ isVoiceWidgetPinned: !overlay.isVoiceWidgetPinned })}
                  className={cn(
                    'h-5 w-5 rounded flex items-center justify-center transition-colors cursor-pointer',
                    overlay.isVoiceWidgetPinned
                      ? 'bg-primary/20 text-primary'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                  title={overlay.isVoiceWidgetPinned ? t('Pinned') : t('Unpinned')}
                >
                  {overlay.isVoiceWidgetPinned ? <Pin className="w-3 h-3" /> : <PinOff className="w-3 h-3" />}
                </button>
                {!isUnlocked && (
                  <button
                    type="button"
                    onClick={() => setIsUnlocked(true)}
                    className="h-5 w-5 rounded flex items-center justify-center text-muted-foreground hover:text-foreground cursor-pointer"
                    title={t('Buka Pengaturan Overlay')}
                  >
                    <Unlock className="w-3 h-3" />
                  </button>
                )}
              </div>
            )
          }
        >
          {activeCallChannelId && effectiveCallParticipants.length > 0 ? (
            <div className="space-y-2">
              {effectiveCallParticipants.map((p, idx) => {
                const name = p.userName || t('Anggota');
                const showName =
                  overlay.overlayDisplayNames === 'Always' ||
                  (overlay.overlayDisplayNames === 'Only While Speaking' && Boolean(p.isSpeaking));
                return (
                  <div key={p.userId || p.socketId || idx} className="flex items-center gap-2">
                    <div
                      className={cn(
                        'rounded-full bg-muted flex items-center justify-center overflow-hidden shrink-0 border border-border/70',
                        overlay.overlayAvatarSize === 'Large' ? 'size-8' : 'size-6',
                        p.isSpeaking && 'ring-2 ring-success',
                      )}
                    >
                      {p.userAvatar ? (
                        <img src={p.userAvatar} alt={name} className="size-full object-cover" />
                      ) : (
                        <span className="text-[11px] font-bold text-foreground">
                          {name.charAt(0).toUpperCase()}
                        </span>
                      )}
                    </div>
                    {showName && (
                      <DisplayNameText
                        name={name}
                        userId={p.userId}
                        className={cn(
                          'text-xs truncate flex-1',
                          p.isSpeaking ? 'font-bold text-success-text' : 'font-medium text-foreground/90',
                        )}
                      />
                    )}
                    {p.hasAudio === false && (
                      <MicOff className="w-3.5 h-3.5 text-destructive-text shrink-0 ml-auto" />
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="space-y-2 py-1 text-center">
              <div className="text-xs text-muted-foreground">
                {t('Belum terhubung ke panggilan suara aktif.')}
              </div>
            </div>
          )}
        </DraggableWidgetCard>
      )}

      {/* 2. Quick Actions Widget */}
      {showQuickActionsWidget && (
        <DraggableWidgetCard
          widgetId="quickActions"
          title={t('Quick Actions')}
          icon={<Mic className="w-3.5 h-3.5 text-primary shrink-0" />}
          position={getPos('quickActions')}
          opacity={opacity}
          lockedMode={false}
          clickableWhenLocked
          onPositionCommit={handleSaveWidgetPosition}
          className={LAYOUT_SIZES.OVERLAY_CARD_SM}
        >
          <div className="flex items-center justify-between gap-2">
            <Button
              type="button"
              size="sm"
              variant={isMuted ? 'destructive' : 'secondary'}
              onClick={() => setIsMuted?.(!isMuted)}
              className="flex-1 h-8 text-xs gap-1.5 cursor-pointer"
            >
              {isMuted ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
              <span>{isMuted ? t('Unmute') : t('Mute')}</span>
            </Button>

            <Button
              type="button"
              size="sm"
              variant={isDeafened ? 'destructive' : 'secondary'}
              onClick={() => setIsDeafened?.(!isDeafened)}
              className="flex-1 h-8 text-xs gap-1.5 cursor-pointer"
            >
              <Headphones className="w-3.5 h-3.5" />
              <span>{isDeafened ? t('Undeaf') : t('Deaf')}</span>
            </Button>

            {activeCallChannelId && onEndCall && (
              <Button
                type="button"
                size="icon"
                variant="destructive"
                onClick={onEndCall}
                className="h-8 w-8 shrink-0 cursor-pointer"
                title={t('Putus Panggilan')}
              >
                <PhoneOff className="w-3.5 h-3.5" />
              </Button>
            )}
          </div>
        </DraggableWidgetCard>
      )}

      {/* 3. Mini Chat Widget */}
      {showChatWidget && (
        <DraggableWidgetCard
          widgetId="chat"
          title={activeChannel ? `#${activeChannel.name}` : t('Overlay Chat')}
          icon={<MessageSquare className="w-3.5 h-3.5 text-info-text shrink-0" />}
          position={getPos('chat')}
          opacity={opacity}
          lockedMode={false}
          clickableWhenLocked
          onPositionCommit={handleSaveWidgetPosition}
          className={LAYOUT_SIZES.OVERLAY_CARD_MD}
        >
          <div className="space-y-2.5">
            <div className="max-h-40 overflow-y-auto custom-scrollbar space-y-1.5 pr-1">
              {isOverlayDmHidden ? (
                <div className="text-[11px] text-warning-text/90 italic py-4 text-center px-2">
                  {t('DM disembunyikan di dalam overlay game sesuai pengaturan Game Terhubung.')}
                </div>
              ) : recentChannelMessages.length === 0 ? (
                <div className="text-[11px] text-muted-foreground italic py-4 text-center">
                  {t('Belum ada pesan di channel ini.')}
                </div>
              ) : (
                recentChannelMessages.map((m) => (
                  <div key={m.id} className="text-xs leading-snug bg-muted/40 rounded-lg px-2.5 py-1.5">
                    <span className="font-bold text-primary mr-1.5">{m.senderName}:</span>
                    <span className="text-foreground/90 break-words">{m.content}</span>
                  </div>
                ))
              )}
            </div>

            {activeChannel && onSendQuickMessage && (
              <form onSubmit={handleSendMiniChat} className="flex items-center gap-1.5">
                <Input
                  ref={chatInputRef}
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder={t('Kirim ke #{{channel}}...', { channel: activeChannel.name })}
                  className="h-8 text-xs bg-muted/50"
                />
                <Button
                  type="submit"
                  size="icon"
                  disabled={isSendingChat || !chatInput.trim()}
                  className="h-8 w-8 shrink-0 cursor-pointer"
                  title={t('Kirim')}
                >
                  <Send className="w-3.5 h-3.5" />
                </Button>
              </form>
            )}
          </div>
        </DraggableWidgetCard>
      )}

      {/* 4. Activity Widget */}
      {showActivityWidget && (
        <DraggableWidgetCard
          widgetId="activity"
          title={t('Activity')}
          icon={<Gamepad2 className="w-3.5 h-3.5 text-warning-text shrink-0" />}
          position={getPos('activity')}
          opacity={opacity}
          lockedMode={false}
          clickableWhenLocked
          onPositionCommit={handleSaveWidgetPosition}
          className={LAYOUT_SIZES.OVERLAY_CARD_MD}
        >
          <div className="space-y-2.5">
            {runningAppMeta || liveActivity ? (
              <div className="p-2.5 rounded-xl bg-muted/40 border border-border/60 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-bold text-foreground truncate">
                    {runningAppMeta?.title || liveActivity?.title}
                  </div>
                  <div className="text-[11px] text-muted-foreground truncate">
                    {runningAppMeta?.tagline || liveActivity?.subtitle || activeColony?.name || t('Sedang berjalan')}
                  </div>
                </div>
                {onReturnToCall && (
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setIsUnlocked(false);
                      onReturnToCall();
                    }}
                    className="h-7 px-2.5 text-[11px] shrink-0 cursor-pointer"
                  >
                    <ExternalLink className="w-3 h-3 mr-1" />
                    {t('Buka')}
                  </Button>
                )}
              </div>
            ) : registeredGames.length > 0 ? (
              <div className="space-y-1.5">
                {registeredGames.slice(0, 3).map((g) => (
                  <div
                    key={g.id}
                    className="flex items-center justify-between text-xs px-2.5 py-1.5 rounded-lg bg-muted/40"
                  >
                    <span className="truncate font-medium">
                      {g.icon || '🎮'} {g.name}
                    </span>
                    <span className="text-[10px] text-muted-foreground shrink-0">{g.lastPlayed}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-xs text-muted-foreground text-center py-2">
                {t('Belum ada game/aktivitas terdaftar.')}
              </div>
            )}

            {onOpenRegisteredGames && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  setIsUnlocked(false);
                  onOpenRegisteredGames();
                }}
                className="w-full h-7 text-[11px] cursor-pointer"
              >
                {t('Kelola Game Terdaftar')}
              </Button>
            )}
          </div>
        </DraggableWidgetCard>
      )}

      {/* 5. Video Widget */}
      {showVideoWidget && (
        <DraggableWidgetCard
          widgetId="video"
          title={t('Video')}
          icon={<Video className="w-3.5 h-3.5 text-accent-cyan-text shrink-0" />}
          position={getPos('video')}
          opacity={opacity}
          lockedMode={false}
          clickableWhenLocked
          onPositionCommit={handleSaveWidgetPosition}
          className={LAYOUT_SIZES.OVERLAY_CARD_SM}
        >
          {videoParticipants.length > 0 ? (
            <div className="space-y-2">
              {videoParticipants.map((p, idx) => (
                <div
                  key={p.userId || p.socketId || idx}
                  className="flex items-center justify-between text-xs bg-muted/40 rounded-lg px-2.5 py-1.5"
                >
                  <DisplayNameText name={p.userName || t('Peserta')} userId={p.userId} className="truncate font-medium" />
                  <span className="text-[10px] text-accent-cyan-text font-bold">{t('CAM ON')}</span>
                </div>
              ))}
              {onReturnToCall && (
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setIsUnlocked(false);
                    onReturnToCall();
                  }}
                  className="w-full h-7 text-[11px] cursor-pointer"
                >
                  {t('Buka Panggung Video')}
                </Button>
              )}
            </div>
          ) : (
            <div className="text-xs text-muted-foreground text-center py-2">
              {t('Tidak ada kamera aktif saat ini.')}
            </div>
          )}
        </DraggableWidgetCard>
      )}

      {/* 6. Streams Widget */}
      {showStreamsWidget && (
        <DraggableWidgetCard
          widgetId="streams"
          title={t('Streams')}
          icon={<MonitorUp className="w-3.5 h-3.5 text-accent-purple-text shrink-0" />}
          position={getPos('streams')}
          opacity={opacity}
          lockedMode={false}
          clickableWhenLocked
          onPositionCommit={handleSaveWidgetPosition}
          className={LAYOUT_SIZES.OVERLAY_CARD_SM}
        >
          {streamParticipants.length > 0 ? (
            <div className="space-y-2">
              {streamParticipants.map((p, idx) => (
                <div
                  key={p.userId || p.socketId || idx}
                  className="flex items-center justify-between text-xs bg-muted/40 rounded-lg px-2.5 py-1.5"
                >
                  <DisplayNameText name={p.userName || t('Streamer')} userId={p.userId} className="truncate font-medium" />
                  <span className="text-[10px] text-destructive-text font-extrabold uppercase">{t('LIVE')}</span>
                </div>
              ))}
              {onReturnToCall && (
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setIsUnlocked(false);
                    onReturnToCall();
                  }}
                  className="w-full h-7 text-[11px] cursor-pointer"
                >
                  {t('Tonton Stream')}
                </Button>
              )}
            </div>
          ) : (
            <div className="text-xs text-muted-foreground text-center py-2">
              {t('Tidak ada screen share aktif.')}
            </div>
          )}
        </DraggableWidgetCard>
      )}

      {/* 7. Overlay Notifications Stack */}
      {hasVisibleNotifications && (
        <div
          className={cn(
            'fixed top-16 right-4 z-[77] w-72 space-y-2',
            clickableLocked || isUnlocked ? 'pointer-events-auto' : 'pointer-events-none',
          )}
        >
          {notifications.map((n) => (
            <div
              key={n.id}
              onClick={() => {
                if (n.channelId && (clickableLocked || isUnlocked)) {
                  onSelectChannel?.(n.channelId);
                  setNotifications((prev) => prev.filter((x) => x.id !== n.id));
                }
              }}
              className={cn(
                'rounded-xl border border-border/80 bg-popover/95 backdrop-blur-md p-3 shadow-xl flex items-start gap-2.5 animate-in slide-in-from-right-4',
                (clickableLocked || isUnlocked) && 'cursor-pointer hover:border-primary/60',
              )}
            >
              <Bell className="w-4 h-4 text-primary shrink-0 mt-0.5" />
              <div className="min-w-0 flex-1">
                <div className="text-xs font-bold text-foreground truncate">{n.title}</div>
                <div className="text-[11px] text-muted-foreground line-clamp-2">{n.body}</div>
              </div>
              {(clickableLocked || isUnlocked) && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setNotifications((prev) => prev.filter((x) => x.id !== n.id));
                  }}
                  className="text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </>,
    document.body,
  );
}
