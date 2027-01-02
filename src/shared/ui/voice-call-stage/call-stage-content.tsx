import { useEffect, useState } from 'react';
import { Mic, MicOff, Monitor } from 'lucide-react';
import type { Colony, ColonyChannel } from '@/core/types';
import { cn } from '@/shared/utils/index';
import { CHANNEL_HORIZONTAL_PADDING } from '@/core/constants/layout';
import { useTranslation } from '@/core/i18n/index';
import { CommunityAvatar } from '@/shared/ui/chat-avatar';
import { DisplayNameText } from '@/shared/ui/display-name-text';
import { LocalVideoView, RemoteVideoView, ScreenVideoView } from '@/shared/ui/voice/video-views.tsx';
import { AntAppFilmstrip } from '@/shared/ui/voice/antapp-filmstrip.tsx';
import { CallAntAppSplit } from '@/shared/ui/voice-call-stage/call-antapp-split';
import { MagneticFloatingCollapseButton } from '@/shared/ui/magnetic-floating-collapse-button';
import { CallParticipantGrid } from '@/shared/ui/voice/call-participant-grid.tsx';
import type { AntAppDefinition } from '@/shared/contracts/voice/voice-ant-apps';
import type { useCallWebRTC } from '@/shared/hooks/use-call-webrtc';

export interface CallStageContentProps {
  call: ReturnType<typeof useCallWebRTC>;
  channel: ColonyChannel;
  activeColony?: Colony | null;
  currentUserName: string;
  currentUser: {
    id?: string;
    firstName?: string;
    lastName?: string;
    email?: string;
    imageUrl?: string | null;
  } | null | undefined;
  socket: import('socket.io-client').Socket | null;
  isTheaterMode: boolean;
  setIsTheaterMode: (mode: boolean) => void;
  stageAppId: string | null;
  stageActiveApp: AntAppDefinition | null;
  totalInCall: number;
  handleStopAntApp: () => void;
  isFilmstripCollapsed: boolean;
  setIsFilmstripCollapsed: (collapsed: boolean) => void;
  handleCopyCallLink: () => void;
  setIsInviteVoiceOpen: (open: boolean) => void;
  setIsAppLauncherOpen: (open: boolean) => void;
}

