import { useEffect, useState } from 'react';
import { Monitor, Square } from 'lucide-react';
import type { Colony, ColonyChannel } from '@/core/types';
import { cn } from '@/shared/utils/index';
import { ActivityFilmstrip } from '@/shared/ui/voice/activity-filmstrip.tsx';
import { ActivityStage } from '@/shared/ui/voice-activities/activity-stage';
import { CallActivitySplit } from '@/shared/ui/voice-call-stage/call-activity-split';
import { MagneticFloatingCollapseButton } from '@/shared/ui/magnetic-floating-collapse-button';
import { CallParticipantGrid } from '@/shared/ui/voice/call-participant-grid.tsx';
import { ScreenVideoView } from '@/shared/ui/voice/video-views';
import { useTranslation } from '@/core/i18n/index';
import { resolveAtlasCopilotAlias } from '@/shared/contracts/voice/voice-activities';
import type { DiscordAppDefinition } from '@/shared/contracts/voice/voice-activities';
import type { useCallWebRTC } from '@/shared/hooks/use-call-webrtc';

export interface CallStageContentProps {
  call: ReturnType<typeof useCallWebRTC>;
  channel: ColonyChannel;
  activeColony?: Colony | null;
  currentUserName: string;
  currentUser: {
    id?: string;
    firstName?: string;
    lastName?: string;
    email?: string;
    imageUrl?: string | null;
  } | null | undefined;
  socket: import('socket.io-client').Socket | null;
  isTheaterMode: boolean;
  setIsTheaterMode: (mode: boolean) => void;
  stageAppId: string | null;
  stageActiveApp: DiscordAppDefinition | null;
  totalInCall: number;
  handleStopActivity: () => void;
  isFilmstripCollapsed: boolean;
  setIsFilmstripCollapsed: (collapsed: boolean) => void;
  handleCopyCallLink: () => void;
  setIsInviteVoiceOpen: (open: boolean) => void;
  setIsAppLauncherOpen: (open: boolean) => void;
}

export function CallStageContent({
  call,
  channel,
  activeColony,
  currentUserName,
  currentUser,
  socket,
  isTheaterMode,
  setIsTheaterMode,
  stageAppId,
  stageActiveApp,
  totalInCall,
  handleStopActivity,
  isFilmstripCollapsed,
  setIsFilmstripCollapsed,
  handleCopyCallLink,
  setIsInviteVoiceOpen,
  setIsAppLauncherOpen,
}: CallStageContentProps) {
  const {
    isAnyoneScreenSharing,
    activeScreenStream,
    isScreenSharing,
    screenSharePeer,
    handleToggleScreenShare,
    isVideoOff,
    localStream,
    isSpeakingLocal,
    isMuted,
    participants,
    screenStream,
  } = call;

  const isAtlasCopilotStage =
    resolveAtlasCopilotAlias(stageAppId).canonicalId === 'atlas-copilot';
  const showScreenShareSplit = isAtlasCopilotStage && isAnyoneScreenSharing;

  const [localAppId, setLocalAppId] = useState<string | null>(null);

  useEffect(() => {
    if (!stageAppId) setLocalAppId(null);
  }, [stageAppId]);

  if (stageAppId === null || !stageActiveApp) {
    return (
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
    );
  }

  const renderActivityStage = (appId: string, app: DiscordAppDefinition) => (
    <ActivityStage
      key={appId}
      activeAppId={appId}
      currentActiveApp={app}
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
  );

  return (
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
        {showScreenShareSplit ? (
          <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden">
            <ScreenShareSplitPane
              stream={activeScreenStream}
              isLocal={isScreenSharing}
              peerName={screenSharePeer?.userName}
              onStopScreenShare={handleToggleScreenShare}
              className="flex-1 min-h-0 min-w-0 border-b md:border-b-0 md:border-r border-border"
            />
            <div className="flex-1 min-h-0 min-w-0 flex flex-col">
              {renderActivityStage(stageAppId, stageActiveApp)}
            </div>
          </div>
        ) : (
          <CallActivitySplit
            channel={channel}
            activeColony={activeColony}
            currentUserName={currentUserName}
            currentUser={currentUser}
            participants={participants}
            totalInCall={totalInCall}
            socket={socket}
            isScreenSharing={isScreenSharing}
            screenStream={activeScreenStream || screenStream}
            onToggleScreenShare={handleToggleScreenShare}
            primaryAppId={stageAppId}
            primaryApp={stageActiveApp}
            onStopPrimary={handleStopActivity}
            localAppId={localAppId}
            onLocalAppChange={setLocalAppId}
          />
        )}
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
  );
}

function ScreenShareSplitPane({
  stream,
  isLocal,
  peerName,
  onStopScreenShare,
  className,
}: {
  stream: MediaStream | null;
  isLocal: boolean;
  peerName?: string;
  onStopScreenShare: () => Promise<void>;
  className?: string;
}) {
  const { t } = useTranslation();

  return (
    <div className={cn('flex flex-col bg-scrim overflow-hidden', className)}>
      <div className="h-9 shrink-0 flex items-center gap-2 px-3 bg-background/95 border-b border-border">
        <Monitor className="size-3.5 text-primary shrink-0" />
        <span className="text-2xs font-semibold text-foreground truncate">
          {isLocal
            ? t('Layar Anda (Live)')
            : t('Layar {{name}}', { name: peerName || t('Peserta') })}
        </span>
        <span className="inline-flex items-center gap-1 rounded-full bg-destructive/10 border border-destructive/30 px-1.5 py-0.5 text-3xs font-bold text-destructive">
          <span className="size-1.5 rounded-full bg-destructive animate-pulse" />
          {t('LIVE')}
        </span>
        {isLocal && (
          <button
            type="button"
            onClick={() => {
              onStopScreenShare().catch(() => undefined);
            }}
            className="ml-auto h-6 px-2 rounded-md bg-destructive/10 hover:bg-destructive/20 border border-destructive/30 text-2xs font-semibold text-destructive flex items-center gap-1 cursor-pointer transition-colors"
          >
            <Square className="size-2.5 fill-current" />
            {t('Hentikan Berbagi')}
          </button>
        )}
      </div>
      <div className="flex-1 min-h-0">
        {stream ? (
          <ScreenVideoView stream={stream} />
        ) : (
          <div className="h-full w-full flex items-center justify-center text-xs text-muted-foreground">
            {t('Memuat...')}
          </div>
        )}
      </div>
    </div>
  );
}
