import React from 'react';
import {
  Play,
  ChevronRight,
  Maximize2,
  Minimize2,
  Settings,
} from 'lucide-react';
import { Socket } from 'socket.io-client';
import { cn } from '@/shared/utils/index';
import { CHANNEL_HORIZONTAL_PADDING } from '@/core/constants/layout';
import type { ColonyChannel } from '@/features/chat/domain/entities/chat-types';
import type { YouTubeVideoItem } from '@/features/voice/presentation/components/activities/hooks/use-youtube-player';
import { useTranslation } from '@/core/i18n/index';
import { YouTubePlayerSettingsDialog } from '@/features/voice/presentation/components/activities/youtube-player-settings-dialog';
import { YouTubeExpandedPlaylistPanel } from '@/features/voice/presentation/components/activities/youtube-expanded-playlist-panel';
import { useYouTubePlayerSettings } from '@/features/voice/presentation/components/activities/hooks/use-youtube-player-settings';
import { YouTubePlayerStagePlaylistPanel } from '@/features/voice/presentation/components/activities/youtube-player-stage-playlist-panel';

export interface YouTubePlayerStageProps {
  channel: ColonyChannel;
  activeVideoId: string | null;
  isExpandedVideo: boolean;
  setIsExpandedVideo: (val: boolean) => void;
  isExpandedPlaylistOpen: boolean;
  setIsExpandedPlaylistOpen: (val: boolean) => void;
  needsUserGesture: boolean;
  handleUnlockAutoplay: () => void;
  mobileTab: 'browse' | 'playlist';
  setMobileTab: (tab: 'browse' | 'playlist') => void;
  ytPlaylist: YouTubeVideoItem[];
  currentUserName: string;
  currentUser?: any;
  participants?: any[];
  ytVideos: YouTubeVideoItem[];
  canEdit: boolean;
  onPlayPlaylistItem: (item: YouTubeVideoItem) => void;
  onReorderPlaylist?: (newPlaylist: YouTubeVideoItem[]) => void;
  onRemovePlaylistItem?: (index: number, video: YouTubeVideoItem) => void;
  onPlayNext?: (index: number, video: YouTubeVideoItem) => void;
  renderHostPopover: (align?: 'left' | 'right') => React.ReactNode;
  playerRef?: React.MutableRefObject<any>;
  socket?: Socket | null;
}

