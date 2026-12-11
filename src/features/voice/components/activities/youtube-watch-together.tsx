import { useState, useEffect, useRef } from 'react';
import { Socket } from 'socket.io-client';
import { toast } from 'sonner';
import { cn } from '@/shared/utils';
import { CHANNEL_HORIZONTAL_PADDING } from '@/lib/layout-constants';
import { ColonyChannel } from '@/chat/chat-types';
import { useTranslation } from '@/core/i18n';

import {
  useYouTubePlayer,
  channelWatchStateCache,
  type YouTubeVideoItem,
  type ChannelWatchStateCache,
} from './hooks/use-youtube-player';
import { useYouTubeSyncSocket } from './hooks/use-youtube-sync-socket';
import { useYouTubeSearch } from './hooks/use-youtube-search';
import { useWatchTogetherActions } from './hooks/use-watch-together-actions';
import {
  useLoadMoreObserver,
  useWatchTogetherSyncEffects,
} from './hooks/use-watch-together-effects';
import { YouTubeHostPopover } from './youtube-host-popover';
import { YouTubeSearchBar } from './youtube-search-bar';
import { YouTubePlayerStage } from './youtube-player-stage';
import { YouTubeBrowsePanel } from './youtube-browse-panel';

export type { YouTubeVideoItem, ChannelWatchStateCache };
export * from './youtube-utils';

export interface YouTubeWatchTogetherProps {
  channel: ColonyChannel;
  currentUserName: string;
  currentUser?: any;
  participants?: any[];
  socket: Socket | null;
}

