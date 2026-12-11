export interface StageParticipant {
  id: string;
  name: string;
  avatar?: string | null;
  isSpeaking?: boolean;
  isMuted?: boolean;
  isCameraOn?: boolean;
  isModerator?: boolean;
  isHandRaised?: boolean;
  isLocal?: boolean;
  stream?: MediaStream | null;
}
