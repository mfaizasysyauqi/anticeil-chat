import React from 'react';
import type { Colony, ColonyChannel } from '@/core/types';
import { RemoteAudioView } from '@/shared/ui/voice/video-views.tsx';
import { ActivityLauncherDialog } from '@/shared/ui/voice/activity-launcher-dialog.tsx';
import { VoiceInviteDialog } from '@/shared/ui/voice/voice-invite-dialog.tsx';
import { CameraPreviewModal } from '@/shared/ui/voice/camera-preview-modal.tsx';
import type { useCallWebRTC } from '@/shared/hooks/use-call-webrtc';
import type { DiscordAppDefinition } from '@/shared/contracts/voice/voice-activities';

export interface CallStageDialogsProps {
  channel: ColonyChannel;
  activeColony?: Colony | null;
  onNavigateToBilling?: () => void;
  call: ReturnType<typeof useCallWebRTC>;
  isAppLauncherOpen: boolean;
  setIsAppLauncherOpen: React.Dispatch<React.SetStateAction<boolean>>;
  stageAppId: string | null;
  stageActiveApp: DiscordAppDefinition | null;
  isInviteVoiceOpen: boolean;
  setIsInviteVoiceOpen: React.Dispatch<React.SetStateAction<boolean>>;
  copiedVoiceCallLink: boolean;
  handleLaunchVoiceApp: (appId: string) => void;
  handleExecuteCopyCallLink: () => void;
}

export function CallStageDialogs({
  channel,
  activeColony,
  onNavigateToBilling,
  call,
  isAppLauncherOpen,
  setIsAppLauncherOpen,
  stageAppId,
  stageActiveApp,
  isInviteVoiceOpen,
  setIsInviteVoiceOpen,
  copiedVoiceCallLink,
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
    cameraPreviewStream,
    cancelCameraPreview,
    confirmCameraPreview,
  } = call;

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
