import { Socket } from 'socket.io-client';
import { ColonyChannel, Colony } from '@/features/chat/domain/entities/chat-types';
import { DiscordAppDefinition } from '@/features/voice/data/voice-activities';
import { YouTubeWatchTogether } from '@/features/voice/presentation/components/activities/youtube-watch-together';
import { WhiteboardCanvas } from '@/features/voice/presentation/components/activities/whiteboard-canvas';
import { ChessGame } from '@/features/voice/presentation/components/activities/chess-game';
import { ScreenShareView } from '@/features/voice/presentation/components/activities/screen-share-view';
import { AnticeilPlatformStage } from '@/features/voice/presentation/components/activities/anticeil-platform-stage';
import { AtlasCopilotStage } from '@/features/voice/presentation/components/activities/atlas-copilot-stage';
import { ColonyAppStage } from '@/features/voice/presentation/components/activities/colony-app-stage';

export interface ActivityStageProps {
  activeAppId: string;
  currentActiveApp?: DiscordAppDefinition | null;
  channel: ColonyChannel;
  activeColony?: Colony | null;
  currentUserName: string;
  currentUser?: any;
  participants?: any[];
  totalInCall: number;
  socket: Socket | null;
  onStopActivity: () => void;
  isScreenSharing?: boolean;
  screenStream?: MediaStream | null;
  onToggleScreenShare?: () => void;
}

export function ActivityStage({
  activeAppId,
  currentActiveApp: _currentActiveApp,
  channel,
  activeColony,
  currentUserName,
  currentUser,
  participants,
  totalInCall: _totalInCall,
  socket,
  onStopActivity,
  isScreenSharing,
  screenStream,
  onToggleScreenShare,
}: ActivityStageProps) {
  return (
    <div className="flex-1 min-h-0 overflow-hidden relative flex flex-col bg-background rounded-none border-0">
      {(activeAppId === 'watch-together' || activeAppId === 'youtube') && (
        <YouTubeWatchTogether
          channel={channel}
          currentUserName={currentUserName}
          currentUser={currentUser}
          participants={participants}
          socket={socket}
        />
      )}

      {activeAppId === 'whiteboard' && (
        <WhiteboardCanvas
          channel={channel}
          socket={socket}
          currentUser={currentUser}
          currentUserName={currentUserName}
          participants={participants}
        />
      )}

      {(activeAppId === 'chess' || activeAppId === 'anticeil-chess') && (
        <ChessGame
          channel={channel}
          socket={socket}
          currentUserName={currentUserName}
          currentUser={currentUser}
          participants={participants}
        />
      )}

      {activeAppId === 'screenshare' && (
        <ScreenShareView
          channel={channel}
          isScreenSharing={isScreenSharing}
          screenStream={screenStream}
          currentUserName={currentUserName}
          onToggleScreenShare={onToggleScreenShare}
          onStopActivity={onStopActivity}
        />
      )}

      {(activeAppId === 'anticeil-flow' || activeAppId === 'flow' || activeAppId === 'anticeil-platform' || activeAppId === 'platform') && (
        <AnticeilPlatformStage
          channel={channel}
          socket={socket}
          currentUserName={currentUserName}
          currentUser={currentUser}
          participants={participants}
        />
      )}

      {(activeAppId === 'atlas-copilot' ||
        activeAppId === 'atlas-interview' ||
        activeAppId === 'atlas-live-dub') && (
        <AtlasCopilotStage
          channel={channel}
          participants={participants}
          initialPreset={activeAppId === 'atlas-live-dub' ? 'live_dub' : 'interview'}
        />
      )}

      {activeAppId !== 'watch-together' &&
        activeAppId !== 'youtube' &&
        activeAppId !== 'whiteboard' &&
        activeAppId !== 'chess' &&
        activeAppId !== 'anticeil-chess' &&
        activeAppId !== 'screenshare' &&
        activeAppId !== 'anticeil-flow' &&
        activeAppId !== 'flow' &&
        activeAppId !== 'anticeil-platform' &&
        activeAppId !== 'platform' &&
        activeAppId !== 'atlas-copilot' &&
        activeAppId !== 'atlas-interview' &&
        activeAppId !== 'atlas-live-dub' && (
          <ColonyAppStage
            appId={activeAppId}
            channel={channel}
            activeColony={activeColony}
            socket={socket}
            currentUserName={currentUserName}
            currentUser={currentUser}
            participants={participants}
          />
        )}
    </div>
  );
}
