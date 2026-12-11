import type { Colony, ColonyChannel } from '@/features/chat/domain/entities/chat-types';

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

export interface StageViewProps {
  channel: ColonyChannel;
  activeColony?: Colony | null;
  currentUser?: {
    id?: string;
    firstName?: string;
    lastName?: string;
    email?: string;
    imageUrl?: string | null;
  } | null;
  socket?: any;
  isPlusOrAbove?: boolean;
  onOpenServerEvents?: () => void;
  onDisconnect?: () => void;
  onToggleChat?: () => void;
  isChatOpen?: boolean;
}
