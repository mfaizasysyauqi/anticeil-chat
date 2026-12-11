import type { Colony, ColonyChannel } from '@/features/chat/domain/entities/chat-types';
import { cn } from '@/shared/utils/index';
import { ActivityFilmstrip } from '@/features/voice/presentation/components/activity-filmstrip';
import { ActivityStage } from '@/features/voice/presentation/components/activities/activity-stage';
import { MagneticFloatingCollapseButton } from '@/shared/ui/magnetic-floating-collapse-button';
import { CallParticipantGrid } from '@/features/voice/presentation/components/call-participant-grid';
import type { DiscordAppDefinition } from '@/features/voice/data/voice-activities';
import type { useCallWebRTC } from '@/features/voice/presentation/hooks/use-call-webrtc';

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

  return stageAppId !== null && stageActiveApp ? (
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
  );
}
