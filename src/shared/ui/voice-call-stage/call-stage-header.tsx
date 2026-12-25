import type { ColonyChannel } from '@/core/types';
import { CHANNEL_HORIZONTAL_PADDING } from '@/core/constants/layout';
import { AntAppAppBar } from '@/shared/ui/antapp-app-bar';
import { VoiceStageHeader } from '@/shared/ui/voice/voice-stage-header.tsx';
import { resolveInterviewCopilotAlias } from '@/shared/contracts/voice/voice-ant-apps';
import type { AntAppDefinition } from '@/shared/contracts/voice/voice-ant-apps';
import type { useCallWebRTC } from '@/shared/hooks/use-call-webrtc';

export interface CallStageHeaderProps {
  channel: ColonyChannel;
  isTheaterMode: boolean;
  stageAppId: string | null;
  stageActiveApp: AntAppDefinition | null;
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
  onToggleAntApp?: (open?: boolean) => void;
  setIsTheaterMode: (mode: boolean) => void;
  handleStopAntApp: () => void;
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
  onToggleAntApp,
  setIsTheaterMode,
  handleStopAntApp,
  onEndCall,
  handleExecuteCopyCallLink,
  call,
}: CallStageHeaderProps) {
  const { participants, isVoiceE2eeActive, voiceTransportMode, voiceVerificationCode } = call;
  const isInterviewCopilotApp =
    resolveInterviewCopilotAlias(stageActiveApp?.id).canonicalId === 'interview-copilot';

  const handleOpenStandaloneTab = () => {
    if (typeof window === 'undefined') return;
    const url = new URL('/antapps', window.location.origin);
    url.searchParams.set('activity', 'interview-copilot');
    window.open(url.toString(), '_blank', 'noopener,noreferrer');
  };

  return (
    <>
      {!isTheaterMode && stageAppId !== null && stageActiveApp ? (
        <AntAppAppBar
          app={stageActiveApp}
          onClose={() => {
            handleStopAntApp();
            if (channel.type !== 'voice') {
              onEndCall();
            }
          }}
          onToggleTheaterMode={() => setIsTheaterMode(true)}
          onCopyLink={handleExecuteCopyCallLink}
          onPopOut={
            isInterviewCopilotApp && !isStandaloneChannel ? handleOpenStandaloneTab : undefined
          }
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
          onToggleAntApp={onToggleAntApp}
          onOpenMobileChannels={onOpenMobileChannels}
        />
      ) : null}
    </>
  );
}
