import type { MutableRefObject } from 'react';
import { useEffect } from 'react';
import type { Socket } from 'socket.io-client';

interface UseYouTubePlayerSyncOptions {
  activeVideoId: string | null;
  playerRef: MutableRefObject<any>;
  setDuration: (duration: number) => void;
  isScrubbing: boolean;
  setCurrentTime: (time: number) => void;
  hasEndedTriggeredRef: MutableRefObject<boolean>;
  setIsPlaying: (playing: boolean) => void;
  onVideoEndedRef: MutableRefObject<(() => void) | undefined>;
  lastKnownTimeRef: MutableRefObject<number>;
  ignoreLocalStateChangeUntilRef: MutableRefObject<number>;
  canEdit: boolean;
  socket: Socket | null;
  channelId: string;
  currentUser?: any;
  isPlaying: boolean;
  isMeHost: boolean;
}

export function useYouTubePlayerSync({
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
}: UseYouTubePlayerSyncOptions) {
  useEffect(() => {
    if (!activeVideoId) return;

    const interval = setInterval(() => {
      if (!playerRef.current || typeof playerRef.current.getCurrentTime !== 'function') return;

      try {
        const curr = playerRef.current.getCurrentTime() || 0;
        const dur = playerRef.current.getDuration() || 0;
        const playerState = playerRef.current.getPlayerState?.();
        if (dur > 0) setDuration(dur);

        if (!isScrubbing) {
          setCurrentTime(curr);
        }

        if (
          !hasEndedTriggeredRef.current &&
          dur > 2 &&
          curr > 0 &&
          (playerState === 0 || curr >= dur - 0.5)
        ) {
          hasEndedTriggeredRef.current = true;
          setIsPlaying(false);
          onVideoEndedRef.current?.();
          return;
        }

        if (curr < dur - 2) {
          hasEndedTriggeredRef.current = false;
        }

        const last = lastKnownTimeRef.current;
        lastKnownTimeRef.current = curr;

        if (Date.now() < ignoreLocalStateChangeUntilRef.current) return;
        if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;

        const delta = Math.abs(curr - last);
        if (delta > 0.8 && dur > 0 && last > 0) {
          if (canEdit) {
            socket?.emit('COMMUNITY_CALL_ACTIVITY_EVENT', {
              channelId,
              action: 'YOUTUBE_SEEK',
              payload: {
                videoId: activeVideoId,
                currentTime: curr,
                isPlaying,
                senderId: currentUser?.id || socket?.id,
              },
            });
          }
        }
      } catch (e) {}
    }, 100);

    return () => clearInterval(interval);
  }, [activeVideoId, isScrubbing, isPlaying, canEdit, channelId, socket, currentUser?.id]);

  useEffect(() => {
    if (!isMeHost || !activeVideoId || !isPlaying || !socket) return;

    const heartbeat = setInterval(() => {
      if (!playerRef.current || typeof playerRef.current.getCurrentTime !== 'function') return;
      try {
        const time = playerRef.current.getCurrentTime();
        if (typeof time === 'number' && time > 0) {
          socket.emit('COMMUNITY_CALL_ACTIVITY_EVENT', {
            channelId,
            action: 'YOUTUBE_TIME_SYNC',
            payload: {
              videoId: activeVideoId,
              currentTime: time,
              isPlaying: true,
              senderId: currentUser?.id || socket.id,
            },
          });
        }
      } catch (e) {}
    }, 4000);

    return () => clearInterval(heartbeat);
  }, [isMeHost, activeVideoId, isPlaying, socket, channelId, currentUser?.id]);
}