export function CallStageContent({
  call,
  channel,
  activeColony,
  currentUserName,
  currentUser,
  socket,
  isTheaterMode,
  setIsTheaterMode,
  stageAppId,
  stageActiveApp,
  totalInCall,
  handleStopAntApp,
  isFilmstripCollapsed,
  setIsFilmstripCollapsed,
  handleCopyCallLink,
  setIsInviteVoiceOpen,
  setIsAppLauncherOpen,
}: CallStageContentProps) {
  const {
    isAnyoneScreenSharing,
    activeScreenStream,
    isScreenSharing,
    screenSharePeer,
    handleToggleScreenShare,
    isVideoOff,
    localStream,
    isSpeakingLocal,
    isMuted,
    participants,
    screenStream,
  } = call;

  const { t } = useTranslation();
  const [localAppId, setLocalAppId] = useState<string | null>(null);
  const [focusedTileId, setFocusedTileId] = useState<string | null>(null);

  useEffect(() => {
    if (!stageAppId) {
      setLocalAppId(null);
      setFocusedTileId(null);
    }
  }, [stageAppId]);

  useEffect(() => {
    if (focusedTileId === 'screen' && !isScreenSharing) {
      setFocusedTileId(null);
      return;
    }
    if (
      focusedTileId &&
      focusedTileId !== 'local' &&
      focusedTileId !== 'screen' &&
      !participants.some((p) => p.socketId === focusedTileId)
    ) {
      setFocusedTileId(null);
    }
  }, [focusedTileId, isScreenSharing, participants]);

  useEffect(() => {
    if (!focusedTileId || isTheaterMode) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFocusedTileId(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [focusedTileId, isTheaterMode]);

  const focusedPeer =
    focusedTileId && focusedTileId !== 'local' && focusedTileId !== 'screen'
      ? participants.find((p) => p.socketId === focusedTileId) ?? null
      : null;

  if (stageAppId === null || !stageActiveApp) {
    return (
      <CallParticipantGrid
        isAnyoneScreenSharing={isAnyoneScreenSharing}
        activeScreenStream={activeScreenStream}
        isScreenSharing={isScreenSharing}
        screenSharePeer={screenSharePeer}
        handleToggleScreenShare={handleToggleScreenShare}
        isVideoOff={isVideoOff}
        localStream={localStream}
        currentUserName={currentUserName}
        currentUser={currentUser}
        isSpeakingLocal={isSpeakingLocal}
        isMuted={isMuted}
        participants={participants}
        setIsInviteVoiceOpen={setIsInviteVoiceOpen}
        setIsAppLauncherOpen={setIsAppLauncherOpen}
      />
    );
  }

  return (
    <div
      className={cn(
        'flex-1 min-h-0 flex flex-col overflow-hidden bg-background relative w-full h-full rounded-none border-0',
        isTheaterMode && 'fixed inset-0 z-50 w-screen h-screen'
      )}
    >
      {isTheaterMode && (
        <MagneticFloatingCollapseButton
          onCollapse={() => setIsTheaterMode(false)}
          tooltipText="Keluar Mode Sinematik (ESC)"
        />
      )}

      {/* Main spotlight card when a user or screen tile is clicked */}
      {focusedTileId !== null && (
        <div className={cn('flex-1 min-h-0 w-full flex flex-col pt-3 pb-2 overflow-hidden', CHANNEL_HORIZONTAL_PADDING)}>
          <button
            type="button"
            onClick={() => setFocusedTileId(null)}
            title={t('Kembali ke {{title}}', { title: stageActiveApp.title })}
            className={cn(
              'relative flex-1 min-h-0 w-full rounded-2xl bg-card border overflow-hidden flex items-center justify-center shadow-2xl cursor-pointer transition-colors group',
              (focusedTileId === 'local' && isSpeakingLocal) || focusedPeer?.isSpeaking
                ? 'border-success ring-2 ring-success/25'
                : 'border-border hover:border-primary/40',
            )}
          >
            {focusedTileId === 'screen' ? (
              activeScreenStream || screenStream ? (
                <ScreenVideoView stream={activeScreenStream || screenStream} className="w-full h-full object-contain bg-scrim" />
              ) : (
                <div className="flex flex-col items-center justify-center gap-3 text-muted-foreground">
                  <Monitor className="size-12 text-primary/60 animate-pulse" />
                  <span className="text-sm font-medium">{t('Menghubungkan streaming layar...')}</span>
                </div>
              )
            ) : focusedTileId === 'local' ? (
              !isVideoOff && localStream && localStream.getVideoTracks().some((tr) => tr.readyState === 'live' && tr.enabled) ? (
                <LocalVideoView stream={localStream} />
              ) : (
                <div className="flex flex-col items-center justify-center gap-3">
                  <CommunityAvatar
                    name={currentUserName}
                    imageUrl={currentUser?.imageUrl}
                    size={120}
                    showStatus={false}
                    className={cn(
                      'shrink-0 rounded-full transition-all aspect-square',
                      isSpeakingLocal
                        ? 'ring-4 ring-success ring-offset-4 ring-offset-card'
                        : 'ring-2 ring-border',
                    )}
                  />
                  <DisplayNameText name={currentUserName} userId={currentUser?.id} className="text-base font-semibold text-foreground" />
                </div>
              )
            ) : focusedPeer ? (
              focusedPeer.stream && focusedPeer.hasVideo && focusedPeer.stream.getVideoTracks().some((tr) => tr.readyState === 'live') ? (
                <RemoteVideoView stream={focusedPeer.stream} isMuted={false} />
              ) : (
                <div className="flex flex-col items-center justify-center gap-3">
                  <CommunityAvatar
                    name={focusedPeer.userName}
                    imageUrl={focusedPeer.userAvatar}
                    size={120}
                    showStatus={false}
                    className={cn(
                      'shrink-0 rounded-full transition-all aspect-square',
                      focusedPeer.isSpeaking
                        ? 'ring-4 ring-success ring-offset-4 ring-offset-card'
                        : 'ring-2 ring-border',
                    )}
                  />
                  <DisplayNameText name={focusedPeer.userName} userId={focusedPeer.userId} className="text-base font-semibold text-foreground" />
                </div>
              )
            ) : null}

            {/* Bottom-left identity pill */}
            <div className="absolute bottom-3 left-3 px-2.5 py-1 rounded-lg bg-scrim/90 backdrop-blur-xs flex items-center gap-1.5 text-xs font-semibold text-scrim-foreground border border-scrim-border">
              {focusedTileId === 'screen' ? (
                <>
                  <span className="size-2 rounded-full bg-destructive animate-pulse" />
                  <span>{t('Layar Anda (Live)')}</span>
                </>
              ) : focusedTileId === 'local' ? (
                <>
                  <span>{t('Anda')}</span>
                  {isMuted ? <MicOff className="size-3.5 text-destructive-400" /> : <Mic className="size-3.5 text-success-400" />}
                </>
              ) : focusedPeer ? (
                <>
                  <DisplayNameText name={focusedPeer.userName} userId={focusedPeer.userId} className="truncate max-w-[180px]" />
                  {!focusedPeer.hasAudio ? <MicOff className="size-3.5 text-destructive-400" /> : <Mic className="size-3.5 text-success-400" />}
                </>
              ) : null}
            </div>
          </button>
        </div>
      )}

      {/* Keep activity mounted in the background while a user card is spotlighted so audio/video/state stay alive */}
      <div
        className={
          focusedTileId === null
            ? 'flex-1 min-h-0 w-full flex flex-col overflow-hidden relative rounded-none border-0'
            : 'absolute inset-0 opacity-0 pointer-events-none overflow-hidden -z-10'
        }
      >
        <CallAntAppSplit
          channel={channel}
          activeColony={activeColony}
          currentUserName={currentUserName}
          currentUser={currentUser}
          participants={participants}
          totalInCall={totalInCall}
          socket={socket}
          isScreenSharing={isScreenSharing}
          screenStream={activeScreenStream || screenStream}
          onToggleScreenShare={handleToggleScreenShare}
          primaryAppId={stageAppId}
          primaryApp={stageActiveApp}
          onStopPrimary={handleStopAntApp}
          localAppId={localAppId}
          onLocalAppChange={setLocalAppId}
        />
      </div>

      {!isTheaterMode && channel.type === 'voice' && (
        <AntAppFilmstrip
          isFilmstripCollapsed={isFilmstripCollapsed}
          onToggleFilmstrip={() => setIsFilmstripCollapsed(!isFilmstripCollapsed)}
          totalInCall={totalInCall}
          isVideoOff={isVideoOff}
          localStream={localStream}
          currentUserName={currentUserName}
          currentUser={currentUser}
          isSpeakingLocal={isSpeakingLocal}
          isMuted={isMuted}
          participants={participants}
          isScreenSharing={isScreenSharing}
          screenStream={screenStream}
          onCopyCallLink={handleCopyCallLink}
          focusedTileId={focusedTileId}
          onSelectTile={setFocusedTileId}
          activityCard={{
            title: stageActiveApp.title,
            bannerImage: stageActiveApp.bannerImage,
            logoUrl: stageActiveApp.logoUrl,
          }}
        />
      )}
    </div>
  );
}
