import type { ChangeEvent, MutableRefObject } from 'react';
import type { Socket } from 'socket.io-client';
import { toast } from 'sonner';
import { translate as t } from '@/core/i18n/index';

interface UseYouTubePlayerControlsOptions {
  playerRef: MutableRefObject<any>;
  autoplayMutedRef: MutableRefObject<boolean>;
  currentTime: number;
  duration: number;
  isPlaying: boolean;
  setIsPlaying: (playing: boolean) => void;
  canEdit: boolean;
  activeVideoId: string | null;
  socket: Socket | null;
  channelId: string;
  currentUser?: any;
  ignoreLocalStateChangeUntilRef: MutableRefObject<number>;
  lastSeekTimestampRef: MutableRefObject<number>;
  lastKnownTimeRef: MutableRefObject<number>;
  setCurrentTime: (time: number) => void;
  setNeedsUserGesture: (needs: boolean) => void;
  setIsScrubbing: (scrubbing: boolean) => void;
}

export function useYouTubePlayerControls({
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
}: UseYouTubePlayerControlsOptions) {
  const restoreSound = () => {
    if (!autoplayMutedRef.current) return;
    autoplayMutedRef.current = false;
    try {
      playerRef.current?.unMute?.();
      playerRef.current?.setVolume?.(100);
    } catch (e) {}
  };

  const handleUnlockAutoplay = () => {
    setNeedsUserGesture(false);
    autoplayMutedRef.current = false;
    if (playerRef.current) {
      try {
        playerRef.current.unMute?.();
        playerRef.current.setVolume?.(100);
        playerRef.current.playVideo?.();
        setIsPlaying(true);
      } catch (e) {}
    }
  };

  const handleSeekChange = (e: ChangeEvent<HTMLInputElement>) => {
    const newTime = parseFloat(e.target.value);
    setCurrentTime(newTime);
  };

  const handleSeekStart = () => {
    setIsScrubbing(true);
  };

  const handleSeekCommit = (newTime: number) => {
    setIsScrubbing(false);
    if (!canEdit) {
      toast.info(t('Hanya host yang dapat mengubah timestamp.'));
      return;
    }
    if (!playerRef.current) return;

    ignoreLocalStateChangeUntilRef.current = Date.now() + 1500;
    lastSeekTimestampRef.current = Date.now();
    lastKnownTimeRef.current = newTime;
    setCurrentTime(newTime);
    setNeedsUserGesture(false);
    restoreSound();

    try {
      if (typeof playerRef.current.seekTo === 'function') {
        playerRef.current.seekTo(newTime, true);
      }
    } catch (e) {}

    socket?.emit('COMMUNITY_CALL_ACTIVITY_EVENT', {
      channelId,
      action: 'YOUTUBE_SEEK',
      payload: {
        videoId: activeVideoId,
        currentTime: newTime,
        isPlaying,
        senderId: currentUser?.id || socket?.id,
      },
    });
  };

  const handleJumpRelative = (deltaSeconds: number) => {
    if (!canEdit) {
      toast.info(t('Hanya host yang dapat mengubah timestamp.'));
      return;
    }
    const current = playerRef.current?.getCurrentTime?.() || currentTime;
    const targetTime = Math.max(0, Math.min(duration || 999999, current + deltaSeconds));
    handleSeekCommit(targetTime);
  };

  const handleTogglePlayPause = () => {
    if (!canEdit) {
      toast.info(t('Hanya host yang dapat memutar/menjeda video.'));
      return;
    }
    if (!playerRef.current) return;

    ignoreLocalStateChangeUntilRef.current = Date.now() + 3500;
    setNeedsUserGesture(false);
    restoreSound();
    const time = playerRef.current.getCurrentTime?.() || currentTime;
    if (isPlaying) {
      setIsPlaying(false);
      try {
        playerRef.current.pauseVideo();
      } catch (e) {}
      socket?.emit('COMMUNITY_CALL_ACTIVITY_EVENT', {
        channelId,
        action: 'YOUTUBE_PAUSE',
        payload: {
          videoId: activeVideoId,
          currentTime: time,
          senderId: currentUser?.id || socket?.id,
        },
      });
    } else {
      setIsPlaying(true);
      try {
        playerRef.current.playVideo();
      } catch (e) {}
      socket?.emit('COMMUNITY_CALL_ACTIVITY_EVENT', {
        channelId,
        action: 'YOUTUBE_PLAY',
        payload: {
          videoId: activeVideoId,
          currentTime: time,
          senderId: currentUser?.id || socket?.id,
        },
      });
    }
  };

  return {
    handleUnlockAutoplay,
    handleSeekChange,
    handleSeekStart,
    handleSeekCommit,
    handleJumpRelative,
    handleTogglePlayPause,
  };
}
