import type { StageControlDockProps } from '@/features/voice/presentation/components/stage/stage-control-dock-types';
export type { StageControlDockProps } from '@/features/voice/presentation/components/stage/stage-control-dock-types';
import { VOICE_BOTTOM_BAR_STYLES } from '@/shared/contracts/voice/constants.ts';
import { StageControlDockInviteButton } from '@/features/voice/presentation/components/stage/stage-control-dock-invite-button';
import { StageControlDockAvPill } from '@/features/voice/presentation/components/stage/stage-control-dock-av-pill';
import { StageControlDockTools } from '@/features/voice/presentation/components/stage/stage-control-dock-tools';
import { StageControlDockMoreMenu } from '@/features/voice/presentation/components/stage/stage-control-dock-more-menu';
import { StageControlDockDisconnect } from '@/features/voice/presentation/components/stage/stage-control-dock-disconnect';
import { StageControlDockFullscreen } from '@/features/voice/presentation/components/stage/stage-control-dock-fullscreen';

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
