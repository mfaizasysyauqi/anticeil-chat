import type { Socket } from 'socket.io-client';
import type { ColonyChannel } from '@/chat/chat-types';
import { VOICE_BOTTOM_BAR_STYLES } from '../../constants';
import { StageControlDockInviteButton } from './stage-control-dock-invite-button';
import { StageControlDockAvPill } from './stage-control-dock-av-pill';
import { StageControlDockTools } from './stage-control-dock-tools';
import { StageControlDockMoreMenu } from './stage-control-dock-more-menu';
import { StageControlDockDisconnect } from './stage-control-dock-disconnect';
import { StageControlDockFullscreen } from './stage-control-dock-fullscreen';

export interface StageControlDockProps {
  stageStatus: 'waiting' | 'live';
  channel: ColonyChannel;
  stageTopic: string;
  stageNotifMode: 'all' | 'mentions' | 'muted';
  userRole: 'moderator' | 'speaker' | 'audience';
  socket: Socket | null;
  currentUser: { id?: string; name?: string; imageUrl?: string | null } | null | undefined;
  onDisconnect: (() => void) | undefined;
  toggleMusic: () => void;
  isMusicPlaying: boolean;
  isMuted: boolean;
  isVideoOff: boolean;
  isScreenSharing: boolean;
  isHandRaised: boolean;
  showOwnCamera: boolean;
  showMessagePreviews: boolean;
  handleToggleMute: () => void;
  handleStageToggleVideo: () => void;
  handleToggleScreenShare: () => void;
  handleToggleHandRaise: () => void;
  setIsChangeTopicModalOpen: (open: boolean) => void;
  setIsEndStageModalOpen: (open: boolean) => void;
  setNewTopicInput: (value: string) => void;
  setStageNotifMode: (mode: 'all' | 'mentions' | 'muted') => void;
  setUserRole: (role: 'moderator' | 'speaker' | 'audience') => void;
  setShowOwnCamera: (value: boolean) => void;
  setShowMessagePreviews: (value: boolean) => void;
}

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
