import type { StageControlDockProps } from '@/shared/ui/voice/stage/stage-control-dock-types.ts';
export type { StageControlDockProps } from '@/shared/ui/voice/stage/stage-control-dock-types.ts';
import { VOICE_BOTTOM_BAR_STYLES } from '@/shared/contracts/voice/constants.ts';
import { StageControlDockInviteButton } from '@/shared/ui/voice/stage/stage-control-dock-invite-button.tsx';
import { StageControlDockAvPill } from '@/shared/ui/voice/stage/stage-control-dock-av-pill.tsx';
import { StageControlDockTools } from '@/shared/ui/voice/stage/stage-control-dock-tools.tsx';
import { StageControlDockMoreMenu } from '@/shared/ui/voice/stage/stage-control-dock-more-menu.tsx';
import { StageControlDockDisconnect } from '@/shared/ui/voice/stage/stage-control-dock-disconnect.tsx';
import { StageControlDockFullscreen } from '@/shared/ui/voice/stage/stage-control-dock-fullscreen.tsx';

export function StageControlDock({
  stageStatus,
  channel,
  stageTopic,
  stageNotifMode,
  userRole,
  socket,
  currentUser,
  onDisconnect,
  toggleMusic,
  isMusicPlaying,
  isMuted,
  isVideoOff,
  isScreenSharing,
  isHandRaised,
  showOwnCamera,
  showMessagePreviews,
  handleToggleMute,
  handleStageToggleVideo,
  handleToggleScreenShare,
  handleToggleHandRaise,
  setIsChangeTopicModalOpen,
  setIsEndStageModalOpen,
  setNewTopicInput,
  setStageNotifMode,
  setUserRole,
  setShowOwnCamera,
  setShowMessagePreviews,
  canRecord,
  isRecording,
  recordingSeconds,
  onToggleRecording,
}: StageControlDockProps) {
  return (
    <>
          {stageStatus === 'live' && (
          <div className={VOICE_BOTTOM_BAR_STYLES.CONTAINER}>
            <StageControlDockInviteButton />

            <div className="flex items-center justify-center gap-1.5 sm:gap-3">
              <StageControlDockAvPill
                isMuted={isMuted}
                isVideoOff={isVideoOff}
                handleToggleMute={handleToggleMute}
                handleStageToggleVideo={handleStageToggleVideo}
              />

              <div className={VOICE_BOTTOM_BAR_STYLES.PILL_GAP}>
                <StageControlDockTools
                  isScreenSharing={isScreenSharing}
                  isMusicPlaying={isMusicPlaying}
                  isHandRaised={isHandRaised}
                  userRole={userRole}
                  channel={channel}
                  currentUser={currentUser}
                  socket={socket}
                  setUserRole={setUserRole}
                  handleToggleScreenShare={handleToggleScreenShare}
                  toggleMusic={toggleMusic}
                  handleToggleHandRaise={handleToggleHandRaise}
                  canRecord={canRecord}
                  isRecording={isRecording}
                  recordingSeconds={recordingSeconds}
                  onToggleRecording={onToggleRecording}
                />
                <StageControlDockMoreMenu
                  stageTopic={stageTopic}
                  stageNotifMode={stageNotifMode}
                  userRole={userRole}
                  socket={socket}
                  channel={channel}
                  currentUser={currentUser}
                  showOwnCamera={showOwnCamera}
                  showMessagePreviews={showMessagePreviews}
                  isScreenSharing={isScreenSharing}
                  isMusicPlaying={isMusicPlaying}
                  isHandRaised={isHandRaised}
                  setIsChangeTopicModalOpen={setIsChangeTopicModalOpen}
                  setNewTopicInput={setNewTopicInput}
                  setStageNotifMode={setStageNotifMode}
                  setUserRole={setUserRole}
                  setShowOwnCamera={setShowOwnCamera}
                  setShowMessagePreviews={setShowMessagePreviews}
                  handleToggleHandRaise={handleToggleHandRaise}
                  handleToggleScreenShare={handleToggleScreenShare}
                  toggleMusic={toggleMusic}
                />
              </div>

              <StageControlDockDisconnect
                stageStatus={stageStatus}
                userRole={userRole}
                setIsEndStageModalOpen={setIsEndStageModalOpen}
                onDisconnect={onDisconnect}
              />
            </div>

            <StageControlDockFullscreen />
          </div>
          )}
    </>
  );
}
