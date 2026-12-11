import React, { useEffect } from 'react';
import type { Socket } from 'socket.io-client';
import type { YouTubeVideoItem } from '@/features/voice/presentation/components/activities/hooks/use-youtube-player';

interface UseLoadMoreObserverOptions {
  hasMore: boolean;
  activeVideoId: string | null;
  ytVideosCount: number;
  loadMore: () => void;
  loadMoreSentinelRef: React.MutableRefObject<HTMLDivElement | null>;
}

export function useLoadMoreObserver({
  hasMore,
  activeVideoId,
  ytVideosCount,
  loadMore,
  loadMoreSentinelRef,
}: UseLoadMoreObserverOptions) {
  const loadMoreRef = React.useRef(loadMore);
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
  }, [hasMore, activeVideoId, ytVideosCount]);
}

interface UseWatchTogetherSyncEffectsOptions {
  socket: Socket | null;
  channelId: string;
  participantsCount: number;
  activeVideoId: string | null;
  playerRef: React.MutableRefObject<any>;
  ytPlaylistRef: React.MutableRefObject<YouTubeVideoItem[]>;
  hostUserIdRef: React.MutableRefObject<string>;
  hostUserNameRef: React.MutableRefObject<string>;
  hostUserAvatarRef: React.MutableRefObject<string | null>;
  allowEveryoneEditRef: React.MutableRefObject<boolean>;
  isPlayingRef: React.MutableRefObject<boolean>;
  handleJumpRelative: (deltaSeconds: number) => void;
}

export function useWatchTogetherSyncEffects({
  socket,
  channelId,
  participantsCount,
  activeVideoId,
  playerRef,
  ytPlaylistRef,
  hostUserIdRef,
  hostUserNameRef,
  hostUserAvatarRef,
  allowEveryoneEditRef,
  isPlayingRef,
  handleJumpRelative,
}: UseWatchTogetherSyncEffectsOptions) {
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

  useEffect(() => {
    if (!socket || !activeVideoId || participantsCount <= 1) return;
    socket.emit('COMMUNITY_CALL_ACTIVITY_EVENT', {
      channelId,
      action: 'YOUTUBE_SYNC_STATE',
      payload: {
        videoId: activeVideoId,
        playlist: ytPlaylistRef.current,
        hostUserId: hostUserIdRef.current,
        hostUserName: hostUserNameRef.current,
        hostUserAvatar: hostUserAvatarRef.current,
        allowEveryoneEdit: allowEveryoneEditRef.current,
        currentTime: playerRef.current?.getCurrentTime?.() || 0,
        isPlaying: isPlayingRef.current,
      },
    });
  }, [participantsCount, socket, channelId, activeVideoId]);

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
}
