import type { Socket } from 'socket.io-client';
import type { ColonyChannel } from '@/core/types';

export interface StageControlDockProps {
  stageStatus: 'waiting' | 'live';
  channel: ColonyChannel;
  stageTopic: string;
  stageNotifMode: 'all' | 'mentions' | 'muted';
  userRole: 'moderator' | 'speaker' | 'audience';
  socket: Socket | null;
  currentUser: { id?: string; name?: string; imageUrl?: string | null } | null | undefined;
  onDisconnect: (() => void) | undefined;
  toggleMusic: () => void;
  isMusicPlaying: boolean;
  isMuted: boolean;
  isVideoOff: boolean;
  isScreenSharing: boolean;
  isHandRaised: boolean;
  showOwnCamera: boolean;
  showMessagePreviews: boolean;
  handleToggleMute: () => void;
  handleStageToggleVideo: () => void;
  handleToggleScreenShare: () => void;
  handleToggleHandRaise: () => void;
  setIsChangeTopicModalOpen: (open: boolean) => void;
  setIsEndStageModalOpen: (open: boolean) => void;
  setNewTopicInput: (value: string) => void;
  setStageNotifMode: (mode: 'all' | 'mentions' | 'muted') => void;
  setUserRole: (role: 'moderator' | 'speaker' | 'audience') => void;
  setShowOwnCamera: (value: boolean) => void;
  setShowMessagePreviews: (value: boolean) => void;
  canRecord?: boolean;
  isRecording?: boolean;
  recordingSeconds?: number;
  onToggleRecording?: () => void;
}
