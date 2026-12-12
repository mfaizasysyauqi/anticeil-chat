import { TooltipProvider } from '@/shared/ui/tooltip';
import { CHANNEL_HORIZONTAL_PADDING, CHANNEL_VERTICAL_PADDING } from '@/core/constants/layout';
import { cn } from '@/shared/utils/index';
import { RemoteAudioView } from '@/shared/ui/voice/video-views.tsx';
import type { StageViewProps } from '@/shared/ui/voice/stage/stage-types.ts';
import { StageControlDock } from '@/shared/ui/voice/stage/stage-control-dock.tsx';
import { StageTopBar } from '@/shared/ui/voice/stage/stage-top-bar.tsx';
import { StageWaitingView } from '@/shared/ui/voice/stage/stage-waiting-view.tsx';
import { StageLiveView } from '@/shared/ui/voice/stage/stage-live-view.tsx';
import { StageDialogs } from '@/shared/ui/voice/stage/stage-dialogs.tsx';
import { useStageSession } from '@/shared/ui/voice/stage/use-stage-session.ts';

export function StageView({
  channel,
  activeColony,
  currentUser,
  socket,
  isPlusOrAbove = false,
  onOpenServerEvents,
  onDisconnect,
  onToggleChat,
  isChatOpen = false,
}: StageViewProps) {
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
  } = useStageSession({
    channel,
    activeColony,
    currentUser,
    socket,
    isPlusOrAbove,
    onDisconnect,
  });

  return (
    <TooltipProvider>
      <div className="flex-1 min-h-0 flex flex-col h-full w-full bg-background text-foreground overflow-hidden relative select-none">
        <StageTopBar
          stageStatus={stageStatus}
          stageTopic={stageTopic}
          channelName={channel.name}
          activeSpeakingCount={activeSpeakingCount}
          audienceCount={audience.length}
          maxStageAudience={maxStageAudience}
          isHandRaised={isHandRaised}
          isChatOpen={isChatOpen}
          onToggleHandRaise={handleToggleHandRaise}
          onToggleChat={onToggleChat}
        />

        <div
          className={cn(
            'flex-1 min-h-0 overflow-y-auto max-lg:scrollbar-none custom-scrollbar flex flex-col',
            CHANNEL_HORIZONTAL_PADDING,
            CHANNEL_VERTICAL_PADDING,
          )}
        >
          {stageStatus === 'waiting' && (
            <StageWaitingView
              userName={userName}
              currentUser={currentUser}
              onStartStage={() => setIsStartStageModalOpen(true)}
              onOpenServerEvents={onOpenServerEvents}
              onContinueWithoutStarting={handleContinueWithoutStarting}
            />
          )}

          {stageStatus === 'live' && (
            <StageLiveView
              isAnyoneScreenSharing={isAnyoneScreenSharing}
              activeScreenStream={activeScreenStream}
              speakers={speakers}
              audience={audience}
              showOwnCamera={showOwnCamera}
              isColonyAdminOrOwner={isColonyAdminOrOwner}
              userRole={userRole}
              currentUserId={currentUser?.id}
              onPromoteAudienceMember={handlePromoteAudienceMember}
            />
          )}
        </div>

        <StageControlDock
          stageStatus={stageStatus}
          channel={channel}
          stageTopic={stageTopic}
          stageNotifMode={stageNotifMode}
          userRole={userRole}
          socket={socket}
          currentUser={currentUser}
          onDisconnect={onDisconnect}
          toggleMusic={toggleMusic}
          isMusicPlaying={isMusicPlaying}
          isMuted={isMuted}
          isVideoOff={isVideoOff}
          isScreenSharing={isScreenSharing}
          isHandRaised={isHandRaised}
          showOwnCamera={showOwnCamera}
          showMessagePreviews={showMessagePreviews}
          handleToggleMute={handleToggleMute}
          handleStageToggleVideo={handleStageToggleVideo}
          handleToggleScreenShare={handleToggleScreenShare}
          handleToggleHandRaise={handleToggleHandRaise}
          setIsChangeTopicModalOpen={setIsChangeTopicModalOpen}
          setIsEndStageModalOpen={setIsEndStageModalOpen}
          setNewTopicInput={setNewTopicInput}
          setStageNotifMode={setStageNotifMode}
          setUserRole={setUserRole}
          setShowOwnCamera={setShowOwnCamera}
          setShowMessagePreviews={setShowMessagePreviews}
        />

        <StageDialogs
          channel={channel}
          isStartStageModalOpen={isStartStageModalOpen}
          setIsStartStageModalOpen={setIsStartStageModalOpen}
          isEndStageModalOpen={isEndStageModalOpen}
          setIsEndStageModalOpen={setIsEndStageModalOpen}
          isChangeTopicModalOpen={isChangeTopicModalOpen}
          setIsChangeTopicModalOpen={setIsChangeTopicModalOpen}
          newTopicInput={newTopicInput}
          setNewTopicInput={setNewTopicInput}
          notifyEveryone={notifyEveryone}
          setNotifyEveryone={setNotifyEveryone}
          onStartStage={handleStartStage}
          onEndStage={handleEndStage}
          onSaveTopic={handleSaveTopic}
          onDisconnect={onDisconnect}
        />

        {participants.map((p) => (
          <RemoteAudioView key={`stage-audio-${p.socketId}`} stream={p.stream} isMuted={!p.hasAudio} />
        ))}
      </div>
    </TooltipProvider>
  );
}
