import { useEffect, useState } from 'react';
import { Socket } from 'socket.io-client';
import { ColonyChannel, Colony } from '@/core/types';
import { useCallWebRTC } from '@/shared/hooks/use-call-webrtc';
import { CallControlsBar } from '@/shared/ui/voice-call-stage/call-controls-bar';
import { YouTubeBadgeIcon } from '@/shared/ui/youtube-badge-icon';
import { useTranslation } from '@/core/i18n/i18n-context';
import { useFloatingAiApp, isFloatingAiAppId } from '@/shared/ui/voice-call-stage/use-floating-ai-app';
import { createCallStageHandlers } from '@/shared/ui/voice-call-stage/call-stage-handlers';
import { CallStageDialogs } from '@/shared/ui/voice-call-stage/call-stage-dialogs';
import { CallStagePip } from '@/shared/ui/voice-call-stage/call-stage-pip';
import { CallStageHeader } from '@/shared/ui/voice-call-stage/call-stage-header';
import { CallStageContent } from '@/shared/ui/voice-call-stage/call-stage-content';
import { callMediaRegistry, type CallMediaEntry } from '@/shared/hooks/call-media-registry';
import {
  useCallSession,
  type CallSessionRuntime,
} from '@/shared/ui/voice-call-stage/call-session-context';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import { Button } from '@/shared/ui/button';
import type { CallRecorderControls } from '@/shared/hooks/use-call-recorder';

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

export function CallStage(props: CallStageProps) {
  const session = useCallSession();
  const isStandaloneChannel =
    props.channel.colonyId === 'standalone' || String(props.channel.id || '').startsWith('standalone-');

  if (isStandaloneChannel) {
    return <StandaloneCallStage {...props} />;
  }

  if (!session.call || session.channelId !== props.channel.id) {
    return null;
  }

  return <CallStageView {...props} call={session.call} recorder={session.recorder} />;
}

function StandaloneCallStage({
  channel,
  activeColony,
  currentUser,
  isPlusOrAbove,
  socket,
  isCallActive,
  initialAppId,
  onToggleActivity,
  onActivityChange,
  ...viewProps
}: CallStageProps) {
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

  return (
    <CallStageView
      {...viewProps}
      channel={channel}
      activeColony={activeColony}
      currentUser={currentUser}
      isPlusOrAbove={isPlusOrAbove}
      socket={socket}
      isCallActive={isCallActive}
      initialAppId={initialAppId}
      onToggleActivity={onToggleActivity}
      call={call}
    />
  );
}

function CallStageView({
  channel,
  activeColony,
  currentUser,
  isPlusOrAbove: _isPlusOrAbove,
  socket,
  isCallActive,
  isPiP,
  initialAppId,
  isChatOpen,
  onToggleChat,
  onToggleActivity,
  onActivityChange: _onActivityChange,
  onTogglePiP,
  onEndCall,
  onNavigateToBilling,
  onOpenMobileChannels,
  call,
  recorder,
}: CallStageProps & { call: CallSessionRuntime; recorder?: CallRecorderControls | null }) {
  const { t } = useTranslation();
  const [isInviteVoiceOpen, setIsInviteVoiceOpen] = useState(false);
  const [copiedVoiceCallLink, setCopiedVoiceCallLink] = useState(false);
  const [isTheaterMode, setIsTheaterMode] = useState(false);
  const [isAppLauncherOpen, setIsAppLauncherOpen] = useState(false);
  const [isFilmstripCollapsed, setIsFilmstripCollapsed] = useState(false);
  const [isRecordConfirmOpen, setIsRecordConfirmOpen] = useState(false);
  const [isRecordUnavailableOpen, setIsRecordUnavailableOpen] = useState(false);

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
    activeAppId,
    currentActiveApp,
    callInviteUrl,
    handleToggleMute,
    handleToggleVideo,
    handleToggleScreenShare,
    handleLaunchApp,
    handleStopActivity,
  } = call;

  useEffect(() => {
    if (isPiP) return;
    const mediaEntries: CallMediaEntry[] = [];
    if (localStream && localStream.getVideoTracks().length > 0) {
      mediaEntries.push({
        id: 'local-camera',
        userId: currentUser?.id,
        userName: currentUserName,
        channelId: channel.id,
        kind: 'camera',
        stream: localStream,
        isLocal: true,
      });
    }
    if (screenStream && screenStream.getVideoTracks().length > 0) {
      mediaEntries.push({
        id: 'local-screen',
        userId: currentUser?.id,
        userName: currentUserName,
        channelId: channel.id,
        kind: 'screen',
        stream: screenStream,
        isLocal: true,
      });
    }
    for (const participant of participants) {
      if (!participant.stream || participant.stream.getVideoTracks().length === 0) continue;
      const kind = participant.isScreenSharing ? 'screen' : 'camera';
      mediaEntries.push({
        id: `${participant.userId || participant.socketId}-${kind}`,
        userId: participant.userId,
        userName: participant.userName,
        channelId: channel.id,
        kind,
        stream: participant.stream,
        isLocal: false,
      });
    }
    callMediaRegistry.publish(mediaEntries);
    return () => callMediaRegistry.clear();
  }, [
    isPiP,
    localStream,
    screenStream,
    participants,
    currentUserName,
    currentUser?.id,
    channel.id,
  ]);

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
        isRecording={Boolean(recorder?.isRecording)}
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

      {recorder && recorder.peerRecordingNames.length > 0 && (
        <div className="pointer-events-none absolute right-3 top-14 z-20 flex items-center gap-1.5 rounded-full border border-border bg-card/90 px-2.5 py-1 text-2xs font-semibold text-foreground backdrop-blur-xs">
          <span className="size-2 animate-pulse rounded-full bg-destructive" />
          {t('{{names}} sedang merekam', { names: recorder.peerRecordingNames.join(', ') })}
        </div>
      )}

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
        canRecord={Boolean(recorder?.isSupported)}
        isRecording={Boolean(recorder?.isRecording)}
        recordingSeconds={recorder?.elapsedSeconds ?? 0}
        onToggleRecording={
          recorder
            ? () => {
                if (recorder.isRecording) {
                  recorder.stop();
                  return;
                }
                if (!recorder.isSupported) {
                  setIsRecordUnavailableOpen(true);
                  return;
                }
                setIsRecordConfirmOpen(true);
              }
            : undefined
        }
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

      <Dialog open={isRecordUnavailableOpen} onOpenChange={setIsRecordUnavailableOpen}>
        <DialogContent size="sm">
          <DialogHeader>
            <DialogTitle>{t('Rekam Video')}</DialogTitle>
            <DialogDescription>
              {t('Rekaman video channel hanya tersedia di aplikasi mobile atau desktop.')}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" onClick={() => setIsRecordUnavailableOpen(false)}>
              {t('Mengerti')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isRecordConfirmOpen} onOpenChange={setIsRecordConfirmOpen}>
        <DialogContent size="sm">
          <DialogHeader>
            <DialogTitle>{t('Mulai merekam channel?')}</DialogTitle>
            <DialogDescription>
              {t('Rekaman video peserta akan disimpan di perangkat ini, bukan di server. Semua peserta akan melihat indikator rekaman, pastikan mereka menyetujuinya.')}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setIsRecordConfirmOpen(false)}>
              {t('Batal')}
            </Button>
            <Button
              type="button"
              onClick={() => {
                setIsRecordConfirmOpen(false);
                recorder?.start();
              }}
            >
              {t('Mulai Rekam')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export const CommunityCallStage = CallStage;
