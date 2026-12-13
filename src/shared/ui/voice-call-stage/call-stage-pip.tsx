import type { ColonyChannel } from '@/core/types';
import type { CallParticipant } from '@/shared/contracts/voice/index';
import type { DiscordAppDefinition } from '@/shared/contracts/voice/voice-activities';
import { FloatingCallDock } from '@/shared/ui/voice/floating-call-dock';

export interface CallStagePipProps {
  channel: ColonyChannel;
  totalInCall: number;
  stageAppId: string | null;
  stageActiveApp: DiscordAppDefinition | null;
  isScreenSharing: boolean;
  screenStream: MediaStream | null;
  screenSharePeer?: CallParticipant;
  isVideoOff: boolean;
  localStream: MediaStream | null;
  currentUserName: string;
  currentUser?: {
    id?: string;
    imageUrl?: string | null;
    email?: string;
  } | null;
  isSpeakingLocal: boolean;
  isMuted: boolean;
  participants: CallParticipant[];
  isRecording?: boolean;
  onTogglePiP: () => void;
  onEndCall: () => void;
  handleToggleMute: () => void;
  handleToggleVideo: () => void;
}

export function CallStagePip({
  channel,
  stageAppId,
  stageActiveApp,
  isScreenSharing,
  screenStream,
  screenSharePeer,
  isVideoOff,
  localStream,
  currentUserName,
  currentUser,
  isSpeakingLocal,
  isMuted,
  participants,
  isRecording = false,
  onTogglePiP,
  onEndCall,
  handleToggleMute,
  handleToggleVideo,
}: CallStagePipProps) {
  return (
    <FloatingCallDock
      channelName={channel.name}
      participants={participants}
      localStream={localStream}
      screenStream={screenStream}
      screenSharePeer={screenSharePeer}
      isScreenSharing={isScreenSharing}
      isVideoOff={isVideoOff}
      isMuted={isMuted}
      isSpeakingLocal={isSpeakingLocal}
      currentUserName={currentUserName}
      currentUser={currentUser}
      activeAppId={stageAppId}
      activeAppTitle={stageActiveApp?.title ?? null}
      isRecording={isRecording}
      onReturnToCall={onTogglePiP}
      onEndCall={onEndCall}
      onToggleMute={handleToggleMute}
      onToggleVideo={handleToggleVideo}
    />
  );
}
