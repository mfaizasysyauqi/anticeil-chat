import type { DiscordAppDefinition } from '@/shared/contracts/voice/voice-activities';
import type { Colony } from '@/core/types';

export interface CallControlsBarProps {
  isTextChannel?: boolean;
  channelId?: string;
  socket?: any;
  participants?: Array<{
    socketId: string;
    userName: string;
    userAvatar?: string | null;
    isSpeaking?: boolean;
  }>;
  currentUser?: {
    id?: string;
    firstName?: string;
    lastName?: string;
    email?: string;
    imageUrl?: string | null;
  } | null | undefined;
  currentUserName?: string;
  isSpeakingLocal?: boolean;
  isMuted: boolean;
  isVideoOff: boolean;
  isScreenSharing: boolean;
  activeAppId: string | null;
  currentActiveApp?: DiscordAppDefinition | null;
  isChatOpen?: boolean;
  onToggleMute: () => void;
  onToggleVideo: () => void;
  onToggleScreenShare: () => void;
  onOpenInvite: () => void;
  onOpenAppLauncher: () => void;
  isAppLauncherOpen?: boolean;
  onAppLauncherOpenChange?: (open: boolean) => void;
  onLaunchApp?: (appId: string) => void;
  onStopActivity?: () => void;
  activeColony?: Colony | null;
  onCopyCallLink?: () => void;
  onEndCall: () => void;
  onTogglePiP: () => void;
  onToggleFullscreen: () => void;
  onToggleChat?: () => void;
  canRecord?: boolean;
  isRecording?: boolean;
  recordingSeconds?: number;
  onToggleRecording?: () => void;
}
