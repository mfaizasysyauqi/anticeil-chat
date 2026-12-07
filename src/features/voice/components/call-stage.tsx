import React, { useState, useEffect } from 'react';
import { Socket } from 'socket.io-client';
import {
  Volume2,
  MessageSquare,
  Menu,
  Maximize2,
  Sparkles,
  Minus,
  X,
  ShieldCheck,
  ShieldOff,
  Copy,
} from 'lucide-react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { CommunityAvatar } from '@/chat/chat-avatar';
import { ColonyChannel, Colony } from '@/chat/chat-types';
import { cn } from '@/lib/utils';
import { CHANNEL_HORIZONTAL_PADDING } from '@/lib/layout-constants';
import { toast } from 'sonner';

import { useCallWebRTC } from '../hooks/use-call-webrtc';
import { RemoteAudioView } from './video-views';
import { CallParticipantGrid } from './call-participant-grid';
import { CallControlsBar } from './call-controls-bar';
import { ActivityLauncherDialog } from './activity-launcher-dialog';
import { VoiceInviteDialog } from './voice-invite-dialog';
import { PiPCallStage } from './pip-call-stage';
import { ActivityFilmstrip } from './activity-filmstrip';
import { ActivityStage } from './activities/activity-stage';
import { AtlasCopilotStage } from './activities/atlas-copilot-stage';
import { MagneticFloatingCollapseButton } from '@/components/ui/magnetic-floating-collapse-button';
import { ActivityAppBar, YouTubeBadgeIcon } from '@/features/apps/components/activity-app-bar';
import { useTranslation } from '@/core/i18n/i18n-context';
import { gamesAppsApi } from '@/features/user-settings/api/games-apps-api';

export { YouTubeBadgeIcon };

export interface CallStageProps {
  channel: ColonyChannel;
  activeColony?: Colony | null;
  currentUser: {
    id?: string;
    firstName?: string;
    lastName?: string;
    email?: string;
    imageUrl?: string | null;
  } | null | undefined;
  isPlusOrAbove: boolean;
  socket: Socket | null;
  isCallActive: boolean;
  isPiP: boolean;
  initialAppId?: string | null;
  isChatOpen?: boolean;
  onToggleChat?: () => void;
  onToggleActivity?: (open?: boolean) => void;
  onActivityChange?: (appId: string | null) => void;
  onTogglePiP: () => void;
  onEndCall: () => void;
  onNavigateToBilling?: () => void;
  onOpenMobileChannels?: () => void;
}

export type CommunityCallStageProps = CallStageProps;

