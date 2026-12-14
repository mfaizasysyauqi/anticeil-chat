import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  GripVertical,
  Maximize2,
  Mic,
  MicOff,
  Minus,
  Monitor,
  PhoneOff,
  Tv,
  Users,
  Video,
  VideoOff,
} from 'lucide-react';
import { cn } from '@/shared/utils/index';
import { MEDIA_QUERIES } from '@/core/constants/layout';
import { useTranslation } from '@/core/i18n/index';
import type { CallParticipant } from '@/shared/contracts/voice/index';
import { CommunityAvatar } from '@/shared/ui/chat-avatar';
import { DisplayNameText } from '@/shared/ui/display-name-text';
import {
  LocalVideoView,
  RemoteAudioView,
  RemoteVideoView,
  ScreenVideoView,
} from '@/shared/ui/voice/video-views';
import { useFloatingCallDock } from '@/shared/ui/voice/use-floating-call-dock';

export interface FloatingCallDockProps {
  channelName: string;
  participants: CallParticipant[];
  localStream: MediaStream | null;
  screenStream: MediaStream | null;
  screenSharePeer?: CallParticipant;
  isScreenSharing: boolean;
  isVideoOff: boolean;
  isMuted: boolean;
  isSpeakingLocal: boolean;
  currentUserName: string;
  currentUser?: {
    id?: string;
    imageUrl?: string | null;
    email?: string;
  } | null;
  activeAppId?: string | null;
  activeAppTitle?: string | null;
  isRecording?: boolean;
  onReturnToCall: () => void;
  onEndCall: () => void;
  onToggleMute: () => void;
  onToggleVideo: () => void;
}