export function YouTubeWatchTogether({
  channel,
  currentUserName,
  currentUser,
  participants = [],
  socket,
}: YouTubeWatchTogetherProps) {
  const { t } = useTranslation();
  const cachedState = channelWatchStateCache.get(channel.id);
  const initialUrlVideoId = typeof window !== 'undefined'
    ? new URLSearchParams(window.location.search).get('v') || new URLSearchParams(window.location.search).get('videoId')
    : null;
  const [activeVideoId, setActiveVideoId] = useState<string | null>(
    () => cachedState?.videoId || initialUrlVideoId || null,
  );
  const [ytSearchQuery, setYtSearchQuery] = useState('');
  const [submittedSearchQuery, setSubmittedSearchQuery] = useState('');
  const [searchTriggerCount, setSearchTriggerCount] = useState(0);
  const [ytCategory, _setYtCategory] = useState<string>('semua');
  const [isExpandedVideo, setIsExpandedVideo] = useState(false);
  const [isExpandedPlaylistOpen, setIsExpandedPlaylistOpen] = useState(false);
  const [mobileTab, setMobileTab] = useState<'browse' | 'playlist'>('browse');

  const [hostUserId, setHostUserId] = useState<string>(
    () => cachedState?.hostUserId || currentUser?.id || 'me',
  );
  const [hostUserName, setHostUserName] = useState<string>(
    () => cachedState?.hostUserName || currentUserName || 'You',
  );
  const [hostUserAvatar, setHostUserAvatar] = useState<string | null>(
    () => cachedState?.hostUserAvatar ?? (currentUser?.imageUrl || currentUser?.avatar || null),
  );
  const [allowEveryoneEdit, setAllowEveryoneEdit] = useState<boolean>(
    () => cachedState?.allowEveryoneEdit ?? true,
  );
  const [isHostMenuOpen, setIsHostMenuOpen] = useState(false);

  const isMeHost = !hostUserId || hostUserId === currentUser?.id || hostUserId === 'me';
  const canEdit = allowEveryoneEdit || isMeHost;

  const [ytPlaylist, setYtPlaylist] = useState<YouTubeVideoItem[]>(() => cachedState?.playlist || []);
  const ytPlaylistRef = useRef<YouTubeVideoItem[]>(ytPlaylist);
  ytPlaylistRef.current = ytPlaylist;

  const isMeHostRef = useRef(isMeHost);
  isMeHostRef.current = isMeHost;
  const canEditRef = useRef(canEdit);
  canEditRef.current = canEdit;
  const activeVideoIdRef = useRef(activeVideoId);
  activeVideoIdRef.current = activeVideoId;
  const participantsRef = useRef(participants);
  participantsRef.current = participants;
  const hostUserIdRef = useRef(hostUserId);
  hostUserIdRef.current = hostUserId;
  const hostUserNameRef = useRef(hostUserName);
  hostUserNameRef.current = hostUserName;
  const hostUserAvatarRef = useRef(hostUserAvatar);
  hostUserAvatarRef.current = hostUserAvatar;
  const allowEveryoneEditRef = useRef(allowEveryoneEdit);
  allowEveryoneEditRef.current = allowEveryoneEdit;

  const handleSelectVideoRef = useRef<(video: YouTubeVideoItem) => void>(() => {});

  const {
    playerRef,
    currentTime: _currentTime,
    setCurrentTime,
    duration: _duration,
    setDuration: _setDuration,
    isPlaying,
    setIsPlaying,
    isScrubbing: _isScrubbing,
    setIsScrubbing: _setIsScrubbing,
    isPlayerReady: _isPlayerReady,
    setIsPlayerReady: _setIsPlayerReady,
    needsUserGesture,
    setNeedsUserGesture,
    ignoreLocalStateChangeUntilRef,
    lastSeekTimestampRef,
    lastKnownTimeRef,
    initialSeekTimeRef,
    handleUnlockAutoplay,
    handleSeekChange: _handleSeekChange,
    handleSeekStart: _handleSeekStart,
    handleSeekCommit: _handleSeekCommit,
    handleJumpRelative,
    handleTogglePlayPause: _handleTogglePlayPause,
  } = useYouTubePlayer({
    channelId: channel.id,
    activeVideoId,
    canEdit,
    isMeHost,
    socket,
    currentUser,
    onVideoEnded: () => {
      const playlist = ytPlaylistRef.current;
      const currentId = activeVideoIdRef.current;
      if (!playlist || playlist.length === 0) return;

      const isSolo = !participantsRef.current || participantsRef.current.length <= 1;
      const isAllowedToAutoPlay = isMeHostRef.current || canEditRef.current || isSolo;
      if (!isAllowedToAutoPlay) return;

      const currentIndex = playlist.findIndex((v) => v.id === currentId);
      if (currentIndex !== -1 && currentIndex < playlist.length - 1) {
        const nextVideo = playlist[currentIndex + 1];
        toast.info(t('Memutar video berikutnya di playlist: {{title}}', { title: nextVideo.title }));
        handleSelectVideoRef.current?.(nextVideo);
      } else if (currentIndex === -1 && playlist.length > 0) {
        const nextVideo = playlist[0];
        toast.info(t('Memutar video di playlist: {{title}}', { title: nextVideo.title }));
        handleSelectVideoRef.current?.(nextVideo);
      }
    },
    getUnmountSnapshot: () => ({
      playlist: ytPlaylistRef.current,
      hostUserId,
      hostUserName,
      hostUserAvatar,
      allowEveryoneEdit,
    }),
  });

  const isPlayingRef = useRef(isPlaying);
  isPlayingRef.current = isPlaying;

  const { ytVideos, setYtVideos: _setYtVideos, ytIsSearching, ytSearchError, isLoadingMore, hasMore, loadMore } = useYouTubeSearch({
    submittedSearchQuery,
    ytCategory,
    searchTriggerCount,
  });

  const loadMoreSentinelRef = useRef<HTMLDivElement | null>(null);

  useLoadMoreObserver({
    hasMore,
    activeVideoId,
    ytVideosCount: ytVideos.length,
    loadMore,
    loadMoreSentinelRef,
  });

  useYouTubeSyncSocket({
    socket,
    channelId: channel.id,
    currentUser,
    playerRef,
    activeVideoIdRef,
    ignoreLocalStateChangeUntilRef,
    lastSeekTimestampRef,
    lastKnownTimeRef,
    initialSeekTimeRef,
    isMeHostRef,
    ytPlaylistRef,
    hostUserIdRef,
    hostUserNameRef,
    hostUserAvatarRef,
    allowEveryoneEditRef,
    isPlayingRef,
    setActiveVideoId,
    setIsPlaying,
    setCurrentTime,
    setIsExpandedVideo,
    setNeedsUserGesture,
    setYtPlaylist,
    setHostUserId,
    setHostUserName,
    setHostUserAvatar,
    setAllowEveryoneEdit,
  });

  useWatchTogetherSyncEffects({
    socket,
    channelId: channel.id,
    participantsCount: participants.length,
    activeVideoId,
    playerRef,
    ytPlaylistRef,
    hostUserIdRef,
    hostUserNameRef,
    hostUserAvatarRef,
    allowEveryoneEditRef,
    isPlayingRef,
    handleJumpRelative,
  });

  const {
    handleSelectVideo,
    handleAddToQueue,
    handleReorderPlaylist,
    handleRemovePlaylistItem,
    handlePlayNext,
    handlePlayYouTubeUrl,
    handleSearchSubmit,
    handleTransferHost,
    handleClaimHost,
    handleToggleAllowEveryone,
  } = useWatchTogetherActions({
    channelId: channel.id,
    socket,
    currentUserName,
    currentUser,
    canEdit,
    isMeHost,
    allowEveryoneEdit,
    ytVideos,
    ytPlaylist,
    ytSearchQuery,
    activeVideoId,
    setActiveVideoId,
    setIsExpandedVideo,
    setYtPlaylist,
    setYtSearchQuery,
    setSubmittedSearchQuery,
    setSearchTriggerCount,
    ignoreLocalStateChangeUntilRef,
    initialSeekTimeRef,
    ytPlaylistRef,
    handleSelectVideoRef,
    setHostUserId,
    setHostUserName,
    setHostUserAvatar,
    setIsHostMenuOpen,
    setAllowEveryoneEdit,
  });

  useEffect(() => {
    handleSelectVideoRef.current = handleSelectVideo;
  });

  const renderHostPopover = (align: 'left' | 'right' = 'left') => (
    <YouTubeHostPopover
      isMeHost={isMeHost}
      currentUser={currentUser}
      currentUserName={currentUserName}
      hostUserAvatar={hostUserAvatar}
      hostUserName={hostUserName}
      hostUserId={hostUserId}
      isHostMenuOpen={isHostMenuOpen}
      setIsHostMenuOpen={setIsHostMenuOpen}
      allowEveryoneEdit={allowEveryoneEdit}
      handleToggleAllowEveryone={handleToggleAllowEveryone}
      participants={participants}
      handleTransferHost={handleTransferHost}
      handleClaimHost={handleClaimHost}
      align={align}
    />
  );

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
            onReorderPlaylist={handleReorderPlaylist}
            onRemovePlaylistItem={handleRemovePlaylistItem}
            onPlayNext={handlePlayNext}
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
export default YouTubeWatchTogether;
