import type { CallControlsBarProps } from '@/features/voice/presentation/components/call-controls-bar-types';
export type { CallControlsBarProps } from '@/features/voice/presentation/components/call-controls-bar-types';
import { CallControlsTextChannel } from '@/features/voice/presentation/components/call-controls-text-channel';
import { useCallSoundboard } from '@/features/voice/presentation/components/hooks/use-call-soundboard';
import { CallControlsBarVoice } from '@/features/voice/presentation/components/call-controls-bar-voice';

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