export function FloatingCallDock({
  channelName,
  participants,
  localStream,
  screenStream,
  screenSharePeer,
  isScreenSharing,
  isVideoOff,
  isMuted,
  isSpeakingLocal,
  currentUserName,
  currentUser,
  activeAppId,
  activeAppTitle,
  isRecording = false,
  onReturnToCall,
  onEndCall,
  onToggleMute,
  onToggleVideo,
}: FloatingCallDockProps) {
  const { t } = useTranslation();
  const isCompact = useCompactViewport();
  const { setRootElement, position, minimized, setMinimized, isDragging, dragHandlers } = useFloatingCallDock({
    storageKey: `anticeil_call_dock_v1:${currentUser?.id ?? 'guest'}`,
    defaultMinimized: isCompact,
    dragEnabled: !isCompact,
  });

  const tiles = useMemo<DockParticipantTileData[]>(() => {
    const localTile: DockParticipantTileData = {
      id: 'local',
      userId: currentUser?.id,
      name: currentUserName,
      avatarUrl: currentUser?.imageUrl,
      stream: localStream,
      isLocal: true,
      isVideoOn: !isVideoOff && hasLiveVideo(localStream),
      isSpeaking: isSpeakingLocal,
      isMuted,
      isScreenSharing: false,
    };
    const remoteTiles = participants.map<DockParticipantTileData>((participant) => ({
      id: participant.socketId,
      userId: participant.userId,
      name: participant.userName,
      avatarUrl: participant.userAvatar,
      stream: participant.stream,
      isLocal: false,
      isVideoOn: Boolean(participant.hasVideo && hasLiveVideo(participant.stream)),
      isSpeaking: Boolean(participant.isSpeaking),
      isMuted: !participant.hasAudio,
      isScreenSharing: Boolean(participant.isScreenSharing),
    }));
    return [localTile, ...remoteTiles];
  }, [
    currentUser?.id,
    currentUser?.imageUrl,
    currentUserName,
    localStream,
    isVideoOff,
    isSpeakingLocal,
    isMuted,
    participants,
  ]);

  const [page, setPage] = useState(0);
  const participantCount = participants.length + 1;
  const totalPages = Math.max(1, Math.ceil(tiles.length / 3));
  const currentPage = Math.min(page, totalPages - 1);
  const visibleTiles = useMemo(
    () => tiles.slice(currentPage * 3, (currentPage + 1) * 3),
    [tiles, currentPage],
  );

  useEffect(() => {
    if (page !== currentPage) {
      setPage(currentPage);
    }
  }, [page, currentPage]);

  const hasSpeakingParticipant = tiles.some((tile) => tile.isSpeaking);
  const isAnchored = !isCompact && position === null;
  const positionStyle = !isCompact && position ? { left: position.x, top: position.y } : undefined;
  const remoteAudio = participants.map((participant) =>
    participant.stream ? (
      <RemoteAudioView key={`audio-${participant.socketId}`} stream={participant.stream} />
    ) : null,
  );

  if (minimized) {
    const stackedTiles = tiles.slice(0, 3);
    return (
      <div
        ref={setRootElement}
        style={positionStyle}
        data-call-dock-root="true"
        className={cn(
          'fixed z-[60] flex h-11 select-none items-center rounded-full border border-border bg-card/95 pl-1.5 pr-1 text-foreground shadow-2xl backdrop-blur-md',
          isCompact ? 'right-3 bottom-3' : isAnchored && 'bottom-4 right-4',
          isDragging && 'cursor-grabbing',
        )}
      >
        {remoteAudio}
        <div
          {...dragHandlers}
          data-call-dock-drag-handle="true"
          title={!isCompact ? t('Seret widget untuk mengatur posisi') : undefined}
          className={cn(
            'flex h-full min-w-0 items-center gap-1.5',
            !isCompact && 'touch-none cursor-grab active:cursor-grabbing',
          )}
        >
          <span
            className={cn(
              'size-2 shrink-0 rounded-full transition-colors',
              hasSpeakingParticipant ? 'animate-pulse bg-success' : 'bg-muted-foreground/50',
            )}
          />
          <div className="flex items-center -space-x-1.5">
            {stackedTiles.map((tile) => (
              <CommunityAvatar
                key={tile.id}
                name={tile.name}
                imageUrl={tile.avatarUrl}
                size={24}
                showStatus={false}
                className="rounded-full ring-2 ring-card"
              />
            ))}
          </div>
          {participantCount > stackedTiles.length && (
            <span className="text-xss font-bold text-muted-foreground">
              +{participantCount - stackedTiles.length}
            </span>
          )}
        </div>
        <DockControlButton
          label={isMuted ? t('Nyalakan Mikrofon') : t('Bisukan Mikrofon')}
          tone={isMuted ? 'danger' : 'default'}
          onClick={onToggleMute}
        >
          {isMuted ? <MicOff className="size-3.5" /> : <Mic className="size-3.5" />}
        </DockControlButton>
        <DockControlButton label={t('Maximize')} onClick={() => setMinimized(false)}>
          <Maximize2 className="size-3.5" />
        </DockControlButton>
      </div>
    );
  }

  return (
    <div
      ref={setRootElement}
      style={positionStyle}
      data-call-dock-root="true"
      className={cn(
        'fixed z-[60] flex select-none flex-col overflow-hidden rounded-2xl border border-border bg-card/95 text-foreground shadow-2xl backdrop-blur-md',
        !isDragging && !position && 'animate-in fade-in slide-in-from-bottom-2 duration-150',
        isCompact ? 'inset-x-2 bottom-2' : cn('w-[236px]', isAnchored && 'bottom-4 right-4'),
        isDragging && 'cursor-grabbing',
      )}
    >
      <div className="flex h-9 shrink-0 items-center gap-1.5 border-b border-border/60 bg-muted/40 px-2.5">
        <div
          {...dragHandlers}
          data-call-dock-drag-handle="true"
          title={!isCompact ? t('Seret widget untuk mengatur posisi') : undefined}
          className={cn(
            'flex h-full min-w-0 flex-1 items-center gap-1.5',
            !isCompact && 'touch-none cursor-grab active:cursor-grabbing',
          )}
        >
          {!isCompact && <GripVertical className="size-3.5 shrink-0 text-muted-foreground/70" />}
          {isRecording && (
            <span className="size-2 shrink-0 animate-pulse rounded-full bg-destructive" title={t('Merekam')} />
          )}
          <span
            className={cn(
              'size-2 shrink-0 rounded-full transition-colors',
              hasSpeakingParticipant ? 'animate-pulse bg-success' : 'bg-muted-foreground/50',
            )}
          />
          <span className="min-w-0 flex-1 truncate text-xs font-bold">{channelName}</span>
          <span className="flex shrink-0 items-center gap-1 text-xss font-semibold text-muted-foreground">
            <Users className="size-3" />
            {participantCount}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setMinimized(true)}
          title={t('Minimize')}
          aria-label={t('Minimize')}
          className="flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <Minus className="size-3.5" />
        </button>
      </div>

      {activeAppId && activeAppTitle && (
        <button
          type="button"
          onClick={onReturnToCall}
          className="flex w-full shrink-0 cursor-pointer items-center gap-1.5 border-b border-border/40 bg-primary/10 px-2.5 py-1.5 text-left text-xss font-semibold text-primary transition-colors hover:bg-primary/15"
        >
          <Tv className="size-3 shrink-0" />
          <span className="min-w-0 flex-1 truncate">{activeAppTitle}</span>
          <span className="shrink-0">{t('Buka Aktivitas')}</span>
        </button>
      )}

      <div className="grid grid-cols-1 gap-1.5 p-2">
        {visibleTiles.map((tile) => (
          <DockParticipantTile key={tile.id} tile={tile} />
        ))}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between border-t border-border/60 px-2 py-1 text-2xs text-muted-foreground">
          <button
            type="button"
            onClick={() => setPage((prev) => (prev - 1 + totalPages) % totalPages)}
            aria-label={t('Kamera sebelumnya')}
            title={t('Kamera sebelumnya')}
            className="flex size-5 cursor-pointer items-center justify-center rounded-md transition-colors hover:bg-muted hover:text-foreground"
          >
            <ChevronLeft className="size-3.5" />
          </button>
          <span className="font-medium tabular-nums">
            {currentPage + 1} / {totalPages}
          </span>
          <button
            type="button"
            onClick={() => setPage((prev) => (prev + 1) % totalPages)}
            aria-label={t('Kamera berikutnya')}
            title={t('Kamera berikutnya')}
            className="flex size-5 cursor-pointer items-center justify-center rounded-md transition-colors hover:bg-muted hover:text-foreground"
          >
            <ChevronRight className="size-3.5" />
          </button>
        </div>
      )}

      {(Boolean(screenSharePeer?.stream) || (isScreenSharing && Boolean(screenStream))) && (
        <div className="mx-1.5 mb-1.5 overflow-hidden rounded-lg border border-primary/40">
          <div className="relative aspect-video w-full bg-scrim">
            {screenSharePeer?.stream ? (
              <ScreenVideoView stream={screenSharePeer.stream} />
            ) : (
              <ScreenVideoView stream={screenStream} />
            )}
            <span className="absolute top-1.5 left-1.5 flex items-center gap-1 rounded bg-destructive-solid px-1.5 py-0.5 text-4xs font-extrabold text-destructive-foreground shadow-xs">
              <span className="size-1.5 animate-pulse rounded-full bg-destructive-foreground" />
              {t('LIVE')}
            </span>
          </div>
        </div>
      )}

      {remoteAudio}

      <div className="flex shrink-0 items-center justify-center gap-1.5 border-t border-border/60 bg-muted/40 px-2 py-1.5">
        <DockControlButton
          label={isMuted ? t('Nyalakan Mikrofon') : t('Bisukan Mikrofon')}
          tone={isMuted ? 'danger' : 'default'}
          onClick={onToggleMute}
        >
          {isMuted ? <MicOff className="size-3.5" /> : <Mic className="size-3.5" />}
        </DockControlButton>
        <DockControlButton
          label={isVideoOff ? t('Nyalakan Kamera') : t('Matikan Kamera')}
          tone={isVideoOff ? 'danger' : 'default'}
          onClick={onToggleVideo}
        >
          {isVideoOff ? <VideoOff className="size-3.5" /> : <Video className="size-3.5" />}
        </DockControlButton>
        <DockControlButton label={t('Kembali ke Layar Panggilan')} onClick={onReturnToCall}>
          <Maximize2 className="size-3.5" />
        </DockControlButton>
        <DockControlButton label={t('Putus Panggilan')} tone="destructive" onClick={onEndCall}>
          <PhoneOff className="size-3.5" />
        </DockControlButton>
      </div>
    </div>
  );
}