export function CallStage({
  channel,
  activeColony,
  currentUser,
  isPlusOrAbove,
  socket,
  isCallActive,
  isPiP,
  initialAppId,
  isChatOpen,
  onToggleChat,
  onToggleActivity,
  onActivityChange,
  onTogglePiP,
  onEndCall,
  onNavigateToBilling,
  onOpenMobileChannels,
}: CommunityCallStageProps) {
  const { t } = useTranslation();
  // Invite Modal state
  const [isInviteVoiceOpen, setIsInviteVoiceOpen] = useState(false);
  const [copiedVoiceCallLink, setCopiedVoiceCallLink] = useState(false);
  const [isTheaterMode, setIsTheaterMode] = useState(false);
  const [isAppLauncherOpen, setIsAppLauncherOpen] = useState(false);
  const [isFilmstripCollapsed, setIsFilmstripCollapsed] = useState(false);
  const isFloatingAiAppId = (id: string | null | undefined): boolean =>
    id === 'atlas-copilot' || id === 'atlas-interview' || id === 'atlas-live-dub';

  const resolveFloatingPreset = (
    id: string | null | undefined
  ): 'warm_up' | 'interview' | 'live_dub' | 'full_assist' =>
    id === 'atlas-live-dub' ? 'live_dub' : 'interview';

  const [floatingAiApp, setFloatingAiApp] = useState<'atlas-copilot' | null>(() =>
    isFloatingAiAppId(initialAppId) ? 'atlas-copilot' : null,
  );
  const [floatingPreset, setFloatingPreset] = useState<
    'warm_up' | 'interview' | 'live_dub' | 'full_assist'
  >(() => resolveFloatingPreset(initialAppId));
  const [isFloatingPopupOpen, setIsFloatingPopupOpen] = useState(() =>
    isFloatingAiAppId(initialAppId),
  );
  const isStandaloneChannel =
    channel.colonyId === 'standalone' || String(channel.id || '').startsWith('standalone-');
  const prevVoiceChannelIdRef = React.useRef<string>(channel.id);
  const prevInitialAppIdRef = React.useRef<string | null | undefined>(initialAppId);

  // WebRTC & Media hook
  const {
    localStream,
    screenStream,
    isMuted,
    isVideoOff,
    isScreenSharing,
    isSpeakingLocal,
    participants,
    currentUserName,
    totalInCall,
    isVoiceE2eeActive,
    voiceTransportMode,
    voiceVerificationCode,
    activeAppId,
    currentActiveApp,
    isAnyoneScreenSharing,
    screenSharePeer,
    activeScreenStream,
    callInviteUrl,
    isUpgradeModalOpen,
    setIsUpgradeModalOpen,
    handleToggleMute,
    handleToggleVideo,
    handleToggleScreenShare,
    handleLaunchApp,
    handleStopActivity,
    cameraPreviewStream,
    confirmCameraPreview,
    cancelCameraPreview,
  } = useCallWebRTC({
    channel,
    activeColony,
    currentUser,
    isPlusOrAbove,
    socket,
    isCallActive,
    initialAppId,
    onToggleActivity,
    onActivityChange,
  });

  const isFloatingStageBypass = channel.type === 'voice' && isFloatingAiAppId(activeAppId);
  const stageAppId = isFloatingStageBypass ? null : activeAppId;
  const stageActiveApp = isFloatingStageBypass ? null : currentActiveApp;

  // Keep Atlas Copilot as a floating overlay pop-up so it automatically opens in
  // the Voice Channel without replacing the main call stage or remounting CallStage.
  useEffect(() => {
    const initialChanged = prevInitialAppIdRef.current !== initialAppId;
    prevInitialAppIdRef.current = initialAppId;
    const incoming = isFloatingAiAppId(activeAppId)
      ? activeAppId
      : initialChanged && isFloatingAiAppId(initialAppId)
        ? initialAppId
        : null;
    if (incoming) {
      setFloatingAiApp('atlas-copilot');
      setFloatingPreset(resolveFloatingPreset(incoming));
      setIsFloatingPopupOpen(true);
    }
  }, [activeAppId, initialAppId]);

  // Automatically close floating AI app when leaving or switching away from the voice channel
  useEffect(() => {
    const switchedChannel = channel.id !== prevVoiceChannelIdRef.current;
    if (channel.type !== 'voice' || switchedChannel) {
      prevVoiceChannelIdRef.current = channel.id;
      if (channel.type === 'voice' && (isFloatingAiAppId(initialAppId) || isFloatingAiAppId(activeAppId))) {
        return;
      }
      setFloatingAiApp(null);
      setIsFloatingPopupOpen(false);
      void gamesAppsApi.setActiveActivity(null);
    }
  }, [channel.id, channel.type, initialAppId, activeAppId]);

  // Sync floating AI app presence to database
  useEffect(() => {
    if (channel.type !== 'voice') return;
    if (floatingAiApp === 'atlas-copilot') {
      void gamesAppsApi.setActiveActivity({
        appId: 'atlas-copilot',
        title: t('Atlas Copilot'),
        subtitle: isStandaloneChannel ? t('Mode Standalone') : t('Di {{channel}}', { channel: channel.name }),
        icon: '✨',
        type: 'app',
      });
    }
  }, [floatingAiApp, channel.type, channel.name, isStandaloneChannel, t]);

  const handleLaunchVoiceApp = (appId: string) => {
    if (isFloatingAiAppId(appId)) {
      setFloatingAiApp('atlas-copilot');
      setFloatingPreset(resolveFloatingPreset(appId));
      setIsFloatingPopupOpen(true);
      return;
    }
    handleLaunchApp(appId);
  };

  const handleCopyCallLink = () => {
    setIsInviteVoiceOpen(true);
  };

  const handleExecuteCopyCallLink = () => {
    if (callInviteUrl) {
      navigator.clipboard.writeText(callInviteUrl);
      setCopiedVoiceCallLink(true);
      toast.success(
        activeAppId
          ? t('Link panggilan & aktivitas {{title}} disalin!', {
              title: currentActiveApp?.title || '',
            })
          : t('Link panggilan berhasil disalin!'),
      );
      setTimeout(() => setCopiedVoiceCallLink(false), 2500);
    }
  };

  const handleToggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  };

  if (!isCallActive) return null;

  // Render Floating Picture-in-Picture Mini Stage
  if (isPiP) {
    return (
      <PiPCallStage
        channel={channel}
        totalInCall={totalInCall}
        activeAppId={stageAppId}
        currentActiveApp={stageActiveApp}
        isScreenSharing={isScreenSharing}
        screenStream={screenStream}
        screenSharePeer={screenSharePeer}
        isVideoOff={isVideoOff}
        localStream={localStream}
        currentUserName={currentUserName}
        currentUser={currentUser}
        isSpeakingLocal={isSpeakingLocal}
        isMuted={isMuted}
        participants={participants}
        onTogglePiP={onTogglePiP}
        onEndCall={onEndCall}
        handleToggleMute={handleToggleMute}
        handleToggleVideo={handleToggleVideo}
      />
    );
  }

  // Render Full Discord Stage View
  return (
    <div className="w-full h-full flex-1 min-h-0 flex flex-col bg-background text-foreground select-none relative overflow-hidden group/stage">
      {/* Discord Top Stage App Bar */}
      {!isTheaterMode && stageAppId !== null && stageActiveApp ? (
        <ActivityAppBar
          app={stageActiveApp}
          onClose={() => {
            handleStopActivity();
            if (channel.type !== 'voice') {
              onEndCall();
            }
          }}
          onToggleTheaterMode={() => setIsTheaterMode(true)}
          onCopyLink={handleExecuteCopyCallLink}
          isChatOpen={isChatOpen}
          onToggleChat={onToggleChat}
          onOpenMobileChannels={onOpenMobileChannels}
          horizontalPadding={CHANNEL_HORIZONTAL_PADDING}
        />
      ) : !isTheaterMode && channel.type === 'voice' ? (
        <div className={cn('h-12 w-full flex items-center justify-between bg-background select-none shrink-0 z-20', CHANNEL_HORIZONTAL_PADDING)}>
          <div className="flex items-center gap-2 min-w-0">
            {onOpenMobileChannels && (
              <button
                type="button"
                onClick={onOpenMobileChannels}
                className="md:hidden h-8 w-8 flex items-center justify-center rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors mr-0.5 cursor-pointer shrink-0"
                title={t('Buka Menu Sidebar')}
                aria-label={t('Buka Menu Sidebar')}
              >
                <Menu className="w-5 h-5 text-foreground" />
              </button>
            )}
            <Volume2 className="w-5 h-5 text-muted-foreground shrink-0" />
            <span className="text-sm font-bold text-foreground truncate max-w-[140px] sm:max-w-[200px]">
              {channel.name}
            </span>
            <Popover>
              <PopoverTrigger asChild>
                <button
                  type="button"
                  className={cn(
                    'inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border transition-colors cursor-pointer shrink-0',
                    isStandaloneChannel
                      ? 'border-accent-cyan/40 text-accent-cyan-text bg-accent-cyan/10 hover:border-accent-cyan/70'
                      : isVoiceE2eeActive
                        ? 'border-success/40 text-success-text bg-transparent hover:border-success/70'
                        : voiceTransportMode === 'dtls_srtp'
                          ? 'border-info/35 text-info-text bg-transparent hover:border-info/60'
                          : 'border-border text-muted-foreground bg-transparent hover:border-foreground/40',
                  )}
                  title={
                    isStandaloneChannel
                      ? t('Mode Standalone — berjalan di luar voice channel mana pun')
                      : isVoiceE2eeActive
                        ? t('Voice & Video End-to-End Encrypted (DAVE Protocol)')
                        : voiceTransportMode === 'dtls_srtp'
                          ? t('Media terenkripsi transport DTLS-SRTP (DAVE E2EE aktif pada LiveKit SFU)')
                          : t('Voice E2EE Dinonaktifkan')
                  }
                >
                  {isStandaloneChannel ? (
                    <Sparkles className="w-3 h-3 shrink-0" />
                  ) : isVoiceE2eeActive || voiceTransportMode === 'dtls_srtp' ? (
                    <ShieldCheck className="w-3 h-3 shrink-0" />
                  ) : (
                    <ShieldOff className="w-3 h-3 shrink-0" />
                  )}
                  <span className="hidden sm:inline">
                    {isStandaloneChannel
                      ? t('Standalone')
                      : isVoiceE2eeActive
                        ? 'DAVE E2EE'
                        : voiceTransportMode === 'dtls_srtp'
                          ? 'DTLS-SRTP'
                          : t('E2EE Off')}
                  </span>
                </button>
              </PopoverTrigger>
              <PopoverContent align="start" className="w-72 p-3.5 space-y-2.5 text-xs">
                {isStandaloneChannel ? (
                  <>
                    <div className="flex items-center gap-2 font-bold text-foreground">
                      <Sparkles className="w-4 h-4 text-accent-cyan-text shrink-0" />
                      <span>{t('Mode Standalone (Non-Channel)')}</span>
                    </div>
                    <p className="text-[11px] text-muted-foreground leading-relaxed">
                      {t('Anda menggunakan panggung voice secara standalone tanpa bergabung ke voice channel Colony mana pun. Kamera, mikrofon, screen share, dan Atlas Copilot tetap aktif secara lokal.')}
                    </p>
                  </>
                ) : (
                  <>
                    <div className="flex items-center gap-2 font-bold text-foreground">
                      {isVoiceE2eeActive ? (
                        <ShieldCheck className="w-4 h-4 text-success-text shrink-0" />
                      ) : voiceTransportMode === 'dtls_srtp' ? (
                        <ShieldCheck className="w-4 h-4 text-info-text shrink-0" />
                      ) : (
                        <ShieldOff className="w-4 h-4 text-muted-foreground shrink-0" />
                      )}
                      <span>
                        {isVoiceE2eeActive
                          ? t('Voice & Video E2EE Aktif (DAVE)')
                          : voiceTransportMode === 'dtls_srtp'
                            ? t('Enkripsi Transport DTLS-SRTP')
                            : t('Voice E2EE Nonaktif')}
                      </span>
                    </div>
                    <p className="text-[11px] text-muted-foreground leading-relaxed">
                      {isVoiceE2eeActive
                        ? t('Audio, video, dan screen share terenkripsi ujung-ke-ujung. Pesan teks tetap tidak memakai E2EE agar sistem moderasi dan bot tetap berjalan.')
                        : voiceTransportMode === 'dtls_srtp'
                          ? t('Koneksi WebRTC peer-to-peer ini terenkripsi transport DTLS-SRTP. Frame E2EE penuh (DAVE Protocol) aktif otomatis pada saluran LiveKit SFU.')
                          : t('Aktifkan Voice End-to-end Encryption di Data & Privasi untuk mengenkripsi panggilan suara & video.')}
                    </p>
                    {isVoiceE2eeActive && voiceVerificationCode && (
                      <div className="p-2.5 rounded-lg border border-border bg-muted/30 space-y-1.5">
                        <div className="flex items-center justify-between text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                          <span>{t('Kode Verifikasi Panggilan')}</span>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard?.writeText(voiceVerificationCode);
                              toast.success(t('Kode verifikasi suara disalin!'));
                            }}
                            className="inline-flex items-center gap-1 text-primary hover:underline cursor-pointer"
                          >
                            <Copy className="w-2.5 h-2.5" />
                            {t('Salin')}
                          </button>
                        </div>
                        <div className="font-mono text-[11px] font-bold text-foreground tracking-wider break-words">
                          {voiceVerificationCode}
                        </div>
                      </div>
                    )}
                  </>
                )}
              </PopoverContent>
            </Popover>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div className="flex items-center -space-x-1.5 overflow-hidden">
              {participants
                .filter(
                  (p) =>
                    p.userId !== currentUser?.id &&
                    p.socketId !== socket?.id &&
                    (!p.userName || p.userName.toLowerCase() !== currentUserName.toLowerCase())
                )
                .slice(0, 3)
                .map((p) => (
                  <CommunityAvatar
                    key={p.socketId}
                    name={p.userName}
                    imageUrl={p.userAvatar}
                    size={24}
                    showStatus={false}
                    tooltipText={p.userName}
                    className="ring-2 ring-background shrink-0"
                  />
                ))}
              <CommunityAvatar
                name={currentUserName}
                imageUrl={currentUser?.imageUrl}
                size={24}
                showStatus={false}
                tooltipText={`${currentUserName} (Anda)`}
                className="ring-2 ring-background shrink-0"
              />
            </div>

            <TooltipProvider delayDuration={150}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    onClick={() => {
                      if (onToggleChat) {
                        onToggleChat();
                      } else if (isStandaloneChannel) {
                        toast.info(t('Mode Standalone: tidak terhubung ke channel mana pun.'));
                      } else if (onToggleActivity) {
                        onToggleActivity();
                      } else {
                        toast.info(t('Obrolan teks suara'));
                      }
                    }}
                    className={cn(
                      'p-1.5 rounded-lg transition-colors cursor-pointer',
                      isChatOpen
                        ? 'bg-primary/20 text-primary'
                        : 'text-muted-foreground hover:text-foreground hover:bg-muted/60',
                    )}
                  >
                    <MessageSquare className="w-4 h-4" />
                  </button>
                </TooltipTrigger>
                <TooltipContent side="bottom" className="text-xs font-semibold">
                  {isChatOpen ? t('Sembunyikan Obrolan') : t('Buka Obrolan Suara')}
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </div>
        </div>
      ) : null}

      {/* Main Call Stage Content */}
      {stageAppId !== null && stageActiveApp ? (
        <div
          className={cn(
            'flex-1 min-h-0 flex flex-col overflow-hidden bg-background relative w-full h-full rounded-none border-0',
            isTheaterMode && 'fixed inset-0 z-50 w-screen h-screen'
          )}
        >
          {isTheaterMode && (
            <MagneticFloatingCollapseButton
              onCollapse={() => setIsTheaterMode(false)}
              tooltipText="Keluar Mode Sinematik (ESC)"
            />
          )}

          <div className="flex-1 min-h-0 w-full flex flex-col overflow-hidden relative rounded-none border-0">
            <ActivityStage
              key={stageAppId}
              activeAppId={stageAppId}
              currentActiveApp={stageActiveApp}
              channel={channel}
              activeColony={activeColony}
              currentUserName={currentUserName}
              currentUser={currentUser}
              participants={participants}
              totalInCall={totalInCall}
              socket={socket}
              onStopActivity={handleStopActivity}
              isScreenSharing={isScreenSharing}
              screenStream={activeScreenStream || screenStream}
              onToggleScreenShare={handleToggleScreenShare}
            />
          </div>

          {!isTheaterMode && channel.type === 'voice' && (
            <ActivityFilmstrip
              isFilmstripCollapsed={isFilmstripCollapsed}
              onToggleFilmstrip={() => setIsFilmstripCollapsed(!isFilmstripCollapsed)}
              totalInCall={totalInCall}
              isVideoOff={isVideoOff}
              localStream={localStream}
              currentUserName={currentUserName}
              currentUser={currentUser}
              isSpeakingLocal={isSpeakingLocal}
              isMuted={isMuted}
              participants={participants}
              isScreenSharing={isScreenSharing}
              screenStream={screenStream}
              onCopyCallLink={handleCopyCallLink}
            />
          )}
        </div>
      ) : (
        <CallParticipantGrid
          isAnyoneScreenSharing={isAnyoneScreenSharing}
          activeScreenStream={activeScreenStream}
          isScreenSharing={isScreenSharing}
          screenSharePeer={screenSharePeer}
          handleToggleScreenShare={handleToggleScreenShare}
          isVideoOff={isVideoOff}
          localStream={localStream}
          currentUserName={currentUserName}
          currentUser={currentUser}
          isSpeakingLocal={isSpeakingLocal}
          isMuted={isMuted}
          participants={participants}
          setIsInviteVoiceOpen={setIsInviteVoiceOpen}
          setIsAppLauncherOpen={setIsAppLauncherOpen}
        />
      )}

      {/* Discord Bottom Control Dock */}
      <CallControlsBar
        isTextChannel={channel.type !== 'voice'}
        channelId={channel.id}
        socket={isStandaloneChannel ? null : socket}
        participants={participants}
        currentUser={currentUser}
        currentUserName={currentUserName}
        isSpeakingLocal={isSpeakingLocal}
        isMuted={isMuted}
        isVideoOff={isVideoOff}
        isScreenSharing={isScreenSharing}
        activeAppId={stageAppId}
        currentActiveApp={stageActiveApp}
        isChatOpen={isChatOpen}
        onToggleMute={handleToggleMute}
        onToggleVideo={handleToggleVideo}
        onToggleScreenShare={handleToggleScreenShare}
        onOpenInvite={() => setIsInviteVoiceOpen(true)}
        onOpenAppLauncher={() => setIsAppLauncherOpen(true)}
        isAppLauncherOpen={isAppLauncherOpen}
        onAppLauncherOpenChange={setIsAppLauncherOpen}
        onLaunchApp={handleLaunchVoiceApp}
        onStopActivity={handleStopActivity}
        activeColony={activeColony}
        onCopyCallLink={handleCopyCallLink}
        onEndCall={onEndCall}
        onTogglePiP={onTogglePiP}
        onToggleFullscreen={handleToggleFullscreen}
        onToggleChat={() => {
          if (onToggleChat) {
            onToggleChat();
          } else if (onToggleActivity) {
            onToggleActivity();
          } else {
            onTogglePiP();
          }
        }}
      />

      {/* Activities Launcher Modal */}
      <ActivityLauncherDialog
        open={isAppLauncherOpen}
        onOpenChange={setIsAppLauncherOpen}
        activeAppId={stageAppId}
        currentActiveApp={stageActiveApp}
        onLaunchApp={handleLaunchVoiceApp}
        onStopActivity={handleStopActivity}
        isUpgradeModalOpen={isUpgradeModalOpen}
        setIsUpgradeModalOpen={setIsUpgradeModalOpen}
        onNavigateToBilling={onNavigateToBilling}
        activeColony={activeColony}
      />

      {/* Voice/Video Call Invite Modal */}
      <VoiceInviteDialog
        open={isInviteVoiceOpen}
        onOpenChange={setIsInviteVoiceOpen}
        channel={channel}
        activeColony={activeColony}
        callInviteUrl={callInviteUrl}
        copiedVoiceCallLink={copiedVoiceCallLink}
        onCopyCallLink={handleExecuteCopyCallLink}
        currentActiveApp={currentActiveApp}
      />
      {/* Single Magnetic Drag-and-Drop Floating Button (only shown when an AI app is active in Voice Channel) */}
      {channel.type === 'voice' && !isTheaterMode && floatingAiApp !== null && (
        <MagneticFloatingCollapseButton
          onCollapse={() => setIsFloatingPopupOpen((v) => !v)}
          enableEscape={false}
          initialY={typeof window !== 'undefined' ? Math.max(100, window.innerHeight - 112) : 400}
          icon={<Sparkles className="w-5 h-5 text-accent-cyan-text pointer-events-none" />}
          tooltipText={t('Atlas Copilot (Klik untuk buka/minimize, drag ke tepi layar)')}
          className="border-accent-cyan/50 hover:border-accent-cyan"
        />
      )}

      {/* Floating AI Pop-up Window (Kept mounted while minimized so recordings & socket sync persist) */}
      {channel.type === 'voice' && !isTheaterMode && floatingAiApp !== null && (
        <div
          className={cn(
            'fixed md:absolute bottom-32 right-4 z-40 w-[440px] max-w-[calc(100vw-2rem)] h-[min(560px,calc(100vh-12rem))] rounded-2xl border border-border bg-background shadow-2xl overflow-hidden flex flex-col animate-in fade-in slide-in-from-bottom-3 duration-150',
            !isFloatingPopupOpen && 'hidden',
          )}
        >
          <div className="absolute top-2.5 right-2.5 z-50 flex items-center gap-1">
            <button
              type="button"
              onClick={() => setIsFloatingPopupOpen(false)}
              className="w-7 h-7 rounded-lg bg-muted/80 hover:bg-muted text-muted-foreground hover:text-foreground flex items-center justify-center cursor-pointer transition-colors"
              title={t('Minimize ke Floating Button')}
            >
              <Minus className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setFloatingAiApp(null);
                setIsFloatingPopupOpen(false);
                if (isFloatingAiAppId(activeAppId)) {
                  handleStopActivity();
                } else {
                  void gamesAppsApi.setActiveActivity(null);
                }
              }}
              className="w-7 h-7 rounded-lg bg-muted/80 hover:bg-destructive/20 text-muted-foreground hover:text-destructive flex items-center justify-center cursor-pointer transition-colors"
              title={t('Tutup Aplikasi')}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex-1 min-h-0 w-full overflow-hidden">
            <AtlasCopilotStage
              channel={channel}
              participants={participants}
              initialPreset={floatingPreset}
              isFloating={true}
            />
          </div>
        </div>
      )}

      {/* Continuous Audio Streams for Remote Participants */}
      {participants.map((p) => (
        <RemoteAudioView key={`call-audio-${p.socketId}`} stream={p.stream} isMuted={!p.hasAudio} />
      ))}

      {/* Always Preview Video Modal */}
      {cameraPreviewStream && (
        <div className="fixed inset-0 z-50 bg-backdrop backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-card border border-border p-4 space-y-4 shadow-2xl">
            <div className="text-sm font-bold text-foreground">
              {t('Camera Active Preview')}
            </div>
            <div className="aspect-video w-full rounded-xl bg-scrim overflow-hidden border border-border">
              <video
                autoPlay
                playsInline
                muted
                ref={(el) => {
                  if (el && el.srcObject !== cameraPreviewStream) {
                    el.srcObject = cameraPreviewStream;
                  }
                }}
                className="w-full h-full object-cover -scale-x-100"
              />
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={cancelCameraPreview}
                className="px-3.5 py-2 rounded-lg text-xs font-semibold text-muted-foreground hover:text-foreground border border-border cursor-pointer"
              >
                {t('Cancel')}
              </button>
              <button
                type="button"
                onClick={confirmCameraPreview}
                className="px-4 py-2 rounded-lg text-xs font-bold bg-primary text-primary-foreground hover:bg-primary/90 cursor-pointer"
              >
                {t('Turn On Camera')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export const CommunityCallStage = CallStage;
