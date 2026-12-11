import { useState } from 'react';
import { Socket } from 'socket.io-client';
import { ColonyChannel, Colony } from '@/chat/chat-types';
import { cn } from '@/shared/utils';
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
import { MagneticFloatingCollapseButton } from '@/shared/ui/magnetic-floating-collapse-button';
import { ActivityAppBar, YouTubeBadgeIcon } from '@/features/apps/components/activity-app-bar';
import { useTranslation } from '@/core/i18n/i18n-context';
import { VoiceStageHeader } from './voice-stage-header';
import { CallStageFloatingCopilot } from './call-stage-floating-copilot';
import { CameraPreviewModal } from './camera-preview-modal';
import { useFloatingAiApp, isFloatingAiAppId } from './hooks/use-floating-ai-app';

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
  const [isInviteVoiceOpen, setIsInviteVoiceOpen] = useState(false);
  const [copiedVoiceCallLink, setCopiedVoiceCallLink] = useState(false);
  const [isTheaterMode, setIsTheaterMode] = useState(false);
  const [isAppLauncherOpen, setIsAppLauncherOpen] = useState(false);
  const [isFilmstripCollapsed, setIsFilmstripCollapsed] = useState(false);

  const isStandaloneChannel =
    channel.colonyId === 'standalone' || String(channel.id || '').startsWith('standalone-');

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

  const {
    floatingAiApp,
    setFloatingAiApp,
    floatingPreset,
    isFloatingPopupOpen,
    setIsFloatingPopupOpen,
    openFloatingApp,
  } = useFloatingAiApp({
    channel,
    initialAppId,
    activeAppId,
    isStandaloneChannel,
  });

  const isFloatingStageBypass = channel.type === 'voice' && isFloatingAiAppId(activeAppId);
  const stageAppId = isFloatingStageBypass ? null : activeAppId;
  const stageActiveApp = isFloatingStageBypass ? null : currentActiveApp;

  const handleLaunchVoiceApp = (appId: string) => {
    if (isFloatingAiAppId(appId)) {
      openFloatingApp(appId);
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

  return (
    <div className="w-full h-full flex-1 min-h-0 flex flex-col bg-background text-foreground select-none relative overflow-hidden group/stage">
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
        <VoiceStageHeader
          channel={channel}
          isStandaloneChannel={isStandaloneChannel}
          isVoiceE2eeActive={isVoiceE2eeActive}
          voiceTransportMode={voiceTransportMode}
          voiceVerificationCode={voiceVerificationCode}
          participants={participants}
          currentUser={currentUser}
          currentUserName={currentUserName}
          socketId={socket?.id}
          isChatOpen={isChatOpen}
          onToggleChat={onToggleChat}
          onToggleActivity={onToggleActivity}
          onOpenMobileChannels={onOpenMobileChannels}
        />
      ) : null}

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

      <CallStageFloatingCopilot
        channel={channel}
        participants={participants}
        isVisible={floatingAiApp !== null}
        floatingPreset={floatingPreset}
        isFloatingPopupOpen={isFloatingPopupOpen}
        setIsFloatingPopupOpen={setIsFloatingPopupOpen}
        setFloatingAiApp={setFloatingAiApp}
        activeAppId={activeAppId}
        onStopActivity={handleStopActivity}
        isTheaterMode={isTheaterMode}
      />

      {participants.map((p) => (
        <RemoteAudioView key={`call-audio-${p.socketId}`} stream={p.stream} isMuted={!p.hasAudio} />
      ))}

      {cameraPreviewStream && (
        <CameraPreviewModal
          stream={cameraPreviewStream}
          onCancel={cancelCameraPreview}
          onConfirm={confirmCameraPreview}
        />
      )}
    </div>
  );
}

export const CommunityCallStage = CallStage;
