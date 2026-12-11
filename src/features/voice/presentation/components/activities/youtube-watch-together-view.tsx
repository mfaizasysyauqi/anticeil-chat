import React from 'react';
import { Socket } from 'socket.io-client';
import { toast } from 'sonner';
import { cn } from '@/shared/utils/index';
import { CHANNEL_HORIZONTAL_PADDING } from '@/core/constants/layout';
import { ColonyChannel } from '@/features/chat/domain/entities/chat-types';
import type { YouTubeVideoItem } from '@/features/voice/presentation/components/activities/hooks/use-youtube-player';
import { YouTubeSearchBar } from '@/features/voice/presentation/components/activities/youtube-search-bar';
import { YouTubePlayerStage } from '@/features/voice/presentation/components/activities/youtube-player-stage';
import { YouTubeBrowsePanel } from '@/features/voice/presentation/components/activities/youtube-browse-panel';

export interface YouTubeWatchTogetherViewProps {
  t: (text: string, params?: Record<string, any>) => string;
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
  onReorderPlaylist: (newPlaylist: YouTubeVideoItem[]) => void;
  onRemovePlaylistItem: (index: number, item: YouTubeVideoItem) => void;
  onPlayNext: (index: number, item: YouTubeVideoItem) => void;
  playerRef: React.MutableRefObject<any>;
  socket: Socket | null;
  setActiveVideoId: (videoId: string | null) => void;
  setIsPlaying: (playing: boolean) => void;
  ignoreLocalStateChangeUntilRef: React.MutableRefObject<number>;
  renderHostPopover: (align?: 'left' | 'right') => React.ReactNode;
  ytSearchQuery: string;
  setYtSearchQuery: (query: string) => void;
  handleSearchSubmit: (e?: React.FormEvent) => void;
  handlePlayYouTubeUrl: (urlOrQuery: string) => void;
  handleSelectVideo: (video: YouTubeVideoItem) => void;
  handleAddToQueue: (e: React.MouseEvent, video: YouTubeVideoItem) => void;
  isLoadingMore: boolean;
  loadMoreSentinelRef: React.MutableRefObject<HTMLDivElement | null>;
  submittedSearchQuery: string;
  ytIsSearching: boolean;
  ytSearchError: string | null;
}

