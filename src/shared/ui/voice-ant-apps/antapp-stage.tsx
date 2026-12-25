import { Socket } from 'socket.io-client';
import { ColonyChannel, Colony } from '@/core/types';
import { AntAppDefinition } from '@/shared/contracts/voice/voice-ant-apps';
import { YouTubeWatchTogether } from '@/shared/ui/voice-ant-apps/youtube-watch-together';
import { WhiteboardCanvas } from '@/shared/ui/voice-ant-apps/whiteboard-canvas';
import { ChessGame } from '@/shared/ui/voice-ant-apps/chess-game';
import { ScreenShareView } from '@/shared/ui/voice-ant-apps/screen-share-view';
import { AnticeilPlatformStage } from '@/shared/ui/voice-ant-apps/anticeil-platform-stage';
import { InterviewCopilotStage } from '@/shared/ui/voice-ant-apps/interview-copilot-stage';
import { NotetakerAntAppStage } from '@/features/notetaker/presentation/components/notetaker-antapp-stage';
import { ColorCardsAntAppStage } from '@/features/color-cards/presentation/components/color-cards-antapp-stage';
import { PdfToolkitStage } from '@/features/pdf-toolkit/presentation/components/pdf-toolkit-stage';
import { StudioPage } from '@/features/studio/presentation/pages/studio-page';
import { InstalledAntAppStage } from '@/shared/ui/voice-ant-apps/installed-antapp-stage';

export interface AntAppStageProps {
  activeAppId: string;
  currentActiveApp?: AntAppDefinition | null;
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

      {(activeAppId === 'interview-copilot' || activeAppId === 'atlas-interview') && (
        <InterviewCopilotStage
          channel={channel}
          participants={participants}
          initialPreset="interview"
        />
      )}

      {(activeAppId === 'live-dub' || activeAppId === 'atlas-live-dub') && (
        <InterviewCopilotStage
          channel={channel}
          participants={participants}
          initialPreset="live_dub"
          variant="live_dub"
        />
      )}

      {activeAppId === 'color-cards' && (
        <ColorCardsAntAppStage channel={channel} socket={socket} currentUser={currentUser} />
      )}

      {activeAppId === 'notetaker' && (
        <NotetakerAntAppStage participants={participants} />
      )}

      {activeAppId === 'pdf-toolkit' && <PdfToolkitStage />}

      {activeAppId === 'anticeil-studio' && <StudioPage />}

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
        activeAppId !== 'interview-copilot' &&
        activeAppId !== 'atlas-interview' &&
        activeAppId !== 'live-dub' &&
        activeAppId !== 'atlas-live-dub' &&
        activeAppId !== 'notetaker' &&
        activeAppId !== 'color-cards' &&
        activeAppId !== 'anticeil-studio' &&
        activeAppId !== 'pdf-toolkit' && (
          <InstalledAntAppStage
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
