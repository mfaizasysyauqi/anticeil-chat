import type { ColonyChannel } from '@/features/chat/domain/entities/chat-types';
import type { CallParticipant } from '@/features/voice/domain/entities/index';
import type { DiscordAppDefinition } from '@/features/voice/data/voice-activities';
import { PiPCallStage } from '@/features/voice/presentation/components/pip-call-stage';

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
    imageUrl?: string | null;
    email?: string;
  } | null;
  isSpeakingLocal: boolean;
  isMuted: boolean;
  participants: CallParticipant[];
  onTogglePiP: () => void;
  onEndCall: () => void;
  handleToggleMute: () => void;
  handleToggleVideo: () => void;
}

export function CallStagePip({
  channel,
  totalInCall,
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
  onTogglePiP,
  onEndCall,
  handleToggleMute,
  handleToggleVideo,
}: CallStagePipProps) {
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
