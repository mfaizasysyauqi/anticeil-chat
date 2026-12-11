import { useState } from 'react';
import { Socket } from 'socket.io-client';
import { ColonyChannel, Colony } from '@/features/chat/domain/entities/chat-types';
import { useCallWebRTC } from '@/features/voice/presentation/hooks/use-call-webrtc';
import { CallControlsBar } from '@/features/voice/presentation/components/call-controls-bar';
import { YouTubeBadgeIcon } from '@/features/apps/presentation/components/activity-app-bar';
import { useTranslation } from '@/core/i18n/i18n-context';
import { useFloatingAiApp, isFloatingAiAppId } from '@/features/voice/presentation/components/hooks/use-floating-ai-app';
import { createCallStageHandlers } from '@/features/voice/presentation/components/call-stage-handlers';
import { CallStageDialogs } from '@/features/voice/presentation/components/call-stage-dialogs';
import { CallStagePip } from '@/features/voice/presentation/components/call-stage-pip';
import { CallStageHeader } from '@/features/voice/presentation/components/call-stage-header';
import { CallStageContent } from '@/features/voice/presentation/components/call-stage-content';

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

  const call = useCallWebRTC({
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
    localStream,
    screenStream,
    isMuted,
    isVideoOff,
    isScreenSharing,
    isSpeakingLocal,
    participants,
    currentUserName,
    totalInCall,
    activeAppId,
    currentActiveApp,
    callInviteUrl,
    handleToggleMute,
    handleToggleVideo,
    handleToggleScreenShare,
    handleLaunchApp,
    handleStopActivity,
  } = call;

  const floating = useFloatingAiApp({
    channel,
    initialAppId,
    activeAppId,
    isStandaloneChannel,
  });

  const { openFloatingApp } = floating;

  const isFloatingStageBypass = channel.type === 'voice' && isFloatingAiAppId(activeAppId);
  const stageAppId = isFloatingStageBypass ? null : activeAppId;
  const stageActiveApp = isFloatingStageBypass ? null : currentActiveApp;

  const {
    handleLaunchVoiceApp,
    handleCopyCallLink,
    handleExecuteCopyCallLink,
    handleToggleFullscreen,
  } = createCallStageHandlers({
    t,
    openFloatingApp,
    handleLaunchApp,
    setIsInviteVoiceOpen,
    setCopiedVoiceCallLink,
    callInviteUrl,
    activeAppId,
    currentActiveAppTitle: currentActiveApp?.title,
  });

  if (!isCallActive) return null;

  if (isPiP) {
    return (
      <CallStagePip
        channel={channel}
        totalInCall={totalInCall}
        stageAppId={stageAppId}
        stageActiveApp={stageActiveApp}
        isScreenSharing={isScreenSharing}
        screenStream={screenStream}
        screenSharePeer={call.screenSharePeer}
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
      <CallStageHeader
        channel={channel}
        isTheaterMode={isTheaterMode}
        stageAppId={stageAppId}
        stageActiveApp={stageActiveApp}
        isChatOpen={isChatOpen}
        onToggleChat={onToggleChat}
        onOpenMobileChannels={onOpenMobileChannels}
        isStandaloneChannel={isStandaloneChannel}
        currentUser={currentUser}
        currentUserName={currentUserName}
        socketId={socket?.id}
        onToggleActivity={onToggleActivity}
        setIsTheaterMode={setIsTheaterMode}
        handleStopActivity={handleStopActivity}
        onEndCall={onEndCall}
        handleExecuteCopyCallLink={handleExecuteCopyCallLink}
        call={call}
      />

      <CallStageContent
        call={call}
        channel={channel}
        activeColony={activeColony}
        currentUserName={currentUserName}
        currentUser={currentUser}
        socket={socket}
        isTheaterMode={isTheaterMode}
        setIsTheaterMode={setIsTheaterMode}
        stageAppId={stageAppId}
        stageActiveApp={stageActiveApp}
        totalInCall={totalInCall}
        handleStopActivity={handleStopActivity}
        isFilmstripCollapsed={isFilmstripCollapsed}
        setIsFilmstripCollapsed={setIsFilmstripCollapsed}
        handleCopyCallLink={handleCopyCallLink}
        setIsInviteVoiceOpen={setIsInviteVoiceOpen}
        setIsAppLauncherOpen={setIsAppLauncherOpen}
      />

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

      <CallStageDialogs
        channel={channel}
        activeColony={activeColony}
        onNavigateToBilling={onNavigateToBilling}
        call={call}
        floating={floating}
        isAppLauncherOpen={isAppLauncherOpen}
        setIsAppLauncherOpen={setIsAppLauncherOpen}
        stageAppId={stageAppId}
        stageActiveApp={stageActiveApp}
        isInviteVoiceOpen={isInviteVoiceOpen}
        setIsInviteVoiceOpen={setIsInviteVoiceOpen}
        copiedVoiceCallLink={copiedVoiceCallLink}
        isTheaterMode={isTheaterMode}
        handleLaunchVoiceApp={handleLaunchVoiceApp}
        handleExecuteCopyCallLink={handleExecuteCopyCallLink}
      />
    </div>
  );
}

export const CommunityCallStage = CallStage;