export function YouTubePlayerStage({
  channel,
  activeVideoId,
  isExpandedVideo,
  setIsExpandedVideo,
  isExpandedPlaylistOpen,
  setIsExpandedPlaylistOpen,
  needsUserGesture,
  handleUnlockAutoplay,
  mobileTab,
  setMobileTab,
  ytPlaylist,
  currentUserName,
  currentUser,
  participants = [],
  ytVideos,
  canEdit,
  onPlayPlaylistItem,
  onReorderPlaylist,
  onRemovePlaylistItem,
  onPlayNext,
  renderHostPopover,
  playerRef,
  socket,
}: YouTubePlayerStageProps) {
  const { t } = useTranslation();
  const {
    isSettingsOpen,
    setIsSettingsOpen,
    activeSettingsTab,
    setActiveSettingsTab,
    currentQuality,
    currentSpeed,
    currentCaption,
    currentQualityLabel,
    currentSpeedLabel,
    currentCaptionLabel,
    getQualityLabel,
    getSpeedLabel,
    handleSelectQuality,
    handleSelectSpeed,
    handleSelectCaption,
  } = useYouTubePlayerSettings({ channel, canEdit, socket, playerRef });

  return (
    <div
      className={cn(
        'flex flex-col',
        isExpandedVideo
          ? 'w-full h-full p-0 gap-0 bg-scrim relative'
          : cn(
              'w-full md:w-[48%] lg:w-[46%] border-b md:border-b-0 md:border-r border-border pt-2 pb-1.5 md:py-4 gap-2 md:gap-4 shrink-0 md:shrink md:overflow-y-auto custom-scrollbar',
              mobileTab === 'browse' ? 'md:flex' : 'flex',
              CHANNEL_HORIZONTAL_PADDING,
            ),
      )}
    >
      <div
        className={cn(
          'relative mx-auto w-full overflow-hidden bg-scrim group shrink-0 transition-all duration-200',
          isExpandedVideo
            ? 'w-full h-full rounded-none flex items-center justify-center border-0 aspect-auto'
            : 'w-full aspect-video min-h-[260px] sm:min-h-[300px] rounded-2xl border border-border shadow-2xl flex items-center justify-center',
        )}
      >
        <div
          id="yt-watch-together-player-frame"
          className={cn(
            'w-full h-full [&>iframe]:w-full [&>iframe]:h-full [&>iframe]:border-0',
            isExpandedVideo
              ? 'max-h-full max-w-[calc(100vh*16/9)] mx-auto aspect-video'
              : 'min-h-[260px] sm:min-h-[300px] aspect-video',
          )}
        />

        {needsUserGesture && (
          <div className="absolute inset-0 bg-scrim/90 backdrop-blur-xs flex flex-col items-center justify-center gap-3 z-30 p-4 text-center">
            <p className="text-xs sm:text-sm font-semibold text-scrim-foreground">
              {t('Browser membatasi pemutaran otomatis')}
            </p>
            <button
              type="button"
              onClick={handleUnlockAutoplay}
              className="px-4 py-2 rounded-xl bg-warning-solid hover:bg-warning-solid/90 text-warning-foreground font-bold text-xs flex items-center gap-2 shadow-xl hover:scale-105 active:scale-95 transition-all cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>{t('Klik untuk Sinkronkan Video')}</span>
            </button>
          </div>
        )}

        {!isExpandedVideo && (
          <div className="absolute top-3 right-3 z-30 opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none group-hover:pointer-events-auto flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setIsSettingsOpen(true);
                setActiveSettingsTab('main');
              }}
              className="p-2 rounded-full bg-scrim/85 hover:bg-scrim text-scrim-foreground hover:text-primary backdrop-blur-md border border-scrim-border shadow-xl transition-all hover:scale-105 active:scale-95 cursor-pointer"
              title={t('Pengaturan Video (Kualitas, Kecepatan, Teks)')}
            >
              <Settings className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setIsExpandedVideo(true)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-full bg-scrim/85 hover:bg-scrim text-scrim-foreground text-xs font-bold backdrop-blur-md border border-scrim-border shadow-xl transition-all hover:scale-105 active:scale-95 cursor-pointer"
              title={t('Perbesar Layar')}
            >
              <Maximize2 className="w-3.5 h-3.5" />
              <span>{t('Expand')}</span>
            </button>
          </div>
        )}

        {isExpandedVideo && (
          <div className="absolute top-3 right-3 sm:top-4 sm:right-4 z-30 opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none group-hover:pointer-events-auto flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setIsSettingsOpen(true);
                setActiveSettingsTab('main');
              }}
              className="p-2 rounded-full bg-scrim/85 hover:bg-scrim text-scrim-foreground hover:text-primary backdrop-blur-md border border-scrim-border shadow-xl transition-all hover:scale-105 active:scale-95 cursor-pointer"
              title={t('Pengaturan Video')}
            >
              <Settings className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setIsExpandedVideo(false);
                setIsExpandedPlaylistOpen(false);
              }}
              className="flex items-center gap-1.5 px-3 py-2 rounded-full bg-scrim/85 hover:bg-scrim text-scrim-foreground font-bold text-xs shadow-2xl backdrop-blur-md border border-scrim-border transition-all hover:scale-105 active:scale-95 cursor-pointer"
              title={t('Tampilan Normal')}
            >
              <Minimize2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t('Normal')}</span>
            </button>
          </div>
        )}

        {isSettingsOpen && (
          <YouTubePlayerSettingsDialog
            activeSettingsTab={activeSettingsTab}
            setActiveSettingsTab={setActiveSettingsTab}
            setIsSettingsOpen={setIsSettingsOpen}
            currentQuality={currentQuality}
            currentSpeed={currentSpeed}
            currentCaption={currentCaption}
            currentQualityLabel={currentQualityLabel}
            currentSpeedLabel={currentSpeedLabel}
            currentCaptionLabel={currentCaptionLabel}
            getQualityLabel={getQualityLabel}
            getSpeedLabel={getSpeedLabel}
            handleSelectQuality={handleSelectQuality}
            handleSelectSpeed={handleSelectSpeed}
            handleSelectCaption={handleSelectCaption}
          />
        )}

        {isExpandedVideo && !isExpandedPlaylistOpen && (
          <div className="absolute left-3 sm:left-4 top-1/2 -translate-y-1/2 z-30 opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none group-hover:pointer-events-auto">
            <button
              type="button"
              onClick={() => setIsExpandedPlaylistOpen(true)}
              className="group/pill flex items-center gap-1.5 px-3 py-2 rounded-full bg-scrim/85 hover:bg-scrim text-scrim-foreground font-bold text-xs shadow-2xl backdrop-blur-md border border-scrim-border transition-all hover:scale-105 active:scale-95 cursor-pointer"
              title={t('Buka Playlist')}
            >
              <span className="max-w-0 overflow-hidden whitespace-nowrap opacity-0 group-hover/pill:max-w-[80px] group-hover/pill:opacity-100 transition-all duration-300 text-xs font-semibold">
                {t('Playlist')}
              </span>
              <ChevronRight className="w-4 h-4 stroke-[2.5] shrink-0" />
            </button>
          </div>
        )}

        {isExpandedVideo && isExpandedPlaylistOpen && (
          <YouTubeExpandedPlaylistPanel
            channel={channel}
            activeVideoId={activeVideoId}
            ytPlaylist={ytPlaylist}
            ytVideos={ytVideos}
            currentUserName={currentUserName}
            currentUser={currentUser}
            participants={participants}
            canEdit={canEdit}
            onPlayPlaylistItem={onPlayPlaylistItem}
            onReorderPlaylist={onReorderPlaylist}
            onRemovePlaylistItem={onRemovePlaylistItem}
            onPlayNext={onPlayNext}
            renderHostPopover={renderHostPopover}
            onClose={() => setIsExpandedPlaylistOpen(false)}
          />
        )}
      </div>

      {!isExpandedVideo && (
        <YouTubePlayerStagePlaylistPanel
          mobileTab={mobileTab}
          setMobileTab={setMobileTab}
          activeVideoId={activeVideoId}
          ytPlaylist={ytPlaylist}
          currentUserName={currentUserName}
          currentUser={currentUser}
          participants={participants}
          ytVideos={ytVideos}
          canEdit={canEdit}
          onPlayPlaylistItem={onPlayPlaylistItem}
          onReorderPlaylist={onReorderPlaylist}
          onRemovePlaylistItem={onRemovePlaylistItem}
          onPlayNext={onPlayNext}
          renderHostPopover={renderHostPopover}
        />
      )}
    </div>
  );
}
