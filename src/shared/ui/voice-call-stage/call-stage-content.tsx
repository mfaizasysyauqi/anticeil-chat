import { useEffect, useState } from 'react';
import type { Colony, ColonyChannel } from '@/core/types';
import { cn } from '@/shared/utils/index';
import { AntAppFilmstrip } from '@/shared/ui/voice/antapp-filmstrip.tsx';
import { CallAntAppSplit } from '@/shared/ui/voice-call-stage/call-antapp-split';
import { MagneticFloatingCollapseButton } from '@/shared/ui/magnetic-floating-collapse-button';
import { CallParticipantGrid } from '@/shared/ui/voice/call-participant-grid.tsx';
import type { AntAppDefinition } from '@/shared/contracts/voice/voice-ant-apps';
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
  stageActiveApp: AntAppDefinition | null;
  totalInCall: number;
  handleStopAntApp: () => void;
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
  handleStopAntApp,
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
        <CallAntAppSplit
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
          onStopPrimary={handleStopAntApp}
          localAppId={localAppId}
          onLocalAppChange={setLocalAppId}
        />
      </div>

      {!isTheaterMode && channel.type === 'voice' && (
        <AntAppFilmstrip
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