export function YouTubeWatchTogetherView({
  t,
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
  onReorderPlaylist,
  onRemovePlaylistItem,
  onPlayNext,
  playerRef,
  socket,
  setActiveVideoId,
  setIsPlaying,
  ignoreLocalStateChangeUntilRef,
  renderHostPopover,
  ytSearchQuery,
  setYtSearchQuery,
  handleSearchSubmit,
  handlePlayYouTubeUrl,
  handleSelectVideo,
  handleAddToQueue,
  isLoadingMore,
  loadMoreSentinelRef,
  submittedSearchQuery,
  ytIsSearching,
  ytSearchError,
}: YouTubeWatchTogetherViewProps) {
  return (
    <div className="h-full flex flex-col overflow-hidden bg-background select-none rounded-none border-0">
      {activeVideoId ? (
        <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden bg-background rounded-none border-0">
          <YouTubePlayerStage
            channel={channel}
            activeVideoId={activeVideoId}
            isExpandedVideo={isExpandedVideo}
            setIsExpandedVideo={setIsExpandedVideo}
            isExpandedPlaylistOpen={isExpandedPlaylistOpen}
            setIsExpandedPlaylistOpen={setIsExpandedPlaylistOpen}
            needsUserGesture={needsUserGesture}
            handleUnlockAutoplay={handleUnlockAutoplay}
            mobileTab={mobileTab}
            setMobileTab={setMobileTab}
            ytPlaylist={ytPlaylist}
            currentUserName={currentUserName}
            currentUser={currentUser}
            participants={participants}
            ytVideos={ytVideos}
            canEdit={canEdit}
            onReorderPlaylist={onReorderPlaylist}
            onRemovePlaylistItem={onRemovePlaylistItem}
            onPlayNext={onPlayNext}
            playerRef={playerRef}
            socket={socket}
            onPlayPlaylistItem={(item) => {
              if (!canEdit) {
                toast.info(t('Hanya host yang dapat mengganti video.'));
                return;
              }
              setActiveVideoId(item.id);
              setIsPlaying(true);
              ignoreLocalStateChangeUntilRef.current = Date.now() + 3500;
              socket?.emit('COMMUNITY_CALL_ACTIVITY_EVENT', {
                channelId: channel.id,
                action: 'YOUTUBE_CHANGE_VIDEO',
                payload: { videoId: item.id, isPlaying: true },
              });
              setTimeout(() => {
                socket?.emit('COMMUNITY_CALL_ACTIVITY_EVENT', {
                  channelId: channel.id,
                  action: 'YOUTUBE_PLAY',
                  payload: { videoId: item.id, currentTime: 0, senderId: currentUser?.id || socket?.id },
                });
              }, 1500);
            }}
            renderHostPopover={renderHostPopover}
          />

          <YouTubeBrowsePanel
            className={cn(
              'flex-1 min-h-0 flex flex-col pt-0 pb-3 md:pb-4 gap-2 md:gap-3 overflow-y-auto overflow-x-hidden custom-scrollbar',
              isExpandedVideo ? 'hidden' : (mobileTab === 'browse' ? 'flex' : 'hidden md:flex'),
              CHANNEL_HORIZONTAL_PADDING,
            )}
            header={
              <div className="sticky top-0 z-20 bg-background/95 backdrop-blur-xs pt-3 pb-2.5 border-b border-border/50 flex flex-col gap-2 shrink-0 w-full shadow-xs">
                <YouTubeSearchBar
                  query={ytSearchQuery}
                  setQuery={setYtSearchQuery}
                  onSubmit={handleSearchSubmit}
                  onPasteUrl={handlePlayYouTubeUrl}
                />
              </div>
            }
            heading={
              submittedSearchQuery
                ? t('Hasil Pencarian: "{{query}}"', { query: submittedSearchQuery })
                : t('Trending Videos')
            }
            ytIsSearching={ytIsSearching}
            ytSearchError={ytSearchError}
            ytVideos={ytVideos}
            activeVideoId={activeVideoId}
            ytPlaylist={ytPlaylist}
            onSelectVideo={handleSelectVideo}
            onAddToQueue={handleAddToQueue}
            isLoadingMore={isLoadingMore}
            loadMoreSentinelRef={loadMoreSentinelRef}
            sentinelClassName="py-4 flex items-center justify-center min-h-[32px]"
          />
        </div>
      ) : (
        <YouTubeBrowsePanel
          className={cn(
            'flex-1 min-h-0 flex flex-col overflow-y-auto overflow-x-hidden custom-scrollbar bg-background pb-4 gap-2',
            CHANNEL_HORIZONTAL_PADDING,
          )}
          header={
            <div className="sticky top-0 z-30 bg-background/95 backdrop-blur-xs pt-3 pb-2.5 border-b border-border/50 flex flex-col gap-2 shrink-0 w-full shadow-xs">
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 shrink-0">
                {renderHostPopover()}
                <YouTubeSearchBar
                  query={ytSearchQuery}
                  setQuery={setYtSearchQuery}
                  onSubmit={handleSearchSubmit}
                  onPasteUrl={handlePlayYouTubeUrl}
                  placeholder={t('Ketik kata kunci atau tempel URL YouTube...')}
                  className="flex-1 max-w-xl"
                />
              </div>
            </div>
          }
          heading={
            submittedSearchQuery || ytSearchQuery
              ? t('Hasil Pencarian: "{{query}}"', { query: submittedSearchQuery || ytSearchQuery })
              : t('Trending Videos')
          }
          ytIsSearching={ytIsSearching}
          ytSearchError={ytSearchError}
          ytVideos={ytVideos}
          activeVideoId={activeVideoId}
          ytPlaylist={ytPlaylist}
          onSelectVideo={handleSelectVideo}
          onAddToQueue={handleAddToQueue}
          isLoadingMore={isLoadingMore}
          loadMoreSentinelRef={loadMoreSentinelRef}
          sentinelClassName="py-4 flex items-center justify-center min-h-[32px] shrink-0"
        />
      )}
    </div>
  );
}
