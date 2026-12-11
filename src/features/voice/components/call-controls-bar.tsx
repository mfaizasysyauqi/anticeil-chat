import { DiscordAppDefinition } from '../data/voice-activities';
import type { Colony } from '@/chat/chat-types';
import { CallControlsTextChannel } from './call-controls-text-channel';
import { useCallSoundboard } from './hooks/use-call-soundboard';
import { CallControlsBarVoice } from './call-controls-bar-voice';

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
}

export function CallControlsBar({
  isTextChannel = false,
  channelId,
  socket,
  participants,
  currentUser,
  currentUserName,
  isSpeakingLocal = false,
  isMuted,
  isVideoOff,
  isScreenSharing,
  activeAppId,
  currentActiveApp,
  isChatOpen = false,
  onToggleMute,
  onToggleVideo,
  onToggleScreenShare,
  onOpenInvite,
  onOpenAppLauncher,
  isAppLauncherOpen = false,
  onAppLauncherOpenChange,
  onLaunchApp,
  onStopActivity,
  activeColony,
  onCopyCallLink: _onCopyCallLink,
  onEndCall,
  onTogglePiP,
  onToggleFullscreen,
  onToggleChat,
}: CallControlsBarProps) {
  const soundboard = useCallSoundboard({ socket, channelId, currentUser, activeColony });

  if (isTextChannel) {
    return (
      <CallControlsTextChannel
        participants={participants}
        currentUser={currentUser}
        currentUserName={currentUserName}
        isSpeakingLocal={isSpeakingLocal}
        isChatOpen={isChatOpen}
        onToggleChat={onToggleChat}
        onTogglePiP={onTogglePiP}
        onEndCall={onEndCall}
        onToggleFullscreen={onToggleFullscreen}
      />
    );
  }
  return (
    <CallControlsBarVoice
      channelId={channelId}
      activeAppId={activeAppId}
      currentActiveApp={currentActiveApp}
      isMuted={isMuted}
      isVideoOff={isVideoOff}
      isScreenSharing={isScreenSharing}
      onToggleMute={onToggleMute}
      onToggleVideo={onToggleVideo}
      onToggleScreenShare={onToggleScreenShare}
      onOpenInvite={onOpenInvite}
      onOpenAppLauncher={onOpenAppLauncher}
      isAppLauncherOpen={isAppLauncherOpen}
      onAppLauncherOpenChange={onAppLauncherOpenChange}
      onLaunchApp={onLaunchApp}
      onStopActivity={onStopActivity}
      activeColony={activeColony}
      onEndCall={onEndCall}
      onTogglePiP={onTogglePiP}
      onToggleFullscreen={onToggleFullscreen}
      soundboard={soundboard}
    />
  );
}
