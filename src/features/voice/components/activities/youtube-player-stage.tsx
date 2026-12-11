import React, { useState } from 'react';
import {
  Play,
  ChevronRight,
  Maximize2,
  Minimize2,
  ListVideo,
  Search,
  Settings,
} from 'lucide-react';
import { toast } from 'sonner';
import { Socket } from 'socket.io-client';
import { cn } from '@/shared/utils';
import { CHANNEL_HORIZONTAL_PADDING } from '@/lib/layout-constants';
import type { ColonyChannel } from '@/chat/chat-types';
import type { YouTubeVideoItem } from './hooks/use-youtube-player';
import { YouTubePlaylistView } from './youtube-playlist-view';
import { useTranslation } from '@/core/i18n';
import {
  SPEED_OPTIONS,
  QUALITY_OPTIONS,
  CAPTION_OPTIONS,
} from './youtube-player-stage-options';
import { YouTubePlayerSettingsDialog } from './youtube-player-settings-dialog';
import { YouTubeExpandedPlaylistPanel } from './youtube-expanded-playlist-panel';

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
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [activeSettingsTab, setActiveSettingsTab] = useState<'main' | 'quality' | 'speed' | 'captions'>('main');
  const [currentQuality, setCurrentQuality] = useState<string>('hd1080');
  const [currentSpeed, setCurrentSpeed] = useState<number>(1);
  const [currentCaption, setCurrentCaption] = useState<string>('off');

  const getQualityLabel = (opt?: (typeof QUALITY_OPTIONS)[number]) =>
    opt ? (opt.value === 'auto' ? t('Otomatis') : opt.label) : '';
  const getSpeedLabel = (opt?: (typeof SPEED_OPTIONS)[number]) =>
    opt ? (opt.value === 1 ? t('Normal (1x)') : opt.label) : '';

  const handleSelectQuality = (val: string) => {
    setCurrentQuality(val);
    try {
      playerRef?.current?.setPlaybackQuality?.(val);
    } catch (e) {}
    const opt = QUALITY_OPTIONS.find((o) => o.value === val);
    toast.success(
      t('Kualitas video diatur ke {{quality}}', {
        quality: getQualityLabel(opt) || val,
      }),
    );
    setActiveSettingsTab('main');
  };

  const handleSelectSpeed = (val: number) => {
    setCurrentSpeed(val);
    try {
      playerRef?.current?.setPlaybackRate?.(val);
    } catch (e) {}
    if (canEdit && socket) {
      socket.emit('COMMUNITY_CALL_ACTIVITY_EVENT', {
        channelId: channel.id,
        action: 'YOUTUBE_RATE_CHANGE',
        payload: { rate: val },
      });
    }
    const opt = SPEED_OPTIONS.find((o) => o.value === val);
    toast.success(
      t('Kecepatan putar diatur ke {{speed}}', {
        speed: getSpeedLabel(opt) || `${val}x`,
      }),
    );
    setActiveSettingsTab('main');
  };

  const handleSelectCaption = (val: string) => {
    setCurrentCaption(val);
    try {
      if (val === 'off') {
        playerRef?.current?.unloadModule?.('captions');
      } else {
        playerRef?.current?.loadModule?.('captions');
        playerRef?.current?.setOption?.('captions', 'track', { languageCode: val });
      }
    } catch (e) {}
    const opt = CAPTION_OPTIONS.find((o) => o.value === val);
    toast.success(
      t('Teks subtitel diatur ke {{caption}}', {
        caption: opt ? t(opt.label) : val,
      }),
    );
    setActiveSettingsTab('main');
  };

  const currentQualityLabel =
    getQualityLabel(QUALITY_OPTIONS.find((o) => o.value === currentQuality)) || '1080p';
  const currentSpeedLabel =
    currentSpeed === 1
      ? t('Normal')
      : getSpeedLabel(SPEED_OPTIONS.find((o) => o.value === currentSpeed)) || `${currentSpeed}x`;
  const currentCaptionOption = CAPTION_OPTIONS.find((o) => o.value === currentCaption);
  const currentCaptionLabel = currentCaptionOption
    ? t(currentCaptionOption.label)
    : t('Tidak aktif');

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
        <div className="md:hidden flex items-center border border-border bg-card/60 p-1 rounded-xl shrink-0 gap-1">
          <button
            type="button"
            onClick={() => setMobileTab('browse')}
            className={cn(
              'flex-1 py-1.5 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer',
              mobileTab === 'browse'
                ? 'bg-primary text-primary-foreground shadow-xs'
                : 'text-muted-foreground hover:bg-muted',
            )}
          >
            <Search className="w-3.5 h-3.5" />
            <span>{t('Pilih Video')}</span>
          </button>
          <button
            type="button"
            onClick={() => setMobileTab('playlist')}
            className={cn(
              'flex-1 py-1.5 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer',
              mobileTab === 'playlist'
                ? 'bg-primary text-primary-foreground shadow-xs'
                : 'text-muted-foreground hover:bg-muted',
            )}
          >
            <ListVideo className="w-3.5 h-3.5" />
            <span>{t('Playlist ({{count}})', { count: ytPlaylist.length || 1 })}</span>
          </button>
        </div>
      )}

      {!isExpandedVideo && (
        <div
          className={cn(
            'flex-col gap-3',
            mobileTab === 'playlist' ? 'flex flex-1 min-h-0' : 'hidden md:flex md:flex-1 md:min-h-0',
          )}
        >
          <div className="flex items-center justify-between shrink-0">
            <div>
              <h3 className="text-sm font-bold text-foreground">{t('Daftar Putar')}</h3>
              <p className="text-2xs text-muted-foreground">
                {t('{{count}} video dalam antrean', { count: ytPlaylist.length })}
              </p>
            </div>
            {renderHostPopover('left')}
          </div>

          <div className="flex-1 space-y-2 overflow-y-auto custom-scrollbar pr-1">
            <YouTubePlaylistView
              playlist={ytPlaylist}
              activeVideoId={activeVideoId}
              currentUserName={currentUserName}
              currentUser={currentUser}
              participants={participants}
              ytVideos={ytVideos}
              canEdit={canEdit}
              onPlayVideo={onPlayPlaylistItem}
              onReorderPlaylist={onReorderPlaylist}
              onRemoveItem={onRemovePlaylistItem}
              onPlayNext={onPlayNext}
            />
          </div>
        </div>
      )}
    </div>
  );
}