function DockParticipantTile({ tile }: { tile: DockParticipantTileData }) {
  const { t } = useTranslation();
  return (
    <div
      className={cn(
        'relative aspect-video overflow-hidden rounded-lg border bg-muted/60 transition-shadow',
        tile.isSpeaking ? 'border-success ring-1 ring-success/60' : 'border-border',
      )}
    >
      {tile.isVideoOn && tile.stream ? (
        tile.isLocal ? (
          <LocalVideoView stream={tile.stream} />
        ) : (
          <RemoteVideoView stream={tile.stream} />
        )
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center gap-1.5">
          <CommunityAvatar
            name={tile.name}
            imageUrl={tile.avatarUrl}
            size={36}
            showStatus={false}
            className={cn(
              'rounded-full transition-all',
              tile.isSpeaking && 'ring-2 ring-success ring-offset-2 ring-offset-card',
            )}
          />
          <DisplayNameText
            name={tile.name}
            userId={tile.userId}
            className="max-w-[85%] truncate text-2xs font-medium text-muted-foreground"
          />
        </div>
      )}

      <div className="absolute inset-x-0 bottom-0 flex items-center gap-1 bg-scrim/70 px-1 py-0.5 text-4xs font-semibold text-scrim-foreground backdrop-blur-xs">
        <span className="min-w-0 flex-1 truncate">
          {tile.isLocal ? t('Anda') : tile.name}
        </span>
        {tile.isScreenSharing && <Monitor className="size-2.5 shrink-0" />}
        {tile.isMuted ? (
          <MicOff className="size-2.5 shrink-0 text-destructive-400" />
        ) : (
          <Mic className="size-2.5 shrink-0 text-success-400" />
        )}
      </div>
    </div>
  );
}

