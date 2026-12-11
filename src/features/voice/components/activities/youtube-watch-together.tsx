import React, { useState, useEffect, useRef } from 'react';
import { Socket } from 'socket.io-client';
import { Flame, Loader2 } from 'lucide-react';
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
import { YouTubeHostPopover } from './youtube-host-popover';
import { YouTubeSearchBar } from './youtube-search-bar';
import { YouTubeVideoCard } from './youtube-video-card';
import { YouTubePlayerStage } from './youtube-player-stage';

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

  // Host & Permission States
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

  // Search hook
  const { ytVideos, setYtVideos: _setYtVideos, ytIsSearching, ytSearchError, isLoadingMore, hasMore, loadMore } = useYouTubeSearch({
    submittedSearchQuery,
    ytCategory,
    searchTriggerCount,
  });

  const loadMoreSentinelRef = useRef<HTMLDivElement | null>(null);
  const loadMoreRef = useRef(loadMore);
  loadMoreRef.current = loadMore;

  useEffect(() => {
    const el = loadMoreSentinelRef.current;
    if (!el || !hasMore) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          loadMoreRef.current();
        }
      },
      { rootMargin: '250px' },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasMore, activeVideoId, ytVideos.length]);

  // Realtime Socket Sync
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

  // Keep browser address bar updated with active video ID for accurate guest link sharing
  useEffect(() => {
    if (typeof window === 'undefined' || !activeVideoId) return;
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.get('v') !== activeVideoId) {
        url.searchParams.set('v', activeVideoId);
        window.history.replaceState(null, '', url.toString());
      }
    } catch {}
  }, [activeVideoId]);

  // Broadcast current watch state to peers whenever a new participant enters the call
  useEffect(() => {
    if (!socket || !activeVideoId || participants.length <= 1) return;
    socket.emit('COMMUNITY_CALL_ACTIVITY_EVENT', {
      channelId: channel.id,
      action: 'YOUTUBE_SYNC_STATE',
      payload: {
        videoId: activeVideoIdRef.current,
        playlist: ytPlaylistRef.current,
        hostUserId: hostUserIdRef.current,
        hostUserName: hostUserNameRef.current,
        hostUserAvatar: hostUserAvatarRef.current,
        allowEveryoneEdit: allowEveryoneEditRef.current,
        currentTime: playerRef.current?.getCurrentTime?.() || 0,
        isPlaying: isPlayingRef.current,
      },
    });
  }, [participants.length, socket, channel.id, activeVideoId]);

  // Keyboard Navigation: Skip backward (-5s) and forward (+5s) via ArrowLeft / ArrowRight
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable ||
          target.closest('input, textarea, [contenteditable="true"]'))
      ) {
        return;
      }

      if (!activeVideoId) return;

      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handleJumpRelative(-5);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleJumpRelative(5);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeVideoId, handleJumpRelative]);

  const handleSelectVideo = (video: YouTubeVideoItem) => {
    handleSelectVideoRef.current = handleSelectVideo;
    if (!canEdit) {
      toast.info(t('Hanya host yang dapat mengganti video saat ini.'));
      return;
    }

    ignoreLocalStateChangeUntilRef.current = Date.now() + 3500;
    initialSeekTimeRef.current = 0;
    setActiveVideoId(video.id);
    setIsExpandedVideo(false);

    const currentPl = ytPlaylistRef.current;
    let nextPlaylist = currentPl;
    if (!currentPl.some((item) => item.id === video.id)) {
      nextPlaylist = [
        ...currentPl,
        {
          ...video,
          addedBy: currentUserName || t('You'),
        },
      ];
      setYtPlaylist(nextPlaylist);
    }

    socket?.emit('COMMUNITY_CALL_ACTIVITY_EVENT', {
      channelId: channel.id,
      action: 'YOUTUBE_CHANGE_VIDEO',
      payload: { videoId: video.id, isPlaying: true },
    });

    setTimeout(() => {
      socket?.emit('COMMUNITY_CALL_ACTIVITY_EVENT', {
        channelId: channel.id,
        action: 'YOUTUBE_PLAY',
        payload: { videoId: video.id, currentTime: 0, senderId: currentUser?.id || socket?.id },
      });
    }, 1500);

    socket?.emit('COMMUNITY_CALL_ACTIVITY_EVENT', {
      channelId: channel.id,
      action: 'YOUTUBE_UPDATE_PLAYLIST',
      payload: { playlist: nextPlaylist },
    });
  };

  useEffect(() => {
    handleSelectVideoRef.current = handleSelectVideo;
  });

  const handleAddToQueue = (e: React.MouseEvent, video: YouTubeVideoItem) => {
    e.stopPropagation();
    if (!canEdit) {
      toast.info(t('Hanya host yang dapat menambah video ke playlist saat ini.'));
      return;
    }

    let nextPlaylist = ytPlaylist;
    if (!ytPlaylist.some((item) => item.id === video.id)) {
      nextPlaylist = [
        ...ytPlaylist,
        {
          ...video,
          addedBy: currentUserName || t('You'),
        },
      ];
      setYtPlaylist(nextPlaylist);
      socket?.emit('COMMUNITY_CALL_ACTIVITY_EVENT', {
        channelId: channel.id,
        action: 'YOUTUBE_UPDATE_PLAYLIST',
        payload: { playlist: nextPlaylist },
      });
      toast.success(t('Ditambahkan ke playlist: {{title}}', { title: video.title }));
    }

    if (!activeVideoId) {
      setActiveVideoId(video.id);
      setIsExpandedVideo(false);
      socket?.emit('COMMUNITY_CALL_ACTIVITY_EVENT', {
        channelId: channel.id,
        action: 'YOUTUBE_CHANGE_VIDEO',
        payload: { videoId: video.id },
      });
    }
  };

  const handleReorderPlaylist = (newPlaylist: YouTubeVideoItem[]) => {
    if (!canEdit) {
      toast.info(t('Hanya host yang dapat mengatur urutan playlist saat ini.'));
      return;
    }
    setYtPlaylist(newPlaylist);
    socket?.emit('COMMUNITY_CALL_ACTIVITY_EVENT', {
      channelId: channel.id,
      action: 'YOUTUBE_UPDATE_PLAYLIST',
      payload: { playlist: newPlaylist },
    });
  };

  const handleRemovePlaylistItem = (index: number, item: YouTubeVideoItem) => {
    const isMyItem = item.addedBy === currentUserName;
    if (!canEdit && !isMyItem) {
      toast.info(t('Hanya host yang dapat menghapus video ini dari playlist.'));
      return;
    }

    const nextPlaylist = ytPlaylist.filter((_, i) => i !== index);
    setYtPlaylist(nextPlaylist);
    socket?.emit('COMMUNITY_CALL_ACTIVITY_EVENT', {
      channelId: channel.id,
      action: 'YOUTUBE_UPDATE_PLAYLIST',
      payload: { playlist: nextPlaylist },
    });
    toast.success(t('Dihapus dari playlist: {{title}}', { title: item.title }));

    // If the removed item was currently active:
    if (activeVideoId === item.id) {
      if (nextPlaylist.length > 0) {
        const nextIndex = Math.min(index, nextPlaylist.length - 1);
        handleSelectVideo(nextPlaylist[nextIndex]);
      }
    }
  };

  const handlePlayNext = (index: number, item: YouTubeVideoItem) => {
    if (!canEdit) {
      toast.info(t('Hanya host yang dapat mengatur urutan playlist saat ini.'));
      return;
    }
    const currentIndex = ytPlaylist.findIndex((v) => v.id === activeVideoId);
    const targetIndex = currentIndex !== -1 ? currentIndex + 1 : 1;
    if (index === targetIndex || index === currentIndex) return;

    const nextPlaylist = [...ytPlaylist];
    const [removed] = nextPlaylist.splice(index, 1);
    nextPlaylist.splice(targetIndex, 0, removed);

    setYtPlaylist(nextPlaylist);
    socket?.emit('COMMUNITY_CALL_ACTIVITY_EVENT', {
      channelId: channel.id,
      action: 'YOUTUBE_UPDATE_PLAYLIST',
      payload: { playlist: nextPlaylist },
    });
    toast.success(t('Akan diputar berikutnya: {{title}}', { title: item.title }));
  };

  const handlePlayYouTubeUrl = (urlOrQuery: string) => {
    if (!urlOrQuery.trim()) return;
    if (!canEdit) {
      toast.info(t('Hanya host yang dapat memasukkan URL video saat ini.'));
      return;
    }

    const match = urlOrQuery.match(
      /(?:youtube\.com\/(?:[^\/\n\s]+\/\S+\/|(?:v|e(?:mbed)?)\/|\S*?[?&]v=)|youtu\.be\/)([a-zA-Z0-9_-]{11})/,
    );
    const videoId = match
      ? match[1]
      : urlOrQuery.trim().length === 11 && !urlOrQuery.includes(' ')
        ? urlOrQuery.trim()
        : null;

    if (videoId) {
      const existing = ytVideos.find((v) => v.id === videoId);
      const newVideo = existing || {
        id: videoId,
        title: t('YouTube Video ({{id}})', { id: videoId }),
        channel: 'YouTube',
        thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
        duration: '',
        uploadedAt: t('Baru saja'),
      };
      handleSelectVideo(newVideo);
      setYtSearchQuery('');
      setSubmittedSearchQuery('');

      if (!existing) {
        fetch(`https://noembed.com/embed?url=https://www.youtube.com/watch?v=${videoId}`)
          .then((r) => r.json())
          .then((data) => {
            if (data?.title) {
              const enriched: YouTubeVideoItem = {
                id: videoId,
                title: data.title,
                channel: data.author_name || 'YouTube',
                thumbnail: data.thumbnail_url || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
                duration: '',
                uploadedAt: 'Direct Link',
              };
              setYtPlaylist((prev) =>
                prev.map((item) => (item.id === videoId ? { ...item, ...enriched } : item)),
              );
            }
          })
          .catch(() => {});
      }
    }
  };

  const handleSearchSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const raw = ytSearchQuery.trim();
    if (!raw) {
      setSubmittedSearchQuery('');
      return;
    }

    const match = raw.match(
      /(?:youtube\.com\/(?:[^\/\n\s]+\/\S+\/|(?:v|e(?:mbed)?)\/|\S*?[?&]v=)|youtu\.be\/)([a-zA-Z0-9_-]{11})/,
    );
    const videoId = match
      ? match[1]
      : raw.length === 11 && !raw.includes(' ')
        ? raw
        : null;

    if (videoId) {
      handlePlayYouTubeUrl(raw);
      setYtSearchQuery('');
      setSubmittedSearchQuery('');
      return;
    }

    setSubmittedSearchQuery(raw);
    setSearchTriggerCount((c) => c + 1);
  };

  const handleTransferHost = (participant: any) => {
    const newHostId = participant.userId || participant.socketId;
    const newHostName = participant.userName || 'Member';
    const newHostAvatar = participant.userAvatar || null;

    setHostUserId(newHostId);
    setHostUserName(newHostName);
    setHostUserAvatar(newHostAvatar);
    setIsHostMenuOpen(false);

    socket?.emit('COMMUNITY_CALL_ACTIVITY_EVENT', {
      channelId: channel.id,
      action: 'YOUTUBE_CHANGE_HOST',
      payload: {
        hostUserId: newHostId,
        hostUserName: newHostName,
        hostUserAvatar: newHostAvatar,
      },
    });
    toast.success(t('Host dialihkan ke {{name}}!', { name: newHostName }));
  };

  const handleClaimHost = () => {
    const myId = currentUser?.id || 'me';
    const myName = currentUserName || t('You');
    const myAvatar = currentUser?.imageUrl || currentUser?.avatar || null;

    setHostUserId(myId);
    setHostUserName(myName);
    setHostUserAvatar(myAvatar);
    setIsHostMenuOpen(false);

    socket?.emit('COMMUNITY_CALL_ACTIVITY_EVENT', {
      channelId: channel.id,
      action: 'YOUTUBE_CHANGE_HOST',
      payload: {
        hostUserId: myId,
        hostUserName: myName,
        hostUserAvatar: myAvatar,
      },
    });
    toast.success(t('Kamu sekarang menjadi host!'));
  };

  const handleToggleAllowEveryone = () => {
    if (!isMeHost) {
      toast.info(t('Hanya host yang dapat mengubah izin pengeditan.'));
      return;
    }
    const nextVal = !allowEveryoneEdit;
    setAllowEveryoneEdit(nextVal);
    socket?.emit('COMMUNITY_CALL_ACTIVITY_EVENT', {
      channelId: channel.id,
      action: 'YOUTUBE_TOGGLE_EDIT_PERMISSION',
      payload: { allowEveryoneEdit: nextVal },
    });
  };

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

          {/* Right Column (Desktop) or Browse Area (Mobile) */}
          <div
            className={cn(
              'flex-1 min-h-0 flex flex-col pt-0 pb-3 md:pb-4 gap-2 md:gap-3 overflow-y-auto overflow-x-hidden custom-scrollbar',
              isExpandedVideo ? 'hidden' : (mobileTab === 'browse' ? 'flex' : 'hidden md:flex'),
              CHANNEL_HORIZONTAL_PADDING,
            )}
          >
            <div className="sticky top-0 z-20 bg-background/95 backdrop-blur-xs pt-3 pb-2.5 border-b border-border/50 flex flex-col gap-2 shrink-0 w-full shadow-xs">
              <YouTubeSearchBar
                query={ytSearchQuery}
                setQuery={setYtSearchQuery}
                onSubmit={handleSearchSubmit}
                onPasteUrl={handlePlayYouTubeUrl}
              />
            </div>

            <div className="flex items-center gap-2 text-foreground font-bold text-sm shrink-0">
              <Flame className="w-4 h-4 text-accent-orange-text fill-accent-orange" />
              <span>
                {submittedSearchQuery
                  ? t('Hasil Pencarian: "{{query}}"', { query: submittedSearchQuery })
                  : t('Trending Videos')}
              </span>
            </div>

            {ytIsSearching && (
              <div className="py-8 flex items-center justify-center text-xs text-muted-foreground">
                {t('Memuat video YouTube...')}
              </div>
            )}

            {ytSearchError && (
              <div className="p-3 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive text-xs">
                {ytSearchError}
              </div>
            )}

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 pb-4">
              {ytVideos.map((video) => (
                <YouTubeVideoCard
                  key={video.id}
                  video={video}
                  isQueuedOrPlaying={activeVideoId === video.id || ytPlaylist.some((p) => p.id === video.id)}
                  onSelectVideo={handleSelectVideo}
                  onAddToQueue={handleAddToQueue}
                />
              ))}
            </div>
            <div ref={loadMoreSentinelRef} className="py-4 flex items-center justify-center min-h-[32px]">
              {isLoadingMore && (
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Loader2 className="w-4 h-4 animate-spin text-primary" />
                  <span>{t('Memuat video lainnya...')}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* Empty / Idle State */
        <div
          className={cn(
            'flex-1 min-h-0 flex flex-col overflow-y-auto overflow-x-hidden custom-scrollbar bg-background pb-4 gap-2',
            CHANNEL_HORIZONTAL_PADDING,
          )}
        >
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

          <div className="flex items-center gap-2 text-foreground font-bold text-sm shrink-0">
            <Flame className="w-4 h-4 text-accent-orange-text fill-accent-orange" />
            <span>
              {submittedSearchQuery || ytSearchQuery
                ? t('Hasil Pencarian: "{{query}}"', { query: submittedSearchQuery || ytSearchQuery })
                : t('Trending Videos')}
            </span>
          </div>

          {ytIsSearching && (
            <div className="py-8 flex items-center justify-center text-xs text-muted-foreground">
              {t('Memuat video YouTube...')}
            </div>
          )}

          {ytSearchError && (
            <div className="p-3 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive text-xs">
              {ytSearchError}
            </div>
          )}

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 pb-4">
            {ytVideos.map((video) => (
              <YouTubeVideoCard
                key={video.id}
                video={video}
                isQueuedOrPlaying={activeVideoId === video.id || ytPlaylist.some((p) => p.id === video.id)}
                onSelectVideo={handleSelectVideo}
                onAddToQueue={handleAddToQueue}
              />
            ))}
          </div>
          <div ref={loadMoreSentinelRef} className="py-4 flex items-center justify-center min-h-[32px] shrink-0">
            {isLoadingMore && (
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Loader2 className="w-4 h-4 animate-spin text-primary" />
                <span>{t('Memuat video lainnya...')}</span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
export default YouTubeWatchTogether;
