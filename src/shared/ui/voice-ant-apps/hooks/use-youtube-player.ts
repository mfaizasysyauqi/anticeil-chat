import { useState, useEffect, useRef } from 'react';
import type { Socket } from 'socket.io-client';
import {
  channelWatchStateCache,
  stoppedAntAppChannelIds,
  clearChannelWatchCache,
  type YouTubeVideoItem,
  type ChannelWatchStateCache,
} from '@/shared/ui/voice-ant-apps/hooks/youtube-player-cache';
import { runYouTubeIframeEffect } from '@/shared/ui/voice-ant-apps/hooks/youtube-player-init';
import { useYouTubePlayerSync } from '@/shared/ui/voice-ant-apps/hooks/youtube-player-sync';
import { useYouTubePlayerControls } from '@/shared/ui/voice-ant-apps/hooks/youtube-player-controls';

export type { YouTubeVideoItem, ChannelWatchStateCache };
export { channelWatchStateCache, stoppedAntAppChannelIds, clearChannelWatchCache };

export interface UseYouTubePlayerOptions {
  channelId: string;
  activeVideoId: string | null;
  canEdit: boolean;
  isMeHost: boolean;
  socket: Socket | null;
  currentUser?: any;
  onVideoEnded?: () => void;
  getUnmountSnapshot?: () => {
    playlist?: YouTubeVideoItem[];
    hostUserId?: string;
    hostUserName?: string;
    hostUserAvatar?: string | null;
    allowEveryoneEdit?: boolean;
  };
}

