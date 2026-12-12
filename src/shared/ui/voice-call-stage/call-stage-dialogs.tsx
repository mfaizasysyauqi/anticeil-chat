import React from 'react';
import type { Colony, ColonyChannel } from '@/core/types';
import { RemoteAudioView } from '@/shared/ui/voice/video-views.tsx';
import { ActivityLauncherDialog } from '@/shared/ui/voice/activity-launcher-dialog.tsx';
import { VoiceInviteDialog } from '@/shared/ui/voice/voice-invite-dialog.tsx';
import { CallStageFloatingCopilot } from '@/shared/ui/voice-call-stage/call-stage-floating-copilot';
import { CameraPreviewModal } from '@/shared/ui/voice/camera-preview-modal.tsx';
import type { useCallWebRTC } from '@/shared/hooks/use-call-webrtc';
import type { useFloatingAiApp } from '@/shared/ui/voice-call-stage/use-floating-ai-app';
import type { DiscordAppDefinition } from '@/shared/contracts/voice/voice-activities';

export interface CallStageDialogsProps {
  channel: ColonyChannel;
  activeColony?: Colony | null;
  onNavigateToBilling?: () => void;
  call: ReturnType<typeof useCallWebRTC>;
  floating: ReturnType<typeof useFloatingAiApp>;
  isAppLauncherOpen: boolean;
  setIsAppLauncherOpen: React.Dispatch<React.SetStateAction<boolean>>;
  stageAppId: string | null;
  stageActiveApp: DiscordAppDefinition | null;
  isInviteVoiceOpen: boolean;
  setIsInviteVoiceOpen: React.Dispatch<React.SetStateAction<boolean>>;
  copiedVoiceCallLink: boolean;
  isTheaterMode: boolean;
  handleLaunchVoiceApp: (appId: string) => void;
  handleExecuteCopyCallLink: () => void;
}

export function CallStageDialogs({
  channel,
  activeColony,
  onNavigateToBilling,
  call,
  floating,
  isAppLauncherOpen,
  setIsAppLauncherOpen,
  stageAppId,
  stageActiveApp,
  isInviteVoiceOpen,
  setIsInviteVoiceOpen,
  copiedVoiceCallLink,
  isTheaterMode,
  handleLaunchVoiceApp,
  handleExecuteCopyCallLink,
}: CallStageDialogsProps) {
  const {
    isUpgradeModalOpen,
    setIsUpgradeModalOpen,
    handleStopActivity,
    participants,
    callInviteUrl,
    currentActiveApp,
    activeAppId,
    cameraPreviewStream,
    cancelCameraPreview,
    confirmCameraPreview,
  } = call;
  const {
    floatingAiApp,
    setFloatingAiApp,
    floatingPreset,
    isFloatingPopupOpen,
    setIsFloatingPopupOpen,
  } = floating;

  return (
    <>
      <ActivityLauncherDialog
        open={isAppLauncherOpen}
        onOpenChange={setIsAppLauncherOpen}
        activeAppId={stageAppId}
        currentActiveApp={stageActiveApp}
        onLaunchApp={handleLaunchVoiceApp}
        onStopActivity={handleStopActivity}
        isUpgradeModalOpen={isUpgradeModalOpen}
        setIsUpgradeModalOpen={setIsUpgradeModalOpen}
        onNavigateToBilling={onNavigateToBilling}
        activeColony={activeColony}
      />

      <VoiceInviteDialog
        open={isInviteVoiceOpen}
        onOpenChange={setIsInviteVoiceOpen}
        channel={channel}
        activeColony={activeColony}
        callInviteUrl={callInviteUrl}
        copiedVoiceCallLink={copiedVoiceCallLink}
        onCopyCallLink={handleExecuteCopyCallLink}
        currentActiveApp={currentActiveApp}
      />

      <CallStageFloatingCopilot
        channel={channel}
        participants={participants}
        isVisible={floatingAiApp !== null}
        floatingPreset={floatingPreset}
        isFloatingPopupOpen={isFloatingPopupOpen}
        setIsFloatingPopupOpen={setIsFloatingPopupOpen}
        setFloatingAiApp={setFloatingAiApp}
        activeAppId={activeAppId}
        onStopActivity={handleStopActivity}
        isTheaterMode={isTheaterMode}
      />

      {participants.map((p) => (
        <RemoteAudioView key={`call-audio-${p.socketId}`} stream={p.stream} isMuted={!p.hasAudio} />
      ))}

      {cameraPreviewStream && (
        <CameraPreviewModal
          stream={cameraPreviewStream}
          onCancel={cancelCameraPreview}
          onConfirm={confirmCameraPreview}
        />
      )}
    </>
  );
}
