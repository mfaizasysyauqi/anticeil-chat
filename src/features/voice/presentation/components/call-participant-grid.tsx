import {
  Monitor,
  MonitorOff,
  Mic,
  MicOff,
  UserPlus,
  Shapes,
} from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { CommunityAvatar } from '@/features/chat/presentation/components/chat-avatar';
import { DisplayNameText } from '@/features/profile/presentation/components/display-name-text';
import { cn } from '@/shared/utils/index';
import { CHANNEL_HORIZONTAL_PADDING } from '@/core/constants/layout';
import { LocalVideoView, RemoteVideoView, ScreenVideoView } from '@/features/voice/presentation/components/video-views';
import { useTranslation } from '@/core/i18n/index';

import type { CallParticipant } from '@/features/voice/domain/entities/index';
export type { CallParticipant };

export interface CallParticipantGridProps {
  isAnyoneScreenSharing: boolean;
  activeScreenStream: MediaStream | null;
  isScreenSharing: boolean;
  screenSharePeer?: CallParticipant;
  handleToggleScreenShare: () => void;
  isVideoOff: boolean;
  localStream: MediaStream | null;
  currentUserName: string;
  currentUser?: {
    id?: string;
    imageUrl?: string | null;
    email?: string;
  } | null;
  isSpeakingLocal: boolean;
  isMuted: boolean;
  participants: CallParticipant[];
  setIsInviteVoiceOpen: (open: boolean) => void;
  setIsAppLauncherOpen: (open: boolean) => void;
}