export function useYouTubePlayer({
  channelId,
  activeVideoId,
  canEdit,
  isMeHost,
  socket,
  currentUser,
  onVideoEnded,
  getUnmountSnapshot,
}: UseYouTubePlayerOptions) {
  const cachedState = channelWatchStateCache.get(channelId);

  const [currentTime, setCurrentTime] = useState<number>(() => cachedState?.currentTime || 0);
  const [duration, setDuration] = useState<number>(() => cachedState?.duration || 0);
  const [isPlaying, setIsPlaying] = useState<boolean>(() => cachedState?.isPlaying ?? true);
  const [isScrubbing, setIsScrubbing] = useState<boolean>(false);
  const [isPlayerReady, setIsPlayerReady] = useState<boolean>(false);
  const [needsUserGesture, setNeedsUserGesture] = useState<boolean>(false);

  const playerRef = useRef<any>(null);
  const autoplayMutedRef = useRef<boolean>(false);
  const ignoreLocalStateChangeUntilRef = useRef<number>(0);
  const lastSeekTimestampRef = useRef<number>(0);
  const lastKnownTimeRef = useRef<number>(cachedState?.currentTime || 0);
  const initialSeekTimeRef = useRef<number>(cachedState?.currentTime || 0);
  const onVideoEndedRef = useRef(onVideoEnded);
  onVideoEndedRef.current = onVideoEnded;
  const hasEndedTriggeredRef = useRef(false);
  const isStoppedRef = useRef(false);

  useEffect(() => {
    const handleCloseEvent = (e?: Event) => {
      const customEvent = e as CustomEvent<{ channelId?: string }>;
      if (!customEvent?.detail?.channelId || customEvent.detail.channelId === channelId) {
        isStoppedRef.current = true;
        channelWatchStateCache.delete(channelId);
      }
    };

    window.addEventListener('anticeil_antapp_close', handleCloseEvent);
    return () => {
      window.removeEventListener('anticeil_antapp_close', handleCloseEvent);
    };
  }, [channelId]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!window.YT) {
      const existingScript = document.getElementById('youtube-iframe-api');
      if (!existingScript) {
        const tag = document.createElement('script');
        tag.id = 'youtube-iframe-api';
        tag.src = 'https://www.youtube.com/iframe_api';
        const firstScriptTag = document.getElementsByTagName('script')[0];
        firstScriptTag?.parentNode?.insertBefore(tag, firstScriptTag);
      }
    }
  }, []);

  const handlePlayerStateChange = (state: number) => {
    if (state === 1) {
      setIsPlaying(true);
      let stillMutedForAutoplay = false;
      if (autoplayMutedRef.current) {
        try {
          stillMutedForAutoplay = Boolean(playerRef.current?.isMuted?.());
        } catch (e) {
          stillMutedForAutoplay = false;
        }
        if (!stillMutedForAutoplay) autoplayMutedRef.current = false;
      }
      setNeedsUserGesture(stillMutedForAutoplay);
      const currTime = playerRef.current?.getCurrentTime?.() || 0;
      const durTime = playerRef.current?.getDuration?.() || 0;
      if (durTime > 0 && currTime < durTime - 2) {
        hasEndedTriggeredRef.current = false;
      }
      if (Date.now() >= ignoreLocalStateChangeUntilRef.current && canEdit) {
        const time = playerRef.current?.getCurrentTime?.() || 0;
        socket?.emit('COMMUNITY_CALL_ACTIVITY_EVENT', {
          channelId,
          action: 'YOUTUBE_PLAY',
          payload: {
            currentTime: time,
            senderId: currentUser?.id || socket?.id,
          },
        });
      }
    } else if (state === 2) {
      setIsPlaying(false);
      const time = playerRef.current?.getCurrentTime?.() || 0;
      if (Date.now() >= ignoreLocalStateChangeUntilRef.current && canEdit && time > 0.5) {
        socket?.emit('COMMUNITY_CALL_ACTIVITY_EVENT', {
          channelId,
          action: 'YOUTUBE_PAUSE',
          payload: {
            currentTime: time,
            senderId: currentUser?.id || socket?.id,
          },
        });
      }
    } else if (state === 0) {
      setIsPlaying(false);
      if (!hasEndedTriggeredRef.current) {
        hasEndedTriggeredRef.current = true;
        onVideoEndedRef.current?.();
      }
    }
  };

  useEffect(
    () =>
      runYouTubeIframeEffect({
        activeVideoId,
        hasEndedTriggeredRef,
        playerRef,
        autoplayMutedRef,
        ignoreLocalStateChangeUntilRef,
        initialSeekTimeRef,
        lastKnownTimeRef,
        setIsPlayerReady,
        setCurrentTime,
        setIsPlaying,
        setNeedsUserGesture,
        setDuration,
        handlePlayerStateChange,
      }),
    [activeVideoId],
  );

  useEffect(() => {
    return () => {
      if (isStoppedRef.current || stoppedAntAppChannelIds.has(channelId)) {
        stoppedAntAppChannelIds.delete(channelId);
        channelWatchStateCache.delete(channelId);
        if (playerRef.current) {
          try {
            playerRef.current.destroy();
          } catch (e) {}
          playerRef.current = null;
        }
        return;
      }

      let snapshotTime = currentTime;
      let snapshotDuration = duration;
      let snapshotPlaying = isPlaying;
      try {
        if (playerRef.current && typeof playerRef.current.getCurrentTime === 'function') {
          snapshotTime = playerRef.current.getCurrentTime() || snapshotTime;
          snapshotDuration = playerRef.current.getDuration() || snapshotDuration;
          const state = playerRef.current.getPlayerState?.();
          snapshotPlaying = state === 1;
        }
      } catch (e) {}

      if (activeVideoId) {
        const extraSnapshot = getUnmountSnapshot?.();
        channelWatchStateCache.set(channelId, {
          videoId: activeVideoId,
          currentTime: snapshotTime,
          duration: snapshotDuration,
          isPlaying: snapshotPlaying,
          playlist: extraSnapshot?.playlist,
          hostUserId: extraSnapshot?.hostUserId,
          hostUserName: extraSnapshot?.hostUserName,
          hostUserAvatar: extraSnapshot?.hostUserAvatar,
          allowEveryoneEdit: extraSnapshot?.allowEveryoneEdit,
        });
      } else {
        channelWatchStateCache.delete(channelId);
      }

      if (playerRef.current) {
        try {
          playerRef.current.destroy();
        } catch (e) {}
        playerRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useYouTubePlayerSync({
    activeVideoId,
    playerRef,
    setDuration,
    isScrubbing,
    setCurrentTime,
    hasEndedTriggeredRef,
    setIsPlaying,
    onVideoEndedRef,
    lastKnownTimeRef,
    ignoreLocalStateChangeUntilRef,
    canEdit,
    socket,
    channelId,
    currentUser,
    isPlaying,
    isMeHost,
  });

  const {
    handleUnlockAutoplay,
    handleSeekChange,
    handleSeekStart,
    handleSeekCommit,
    handleJumpRelative,
    handleTogglePlayPause,
  } = useYouTubePlayerControls({
    playerRef,
    autoplayMutedRef,
    currentTime,
    duration,
    isPlaying,
    setIsPlaying,
    canEdit,
    activeVideoId,
    socket,
    channelId,
    currentUser,
    ignoreLocalStateChangeUntilRef,
    lastSeekTimestampRef,
    lastKnownTimeRef,
    setCurrentTime,
    setNeedsUserGesture,
    setIsScrubbing,
  });

  useEffect(() => {
    if (!needsUserGesture) return;
    const unlockOnGesture = () => {
      handleUnlockAutoplay();
    };
    window.addEventListener('click', unlockOnGesture, { once: true });
    window.addEventListener('keydown', unlockOnGesture, { once: true });
    window.addEventListener('touchstart', unlockOnGesture, { once: true });
    return () => {
      window.removeEventListener('click', unlockOnGesture);
      window.removeEventListener('keydown', unlockOnGesture);
      window.removeEventListener('touchstart', unlockOnGesture);
    };
  }, [needsUserGesture]);

  return {
    playerRef,
    autoplayMutedRef,
    currentTime,
    setCurrentTime,
    duration,
    setDuration,
    isPlaying,
    setIsPlaying,
    isScrubbing,
    setIsScrubbing,
    isPlayerReady,
    setIsPlayerReady,
    needsUserGesture,
    setNeedsUserGesture,
    ignoreLocalStateChangeUntilRef,
    lastSeekTimestampRef,
    lastKnownTimeRef,
    initialSeekTimeRef,
    handleUnlockAutoplay,
    handleSeekChange,
    handleSeekStart,
    handleSeekCommit,
    handleJumpRelative,
    handleTogglePlayPause,
  };
}
