import type { ColonyChannel } from '@/features/chat/domain/entities/chat-types';
import { CHANNEL_HORIZONTAL_PADDING } from '@/core/constants/layout';
import { ActivityAppBar } from '@/features/apps/presentation/components/activity-app-bar';
import { VoiceStageHeader } from '@/features/voice/presentation/components/voice-stage-header';
import type { DiscordAppDefinition } from '@/features/voice/data/voice-activities';
import type { useCallWebRTC } from '@/features/voice/presentation/hooks/use-call-webrtc';

export interface CallStageHeaderProps {
  channel: ColonyChannel;
  isTheaterMode: boolean;
  stageAppId: string | null;
  stageActiveApp: DiscordAppDefinition | null;
  isChatOpen?: boolean;
  onToggleChat?: () => void;
  onOpenMobileChannels?: () => void;
  isStandaloneChannel: boolean;
  currentUser: {
    id?: string;
    firstName?: string;
    lastName?: string;
    email?: string;
    imageUrl?: string | null;
  } | null | undefined;
  currentUserName: string;
  socketId: string | undefined;
  onToggleActivity?: (open?: boolean) => void;
  setIsTheaterMode: (mode: boolean) => void;
  handleStopActivity: () => void;
  onEndCall: () => void;
  handleExecuteCopyCallLink: () => void;
  call: ReturnType<typeof useCallWebRTC>;
}

export function CallStageHeader({
  channel,
  isTheaterMode,
  stageAppId,
  stageActiveApp,
  isChatOpen,
  onToggleChat,
  onOpenMobileChannels,
  isStandaloneChannel,
  currentUser,
  currentUserName,
  socketId,
  onToggleActivity,
  setIsTheaterMode,
  handleStopActivity,
  onEndCall,
  handleExecuteCopyCallLink,
  call,
}: CallStageHeaderProps) {
  const { participants, isVoiceE2eeActive, voiceTransportMode, voiceVerificationCode } = call;

  return (
    <>
      {!isTheaterMode && stageAppId !== null && stageActiveApp ? (
        <ActivityAppBar
          app={stageActiveApp}
          onClose={() => {
            handleStopActivity();
            if (channel.type !== 'voice') {
              onEndCall();
            }
          }}
          onToggleTheaterMode={() => setIsTheaterMode(true)}
          onCopyLink={handleExecuteCopyCallLink}
          isChatOpen={isChatOpen}
          onToggleChat={onToggleChat}
          onOpenMobileChannels={onOpenMobileChannels}
          horizontalPadding={CHANNEL_HORIZONTAL_PADDING}
        />
      ) : !isTheaterMode && channel.type === 'voice' ? (
        <VoiceStageHeader
          channel={channel}
          isStandaloneChannel={isStandaloneChannel}
          isVoiceE2eeActive={isVoiceE2eeActive}
          voiceTransportMode={voiceTransportMode}
          voiceVerificationCode={voiceVerificationCode}
          participants={participants}
          currentUser={currentUser}
          currentUserName={currentUserName}
          socketId={socketId}
          isChatOpen={isChatOpen}
          onToggleChat={onToggleChat}
          onToggleActivity={onToggleActivity}
          onOpenMobileChannels={onOpenMobileChannels}
        />
      ) : null}
    </>
  );
}
