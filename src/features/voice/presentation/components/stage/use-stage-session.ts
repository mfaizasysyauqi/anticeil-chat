import { useEffect, useMemo } from 'react';
import { toast } from 'sonner';
import { useTranslation } from '@/core/i18n/index';
import { useCallWebRTC } from '@/features/voice/presentation/hooks/use-call-webrtc';
import { ambientSynth } from '@/features/voice/presentation/components/stage/stage-ambient-synth';
import type { StageViewProps } from '@/features/voice/presentation/components/stage/stage-types';
import { partitionStageParticipants } from '@/features/voice/presentation/components/stage/stage-participant-partition';
import { useStageSessionState } from '@/features/voice/presentation/components/stage/use-stage-session-state';
import { useStageSessionEvents } from '@/features/voice/presentation/components/stage/use-stage-session-events';
import { createStageSessionActions } from '@/features/voice/presentation/components/stage/stage-session-actions';

export interface UseStageSessionOptions {
  channel: StageViewProps['channel'];
  activeColony?: StageViewProps['activeColony'];
  currentUser?: StageViewProps['currentUser'];
  socket?: StageViewProps['socket'];
  isPlusOrAbove?: boolean;
  onDisconnect?: () => void;
}

export function useStageSession({
  channel,
  activeColony,
  currentUser,
  socket,
  isPlusOrAbove = false,
  onDisconnect,
}: UseStageSessionOptions) {
  const { t } = useTranslation();
  const {
    userName,
    isColonyAdminOrOwner,
    stageStatus,
    stageTopic,
    isMusicPlaying,
    isHandRaised,
    stageNotifMode,
    showOwnCamera,
    showMessagePreviews,
    userRole,
    raisedHandUserIds,
    speakerUserIds,
    isStartStageModalOpen,
    isEndStageModalOpen,
    isChangeTopicModalOpen,
    newTopicInput,
    notifyEveryone,
    setStageStatus,
    setStageTopic,
    setIsMusicPlaying,
    setIsHandRaised,
    setStageNotifMode,
    setShowOwnCamera,
    setShowMessagePreviews,
    setUserRole,
    setRaisedHandUserIds,
    setSpeakerUserIds,
    setIsStartStageModalOpen,
    setIsEndStageModalOpen,
    setIsChangeTopicModalOpen,
    setNewTopicInput,
    setNotifyEveryone,
  } = useStageSessionState({ channel, activeColony, currentUser });

  const {
    localStream,
    isMuted,
    isVideoOff,
    isScreenSharing,
    isSpeakingLocal,
    participants,
    isAnyoneScreenSharing,
    activeScreenStream,
    handleToggleMute,
    handleToggleVideo,
    handleToggleScreenShare,
  } = useCallWebRTC({
    channel,
    activeColony,
    currentUser,
    isPlusOrAbove: !!isPlusOrAbove,
    socket: socket ?? null,
    isCallActive: stageStatus === 'live',
  });

  useStageSessionEvents({
    channel,
    currentUser,
    socket,
    t,
    setStageStatus,
    setStageTopic,
    setNewTopicInput,
    setRaisedHandUserIds,
    setUserRole,
    setSpeakerUserIds,
  });

  const { speakers, audience } = useMemo(
    () =>
      partitionStageParticipants({
        userRole,
        currentUser,
        userName,
        isSpeakingLocal,
        isMuted,
        isVideoOff,
        isColonyAdminOrOwner,
        localStream,
        isHandRaised,
        participants,
        speakerUserIds,
        raisedHandUserIds,
      }),
    [
    userRole,
    currentUser?.id,
    currentUser?.imageUrl,
    userName,
    isSpeakingLocal,
    isMuted,
    isVideoOff,
    isColonyAdminOrOwner,
    localStream,
    isHandRaised,
    participants,
    speakerUserIds,
    raisedHandUserIds,
  ]);

  const activeSpeakingCount = useMemo(() => {
    return speakers.filter((s) => s.isSpeaking).length;
  }, [speakers]);

  const boostTier = activeColony?.boostTier || 0;
  const isVideoActiveOnStage = speakers.some((s) => s.isCameraOn) || isAnyoneScreenSharing;
  const maxStageAudience =
    boostTier >= 3
      ? isVideoActiveOnStage
        ? 300
        : 10000
      : boostTier >= 2
      ? isVideoActiveOnStage
        ? 150
        : 5000
      : isVideoActiveOnStage
      ? 50
      : 1000;

  const handleStageToggleVideo = () => {
    const currentVideoSpeakers = speakers.filter((s) => s.isCameraOn && !s.isLocal).length;
    if (isVideoOff && currentVideoSpeakers >= 5) {
      toast.error(t('Batas pembicara video di Stage tercapai (Maksimal 5 pembicara dengan video)'));
      return;
    }
    handleToggleVideo();
  };

  useEffect(() => {
    if (isMusicPlaying) {
      ambientSynth.start();
    } else {
      ambientSynth.stop();
    }
    return () => {
      ambientSynth.stop();
    };
  }, [isMusicPlaying]);

  const {
    toggleMusic,
    handlePromoteAudienceMember,
    handleStartStage,
    handleEndStage,
    handleToggleHandRaise,
    handleSaveTopic,
    handleContinueWithoutStarting,
  } = createStageSessionActions({
    t,
    channel,
    currentUser,
    socket,
    onDisconnect,
    isColonyAdminOrOwner,
    newTopicInput,
    notifyEveryone,
    isMusicPlaying,
    isHandRaised,
    isMuted,
    handleToggleMute,
    setStageTopic,
    setStageStatus,
    setUserRole,
    setIsStartStageModalOpen,
    setIsEndStageModalOpen,
    setIsChangeTopicModalOpen,
    setIsMusicPlaying,
    setIsHandRaised,
    setSpeakerUserIds,
    setRaisedHandUserIds,
  });

  return {
    userName,
    isColonyAdminOrOwner,
    stageStatus,
    stageTopic,
    isMusicPlaying,
    isHandRaised,
    stageNotifMode,
    showOwnCamera,
    showMessagePreviews,
    userRole,
    isStartStageModalOpen,
    isEndStageModalOpen,
    isChangeTopicModalOpen,
    newTopicInput,
    notifyEveryone,
    isMuted,
    isVideoOff,
    isScreenSharing,
    participants,
    isAnyoneScreenSharing,
    activeScreenStream,
    speakers,
    audience,
    activeSpeakingCount,
    maxStageAudience,
    handleToggleMute,
    handleToggleScreenShare,
    handleStageToggleVideo,
    toggleMusic,
    handlePromoteAudienceMember,
    handleStartStage,
    handleEndStage,
    handleToggleHandRaise,
    handleSaveTopic,
    handleContinueWithoutStarting,
    setIsStartStageModalOpen,
    setIsEndStageModalOpen,
    setIsChangeTopicModalOpen,
    setNewTopicInput,
    setNotifyEveryone,
    setStageNotifMode,
    setUserRole,
    setShowOwnCamera,
    setShowMessagePreviews,
  };
}
