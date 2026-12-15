import { useEffect, useRef } from 'react';
import { Socket } from 'socket.io-client';
import { ColonyChannel } from '@/core/types';
import { useTranslation } from '@/core/i18n/index';

import { useYouTubeSearch } from '@/shared/ui/voice-ant-apps/hooks/use-youtube-search';
import { useYouTubeSyncSocket } from '@/shared/ui/voice-ant-apps/hooks/use-youtube-sync-socket';
import { useWatchTogetherActions } from '@/shared/ui/voice-ant-apps/hooks/use-watch-together-actions';
import {
  useLoadMoreObserver,
  useWatchTogetherSyncEffects,
} from '@/shared/ui/voice-ant-apps/hooks/use-watch-together-effects';
import { useWatchTogetherState } from '@/shared/ui/voice-ant-apps/hooks/use-watch-together-state';
import { useWatchTogetherPlayer } from '@/shared/ui/voice-ant-apps/hooks/use-watch-together-player';
import { YouTubeHostPopover } from '@/shared/ui/voice-ant-apps/youtube-host-popover';
import { YouTubeWatchTogetherView } from '@/shared/ui/voice-ant-apps/youtube-watch-together-view';

export type { YouTubeVideoItem, ChannelWatchStateCache } from '@/shared/ui/voice-ant-apps/hooks/use-youtube-player';
export * from '@/shared/ui/voice-ant-apps/youtube-utils';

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
  const {
    activeVideoId,
    setActiveVideoId,
    ytSearchQuery,
    setYtSearchQuery,
    submittedSearchQuery,
    setSubmittedSearchQuery,
    searchTriggerCount,
    setSearchTriggerCount,
    ytCategory,
    isExpandedVideo,
    setIsExpandedVideo,
    isExpandedPlaylistOpen,
    setIsExpandedPlaylistOpen,
    mobileTab,
    setMobileTab,
    hostUserId,
    setHostUserId,
    hostUserName,
    setHostUserName,
    hostUserAvatar,
    setHostUserAvatar,
    allowEveryoneEdit,
    setAllowEveryoneEdit,
    isHostMenuOpen,
    setIsHostMenuOpen,
    isMeHost,
    canEdit,
    ytPlaylist,
    setYtPlaylist,
    ytPlaylistRef,
    isMeHostRef,
    canEditRef,
    activeVideoIdRef,
    participantsRef,
    hostUserIdRef,
    hostUserNameRef,
    hostUserAvatarRef,
    allowEveryoneEditRef,
    handleSelectVideoRef,
  } = useWatchTogetherState({ channelId: channel.id, currentUser, currentUserName, participants });

  const {
    playerRef,
    autoplayMutedRef,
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
  } = useWatchTogetherPlayer({
    t,
    channelId: channel.id,
    activeVideoId,
    canEdit,
    isMeHost,
    socket,
    currentUser,
    ytPlaylistRef,
    activeVideoIdRef,
    participantsRef,
    isMeHostRef,
    canEditRef,
    handleSelectVideoRef,
    hostUserId,
    hostUserName,
    hostUserAvatar,
    allowEveryoneEdit,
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
    autoplayMutedRef,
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
    <YouTubeWatchTogetherView
      t={t}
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
      setActiveVideoId={setActiveVideoId}
      setIsPlaying={setIsPlaying}
      ignoreLocalStateChangeUntilRef={ignoreLocalStateChangeUntilRef}
      renderHostPopover={renderHostPopover}
      ytSearchQuery={ytSearchQuery}
      setYtSearchQuery={setYtSearchQuery}
      handleSearchSubmit={handleSearchSubmit}
      handlePlayYouTubeUrl={handlePlayYouTubeUrl}
      handleSelectVideo={handleSelectVideo}
      handleAddToQueue={handleAddToQueue}
      isLoadingMore={isLoadingMore}
      loadMoreSentinelRef={loadMoreSentinelRef}
      submittedSearchQuery={submittedSearchQuery}
      ytIsSearching={ytIsSearching}
      ytSearchError={ytSearchError}
    />
  );
}
export default YouTubeWatchTogether;
