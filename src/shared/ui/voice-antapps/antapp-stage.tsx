import { Socket } from 'socket.io-client';
import { ColonyChannel, Colony } from '@/core/types';
import { DiscordAppDefinition } from '@/shared/contracts/voice/voice-antapps';
import { YouTubeWatchTogether } from '@/shared/ui/voice-antapps/youtube-watch-together';
import { WhiteboardCanvas } from '@/shared/ui/voice-antapps/whiteboard-canvas';
import { ChessGame } from '@/shared/ui/voice-antapps/chess-game';
import { ScreenShareView } from '@/shared/ui/voice-antapps/screen-share-view';
import { AnticeilPlatformStage } from '@/shared/ui/voice-antapps/anticeil-platform-stage';
import { AtlasCopilotStage } from '@/shared/ui/voice-antapps/atlas-copilot-stage';
import { NotetakerAntAppStage } from '@/features/notetaker/presentation/components/notetaker-antapp-stage';
import { PdfToolkitStage } from '@/features/pdf-toolkit/presentation/components/pdf-toolkit-stage';
import { ColonyAppStage } from '@/shared/ui/voice-antapps/colony-app-stage';

export interface AntAppStageProps {
  activeAppId: string;
  currentActiveApp?: DiscordAppDefinition | null;
  channel: ColonyChannel;
  activeColony?: Colony | null;
  currentUserName: string;
  currentUser?: any;
  participants?: any[];
  totalInCall: number;
  socket: Socket | null;
  onStopAntApp: () => void;
  isScreenSharing?: boolean;
  screenStream?: MediaStream | null;
  onToggleScreenShare?: () => void;
}

export function AntAppStage({
  activeAppId,
  currentActiveApp: _currentActiveApp,
  channel,
  activeColony,
  currentUserName,
  currentUser,
  participants,
  totalInCall: _totalInCall,
  socket,
  onStopAntApp,
  isScreenSharing,
  screenStream,
  onToggleScreenShare,
}: AntAppStageProps) {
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
          onStopAntApp={onStopAntApp}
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

      {activeAppId === 'notetaker' && (
        <NotetakerAntAppStage participants={participants} />
      )}

      {activeAppId === 'pdf-toolkit' && <PdfToolkitStage />}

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
        activeAppId !== 'atlas-live-dub' &&
        activeAppId !== 'notetaker' &&
        activeAppId !== 'pdf-toolkit' && (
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