function DockControlButton({
  label,
  tone = 'default',
  onClick,
  children,
}: {
  label: string;
  tone?: 'default' | 'danger' | 'destructive';
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      className={cn(
        'flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors',
        tone === 'default' && 'text-foreground hover:bg-muted',
        tone === 'danger' && 'bg-destructive/20 text-destructive-text hover:bg-destructive/30',
        tone === 'destructive' &&
          'bg-destructive text-destructive-foreground hover:bg-destructive/90',
      )}
    >
      {children}
    </button>
  );
}

function useCompactViewport(): boolean {
  const [isCompact, setIsCompact] = useState(
    () => typeof window !== 'undefined' && window.matchMedia(MEDIA_QUERIES.MOBILE).matches,
  );

  useEffect(() => {
    const query = window.matchMedia(MEDIA_QUERIES.MOBILE);
    const handleChange = () => setIsCompact(query.matches);
    handleChange();
    query.addEventListener('change', handleChange);
    return () => query.removeEventListener('change', handleChange);
  }, []);

  return isCompact;
}

function hasLiveVideo(stream?: MediaStream | null): boolean {
  return Boolean(
    stream?.getVideoTracks().some((track) => track.readyState === 'live' && track.enabled),
  );
}

interface DockParticipantTileData {
  id: string;
  userId?: string;
  name: string;
  avatarUrl?: string | null;
  stream?: MediaStream | null;
  isLocal: boolean;
  isVideoOn: boolean;
  isSpeaking: boolean;
  isMuted: boolean;
  isScreenSharing: boolean;
}