export function CallParticipantGrid({
  isAnyoneScreenSharing,
  activeScreenStream,
  isScreenSharing,
  screenSharePeer,
  handleToggleScreenShare,
  isVideoOff,
  localStream,
  currentUserName,
  currentUser,
  isSpeakingLocal,
  isMuted,
  participants,
  setIsInviteVoiceOpen,
  setIsAppLauncherOpen,
}: CallParticipantGridProps) {
  const { t } = useTranslation();
  if (isAnyoneScreenSharing) {
    return (
      <div className={cn('flex-1 min-h-0 flex flex-col overflow-hidden w-full h-full bg-background py-3 gap-3', CHANNEL_HORIZONTAL_PADDING)}>
        {/* Main Hero Screen View */}
        <div className="flex-1 min-h-0 relative rounded-2xl overflow-hidden bg-scrim border border-border shadow-2xl flex items-center justify-center group">
          {activeScreenStream ? (
            <ScreenVideoView stream={activeScreenStream} className="w-full h-full" />
          ) : (
            <div className="flex flex-col items-center justify-center gap-3 text-muted-foreground">
              <Monitor className="w-12 h-12 text-primary/60 animate-pulse" />
              <span className="text-sm font-medium">{t('Menghubungkan streaming layar...')}</span>
            </div>
          )}

          {/* Top Badge Overlay - Hidden by default, visible on video hover, expands on badge hover */}
          <div className="absolute top-3 left-3 z-10 opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none group-hover:pointer-events-auto">
            <div className="group/badge flex items-center gap-2 px-3 py-1.5 rounded-full bg-scrim/90 hover:bg-scrim text-scrim-foreground border border-scrim-border backdrop-blur-md shadow-xl transition-all duration-200 cursor-default">
              <span className="w-2 h-2 rounded-full bg-destructive animate-pulse shrink-0" />
              <Monitor className="w-4 h-4 text-success-text shrink-0" />
              <span className="max-w-0 overflow-hidden whitespace-nowrap opacity-0 group-hover/badge:max-w-[200px] group-hover/badge:opacity-100 transition-all duration-300 text-xs font-bold text-scrim-foreground tracking-wide">
                {isScreenSharing
                  ? t('Layar Anda (Live)')
                  : t('Layar {{name}} (Live)', {
                      name: screenSharePeer?.userName || t('Rekan'),
                    })}
              </span>
            </div>
          </div>

          {/* Top Right Stop Button if Local Sharing - Hidden by default, visible on video hover, expands on button hover */}
          {isScreenSharing && (
            <div className="absolute top-3 right-3 z-10 opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none group-hover:pointer-events-auto">
              <button
                type="button"
                onClick={handleToggleScreenShare}
                className="group/btn flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-destructive-solid/90 hover:bg-destructive-solid text-destructive-foreground border border-scrim-border backdrop-blur-md shadow-xl transition-all hover:scale-105 active:scale-95 cursor-pointer"
                title={t('Hentikan Berbagi')}
              >
                <MonitorOff className="w-4 h-4 shrink-0" />
                <span className="max-w-0 overflow-hidden whitespace-nowrap opacity-0 group-hover/btn:max-w-[140px] group-hover/btn:opacity-100 transition-all duration-300 text-xs font-semibold">
                  {t('Hentikan Berbagi')}
                </span>
              </button>
            </div>
          )}
        </div>

        {/* Bottom Participant Filmstrip */}
        <div className="h-24 sm:h-28 shrink-0 flex items-center justify-center gap-2.5 overflow-x-auto px-1 py-1 no-scrollbar">
          {/* Local Participant Tile */}
          <div className="w-32 sm:w-40 h-full rounded-xl bg-card border border-border relative overflow-hidden shrink-0 flex items-center justify-center shadow-lg group">
            {!isVideoOff && localStream && localStream.getVideoTracks().some((t) => t.readyState === 'live' && t.enabled) ? (
              <LocalVideoView stream={localStream} />
            ) : (
              <div className="flex flex-col items-center justify-center gap-1">
                <CommunityAvatar
                  name={currentUserName}
                  imageUrl={currentUser?.imageUrl}
                  size={44}
                  showStatus={false}
                  className={cn(
                    'shrink-0 rounded-full transition-all aspect-square',
                    isSpeakingLocal
                      ? 'ring-2 ring-success ring-offset-2 ring-offset-card'
                      : 'ring-1 ring-border',
                  )}
                />
              </div>
            )}
            <div className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded bg-scrim/85 backdrop-blur-xs flex items-center gap-1 text-xss font-semibold text-scrim-foreground border border-scrim-border">
              <DisplayNameText name={currentUserName} userId={currentUser?.id} className="truncate max-w-[90px]" />
              {isMuted ? <MicOff className="w-2.5 h-2.5 text-destructive-text" /> : <Mic className="w-2.5 h-2.5 text-success-text" />}
            </div>
          </div>

          {/* Remote Participants Tiles */}
          {participants.map((peer) => (
            <div
              key={peer.socketId}
              className="w-32 sm:w-40 h-full rounded-xl bg-card border border-border relative overflow-hidden shrink-0 flex items-center justify-center shadow-lg group"
            >
              {peer.stream && peer.hasVideo && peer.stream.getVideoTracks().some((t) => t.readyState === 'live') ? (
                <RemoteVideoView stream={peer.stream} isMuted={false} />
              ) : (
                <div className="flex flex-col items-center justify-center gap-1">
                  <CommunityAvatar
                    name={peer.userName}
                    imageUrl={peer.userAvatar}
                    size={44}
                    showStatus={false}
                    className={cn(
                      'shrink-0 rounded-full transition-all aspect-square',
                      peer.isSpeaking
                        ? 'ring-2 ring-success ring-offset-2 ring-offset-card'
                        : 'ring-1 ring-border',
                    )}
                  />
                  <DisplayNameText
                    name={peer.userName}
                    userId={peer.userId}
                    className="text-xss text-muted-foreground font-medium truncate max-w-[90px]"
                  />
                </div>
              )}
              <div className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded bg-scrim/85 backdrop-blur-xs flex items-center gap-1 text-xss font-semibold text-scrim-foreground border border-scrim-border">
                <DisplayNameText name={peer.userName} userId={peer.userId} className="truncate max-w-[90px]" />
                {!peer.hasAudio ? <MicOff className="w-2.5 h-2.5 text-destructive-text" /> : <Mic className="w-2.5 h-2.5 text-success-text" />}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Normal Participant Grid View (Case B2)
  return (
    <div className={cn('flex-1 min-h-0 flex items-center justify-center overflow-hidden w-full h-full py-2 sm:py-3', CHANNEL_HORIZONTAL_PADDING)}>
      <div
        className={cn(
          'w-full h-full max-h-full flex flex-col md:grid items-center justify-center gap-2.5 sm:gap-4 transition-all duration-300',
          participants.length <= 1 && 'md:grid-cols-2 w-full',
          (participants.length === 2 || participants.length === 3) && 'grid-cols-2 w-full',
          participants.length >= 4 && 'grid-cols-2 md:grid-cols-3 w-full',
        )}
      >
        {/* LOCAL PARTICIPANT TILE */}
        <div
          className="relative flex-1 min-h-0 w-full md:aspect-video md:max-h-[calc(100vh-180px)] rounded-2xl overflow-hidden flex items-center justify-center transition-all bg-card border border-border/60 shadow-xl group"
        >
          {!isVideoOff && localStream && localStream.getVideoTracks().some((t) => t.readyState === 'live' && t.enabled) ? (
            <LocalVideoView stream={localStream} />
          ) : (
            <div className="flex flex-col items-center justify-center gap-3 py-6">
              <div className="relative">
                <CommunityAvatar
                  name={currentUserName}
                  imageUrl={currentUser?.imageUrl}
                  size={96}
                  showStatus={false}
                  className={cn(
                    'shrink-0 rounded-full transition-all duration-300 relative z-10 aspect-square',
                    isSpeakingLocal
                      ? 'ring-4 ring-success ring-offset-4 ring-offset-background scale-105'
                      : 'ring-2 ring-border',
                  )}
                />
                {isSpeakingLocal && (
                  <div className="absolute inset-0 rounded-full bg-success/25 blur-xl animate-pulse -z-0" />
                )}
              </div>
            </div>
          )}

          {/* Status Pill Bottom-Left */}
          <div className="absolute bottom-3 left-3 px-2.5 py-1 rounded-lg bg-card/85 backdrop-blur-xs flex items-center gap-2 text-xs font-semibold text-foreground border border-border/60 z-10 shadow-xs">
            <DisplayNameText name={currentUserName} userId={currentUser?.id} className="truncate max-w-[140px]" />
            {isMuted && <MicOff className="w-3.5 h-3.5 text-destructive-text" />}
          </div>

          {isScreenSharing && (
            <div className="absolute top-3 left-3 px-2.5 py-0.5 rounded bg-primary text-xss font-bold text-primary-foreground flex items-center gap-1 z-10 shadow-xs">
              <Monitor className="w-3 h-3" /> {t('Berbagi Layar')}
            </div>
          )}
        </div>

        {/* SOLO PROMPT CARD */}
        {participants.length === 0 && (
          <div className="relative flex-1 min-h-0 w-full md:aspect-video md:max-h-[calc(100vh-180px)] rounded-2xl bg-card border border-border/60 overflow-hidden flex flex-col items-center justify-center p-6 text-center shadow-xl">
            {/* Discord Activity Illustration: Purple Turtle, Star Trophy, Green Polyhedron */}
            <div className="relative mb-5 flex items-center justify-center">
              <div className="w-28 h-28 rounded-full bg-primary/10 blur-2xl absolute -inset-2" />
              <div className="relative flex items-center justify-center gap-3">
                <span className="text-4xl sm:text-5xl filter drop-shadow-2xl hover:scale-110 transition-transform cursor-default select-none">
                  🐢
                </span>
                <span className="text-4xl sm:text-5xl filter drop-shadow-2xl -mt-4 hover:scale-110 transition-transform cursor-default select-none">
                  🏆
                </span>
                <span className="text-4xl sm:text-5xl filter drop-shadow-2xl hover:scale-110 transition-transform cursor-default select-none">
                  💎
                </span>
              </div>
            </div>

            <h3 className="text-base sm:text-lg font-extrabold text-foreground tracking-tight mb-1.5">
              {t('Anda satu-satunya di sini')}
            </h3>
            <p className="text-xs sm:text-sm text-muted-foreground max-w-sm mb-5 leading-relaxed">
              {t('Undang teman atau mulai aktivitas game & streaming bersama untuk meramaikan panggilan ini!')}
            </p>

            <div className="flex items-center gap-3">
              <Button
                onClick={() => setIsInviteVoiceOpen(true)}
                className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold px-4 py-2 rounded-xl text-xs sm:text-sm gap-2 shadow-lg shadow-primary/20 transition-all hover:scale-105 active:scale-95 cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                <span>{t('Undang Teman')}</span>
              </Button>
              <Button
                variant="outline"
                onClick={() => setIsAppLauncherOpen(true)}
                className="border-border hover:bg-muted text-foreground font-semibold px-4 py-2 rounded-xl text-xs sm:text-sm gap-2 transition-all hover:scale-105 active:scale-95 cursor-pointer"
              >
                <Shapes className="w-4 h-4 text-success-text" />
                <span>{t('Mulai Aktivitas')}</span>
              </Button>
            </div>
          </div>
        )}

        {/* REMOTE PARTICIPANTS TILES */}
        {participants.map((peer) => (
          <div
            key={peer.socketId}
            className="relative flex-1 min-h-0 w-full md:aspect-video md:max-h-[calc(100vh-180px)] rounded-2xl bg-card border border-border/60 overflow-hidden flex items-center justify-center transition-all shadow-xl group"
          >
            {peer.stream && peer.hasVideo && peer.stream.getVideoTracks().some((t) => t.readyState === 'live') ? (
              <RemoteVideoView stream={peer.stream} isMuted={false} />
            ) : (
              <div className="flex flex-col items-center justify-center gap-3 py-6">
                <div className="relative">
                  <CommunityAvatar
                    name={peer.userName}
                    imageUrl={peer.userAvatar}
                    size={96}
                    showStatus={false}
                    className={cn(
                      'shrink-0 rounded-full transition-all duration-300 relative z-10 aspect-square',
                      peer.isSpeaking
                        ? 'ring-4 ring-success ring-offset-4 ring-offset-background scale-105'
                        : 'ring-2 ring-border',
                    )}
                  />
                  {peer.isSpeaking && (
                    <div className="absolute inset-0 rounded-full bg-success/25 blur-xl animate-pulse -z-0" />
                  )}
                </div>
                <div className="flex flex-col items-center">
                  <DisplayNameText name={peer.userName} userId={peer.userId} className="text-sm sm:text-base font-bold text-foreground tracking-wide" />
                </div>
              </div>
            )}

            <div className="absolute bottom-3 left-3 px-2.5 py-1 rounded-lg bg-card/85 backdrop-blur-xs flex items-center gap-2 text-xs font-semibold text-foreground border border-border/60 z-10 shadow-xs">
              <DisplayNameText name={peer.userName} userId={peer.userId} className="truncate max-w-[140px]" />
              {!peer.hasAudio && <MicOff className="w-3.5 h-3.5 text-destructive-text" />}
            </div>

            {peer.isScreenSharing && (
              <div className="absolute top-3 left-3 px-2.5 py-0.5 rounded bg-primary text-xss font-bold text-primary-foreground flex items-center gap-1 z-10">
                <Monitor className="w-3 h-3" /> {t('Berbagi Layar')}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
