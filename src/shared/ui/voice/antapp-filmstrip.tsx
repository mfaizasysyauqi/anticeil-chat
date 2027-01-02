import {
  ChevronUp,
  ChevronDown,
  Users,
  Mic,
  MicOff,
  Copy,
} from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { CommunityAvatar } from '@/shared/ui/chat-avatar';
import { DisplayNameText } from '@/shared/ui/display-name-text';
import { cn } from '@/shared/utils/index';
import { CHANNEL_HORIZONTAL_PADDING } from '@/core/constants/layout';
import type { CallParticipant } from '@/shared/contracts/voice/index';
import { LocalVideoView, RemoteVideoView, ScreenVideoView } from '@/shared/ui/voice/video-views.tsx';
import { useTranslation } from '@/core/i18n/index';

export interface AntAppFilmstripProps {
  isFilmstripCollapsed: boolean;
  onToggleFilmstrip: () => void;
  totalInCall: number;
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
  isScreenSharing: boolean;
  screenStream: MediaStream | null;
  onCopyCallLink: () => void;
  focusedTileId?: string | null;
  onSelectTile?: (tileId: string | null) => void;
  activityCard?: {
    title: string;
    bannerImage?: string;
    logoUrl?: string;
  } | null;
}

export function AntAppFilmstrip({
  isFilmstripCollapsed,
  onToggleFilmstrip,
  totalInCall,
  isVideoOff,
  localStream,
  currentUserName,
  currentUser,
  isSpeakingLocal,
  isMuted,
  participants,
  isScreenSharing,
  screenStream,
  onCopyCallLink,
  focusedTileId = null,
  onSelectTile,
  activityCard = null,
}: AntAppFilmstripProps) {
  const { t } = useTranslation();
  return (
    <div className={cn('shrink-0 flex flex-col items-center z-10 pb-1 w-full', CHANNEL_HORIZONTAL_PADDING)}>
      {/* Collapse / Expand Toggle Pill (Discord Style) */}
      <button
        onClick={onToggleFilmstrip}
        className="h-5 px-3 -mb-1 rounded-full bg-card hover:bg-muted text-foreground/80 hover:text-foreground text-xss font-semibold flex items-center gap-1.5 transition-all border border-border shadow-md cursor-pointer z-20"
        title={isFilmstripCollapsed ? t('Tampilkan Kamera Peserta') : t('Sembunyikan Kamera Peserta')}
      >
        {isFilmstripCollapsed ? (
          <>
            <ChevronUp className="size-3 text-primary" />
            <Users className="size-2.5" />
            <span>{t('Kamera & Peserta ({{count}})', { count: totalInCall })}</span>
          </>
        ) : (
          <>
            <ChevronDown className="size-3 text-muted-foreground" />
            <Users className="size-2.5" />
            <span>{t('Sembunyikan ({{count}})', { count: totalInCall })}</span>
          </>
        )}
      </button>

      {/* Video Cards Filmstrip (Horizontally centered or scrollable like Discord) */}
      {!isFilmstripCollapsed && (
        <div className="w-full max-w-full py-1 flex items-center justify-start sm:justify-center gap-2 overflow-x-auto custom-scrollbar px-1 animate-in fade-in slide-in-from-bottom-2 duration-200">
          {/* Activity tile shown in filmstrip when a user/screen card is spotlighted */}
          {focusedTileId !== null && activityCard && (
            <button
              type="button"
              onClick={() => onSelectTile?.(null)}
              title={t('Kembali ke {{title}}', { title: activityCard.title })}
              className="w-24 sm:w-32 md:w-36 h-16 sm:h-20 md:h-24 rounded-xl bg-card border border-primary/50 hover:border-primary relative overflow-hidden shrink-0 flex items-center justify-center shadow-lg group cursor-pointer transition-all hover:scale-[1.02] text-left"
            >
              {activityCard.bannerImage && (
                <img
                  src={activityCard.bannerImage}
                  alt={activityCard.title}
                  className="absolute inset-0 w-full h-full object-cover opacity-80 group-hover:opacity-100 transition-opacity"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-scrim/90 via-scrim/35 to-transparent" />
              <div className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-destructive-solid text-4xs font-extrabold text-destructive-foreground flex items-center gap-1 shadow-xs">
                <span className="size-1.5 rounded-full bg-destructive-foreground animate-pulse" />
                {t('LIVE')}
              </div>
              <div className="absolute bottom-1 left-1 sm:bottom-1.5 sm:left-1.5 right-1.5 flex items-center gap-1.5">
                {activityCard.logoUrl && (
                  <img
                    src={activityCard.logoUrl}
                    alt=""
                    className="size-4 rounded object-cover shrink-0 ring-1 ring-white/20"
                  />
                )}
                <span className="truncate text-4xs sm:text-3xs font-semibold text-scrim-foreground">
                  {activityCard.title}
                </span>
              </div>
            </button>
          )}

          {/* Local Participant Tile */}
          {focusedTileId !== 'local' && (
          <button
            type="button"
            onClick={() => onSelectTile?.('local')}
            title={t('Fokus ke {{name}}', { name: currentUserName })}
            className={cn(
              'w-24 sm:w-32 md:w-36 h-16 sm:h-20 md:h-24 rounded-xl bg-card border hover:border-primary/60 relative overflow-hidden shrink-0 flex items-center justify-center shadow-lg group cursor-pointer transition-all hover:scale-[1.02]',
              isSpeakingLocal ? 'border-success/70' : 'border-border',
            )}
          >
            {!isVideoOff && localStream && localStream.getVideoTracks().some((t) => t.readyState === 'live' && t.enabled) ? (
              <LocalVideoView stream={localStream} />
            ) : (
              <div className="flex flex-col items-center justify-center gap-1">
                <CommunityAvatar
                  name={currentUserName}
                  imageUrl={currentUser?.imageUrl}
                  size={36}
                  showStatus={false}
                  className={cn(
                    'shrink-0 rounded-full transition-all aspect-square',
                    isSpeakingLocal
                      ? 'ring-2 ring-success ring-offset-2 ring-offset-card'
                      : 'ring-1 ring-border',
                  )}
                />
                <DisplayNameText name={currentUserName} userId={currentUser?.id} className="text-3xs sm:text-xss text-muted-foreground font-medium truncate max-w-[75px] sm:max-w-[90px]" />
              </div>
            )}
            {/* Bottom tag */}
            <div className="absolute bottom-1 left-1 sm:bottom-1.5 sm:left-1.5 px-1.5 py-0.5 rounded bg-scrim backdrop-blur-xs flex items-center gap-1 text-4xs sm:text-3xs font-semibold text-scrim-foreground border border-scrim-border">
              <span>{t('Anda')}</span>
              {isMuted ? <MicOff className="size-2.5 text-destructive-400" /> : <Mic className="size-2.5 text-success-400" />}
            </div>
          </button>
          )}

          {/* Remote Participants Tiles (filtered to prevent current user duplication) */}
          {participants
            .filter(
              (peer) =>
                peer.socketId !== focusedTileId &&
                peer.userId !== currentUser?.id &&
                (!peer.userName || peer.userName.toLowerCase() !== currentUserName.toLowerCase())
            )
            .map((peer) => (
            <button
              key={peer.socketId}
              type="button"
              onClick={() => onSelectTile?.(peer.socketId)}
              title={t('Fokus ke {{name}}', { name: peer.userName })}
              className={cn(
                'w-24 sm:w-32 md:w-36 h-16 sm:h-20 md:h-24 rounded-xl bg-card border hover:border-primary/60 relative overflow-hidden shrink-0 flex items-center justify-center shadow-lg group cursor-pointer transition-all hover:scale-[1.02]',
                peer.isSpeaking ? 'border-success/70' : 'border-border',
              )}
            >
              {peer.stream && peer.hasVideo && peer.stream.getVideoTracks().some((t) => t.readyState === 'live') ? (
                <RemoteVideoView stream={peer.stream} isMuted={false} />
              ) : (
                <div className="flex flex-col items-center justify-center gap-1">
                  <CommunityAvatar
                    name={peer.userName}
                    imageUrl={peer.userAvatar}
                    size={36}
                    showStatus={false}
                    className={cn(
                      'shrink-0 rounded-full transition-all aspect-square',
                      peer.isSpeaking
                        ? 'ring-2 ring-success ring-offset-2 ring-offset-card'
                        : 'ring-1 ring-border',
                    )}
                  />
                  <DisplayNameText name={peer.userName} userId={peer.userId} className="text-3xs sm:text-xss text-muted-foreground font-medium truncate max-w-[75px] sm:max-w-[90px]" />
                </div>
              )}
              {/* Bottom tag */}
              <div className="absolute bottom-1 left-1 sm:bottom-1.5 sm:left-1.5 px-1.5 py-0.5 rounded bg-scrim backdrop-blur-xs flex items-center gap-1 text-4xs sm:text-3xs font-semibold text-scrim-foreground border border-scrim-border">
                <DisplayNameText name={peer.userName} userId={peer.userId} className="truncate max-w-[65px] sm:max-w-[75px]" />
                {!peer.hasAudio ? <MicOff className="size-2.5 text-destructive-400" /> : <Mic className="size-2.5 text-success-400" />}
              </div>
            </button>
          ))}

          {/* Screen Share Tile if sharing */}
          {isScreenSharing && focusedTileId !== 'screen' && (
            <button
              type="button"
              onClick={() => onSelectTile?.('screen')}
              title={t('Fokus ke Layar Anda')}
              className="w-24 sm:w-32 md:w-36 h-16 sm:h-20 md:h-24 rounded-xl bg-card border border-primary/40 hover:border-primary relative overflow-hidden shrink-0 flex items-center justify-center shadow-lg group cursor-pointer transition-all hover:scale-[1.02]"
            >
              <ScreenVideoView
                stream={screenStream}
                className="w-full h-full object-cover"
              />
              <div className="absolute top-1.5 left-1.5 px-1.5 py-0.2 rounded bg-destructive-solid text-4xs font-extrabold text-destructive-foreground flex items-center gap-1 shadow-xs">
                <span className="size-1.5 rounded-full bg-destructive-foreground animate-pulse" />
                {t('LIVE')}
              </div>
            </button>
          )}

          {/* Solo empty hint */}
          {participants.length === 0 && !isScreenSharing && (
            <div className="h-16 sm:h-20 md:h-24 px-3 sm:px-4 rounded-xl bg-card border border-dashed border-border flex items-center gap-2.5 sm:gap-3 shrink-0">
              <div className="flex flex-col">
                <span className="text-xs font-semibold text-foreground">{t('Anda sendirian di panggung')}</span>
                <span className="text-xss text-muted-foreground">{t('Undang rekan tim untuk menikmati aktivitas bersama')}</span>
              </div>
              <Button
                size="sm"
                onClick={onCopyCallLink}
                className="h-7 text-xs bg-primary hover:bg-primary/90 text-primary-foreground font-medium shadow-xs gap-1.5 transition-colors cursor-pointer border-0 shrink-0"
              >
                <Copy className="size-3 fill-current" /> {t('Salin Link')}
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
