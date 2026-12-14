import type { MutableRefObject } from 'react';

declare global {
  interface Window {
    YT?: any;
    onYouTubeIframeAPIReady?: () => void;
  }
}

interface RunYouTubeIframeEffectOptions {
  activeVideoId: string | null;
  hasEndedTriggeredRef: MutableRefObject<boolean>;
  playerRef: MutableRefObject<any>;
  autoplayMutedRef: MutableRefObject<boolean>;
  ignoreLocalStateChangeUntilRef: MutableRefObject<number>;
  initialSeekTimeRef: MutableRefObject<number>;
  lastKnownTimeRef: MutableRefObject<number>;
  setIsPlayerReady: (ready: boolean) => void;
  setCurrentTime: (time: number) => void;
  setIsPlaying: (playing: boolean) => void;
  setNeedsUserGesture: (needs: boolean) => void;
  setDuration: (duration: number) => void;
  handlePlayerStateChange: (state: number) => void;
}

export function runYouTubeIframeEffect({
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
}: RunYouTubeIframeEffectOptions): (() => void) | undefined {
  hasEndedTriggeredRef.current = false;
  if (!activeVideoId) {
    if (playerRef.current) {
      try {
        playerRef.current.destroy();
      } catch (e) {}
      playerRef.current = null;
      setIsPlayerReady(false);
    }
    return;
  }

  let isMounted = true;
  let pollInterval: any = null;
  let targetElRetryCount = 0;

  const initOrLoad = () => {
    if (!isMounted) return;
    if (!window.YT || !window.YT.Player) return;

    const targetEl = document.getElementById('yt-watch-together-player-frame');
    if (!targetEl) {
      if (targetElRetryCount < 30) {
        targetElRetryCount++;
        setTimeout(initOrLoad, 100);
      }
      return;
    }

    if (playerRef.current) {
      try {
        const currentLoadedId = playerRef.current.getVideoData?.()?.video_id;
        if (currentLoadedId === activeVideoId) return;

        if (typeof playerRef.current.loadVideoById === 'function') {
          ignoreLocalStateChangeUntilRef.current = Date.now() + 3500;
          const seekToTime = initialSeekTimeRef.current || 0;
          initialSeekTimeRef.current = 0;
          lastKnownTimeRef.current = seekToTime;
          setCurrentTime(seekToTime);
          setIsPlaying(true);
          playerRef.current.loadVideoById({
            videoId: activeVideoId,
            startSeconds: seekToTime,
          });
          setTimeout(() => {
            try {
              const playPromise = playerRef.current?.playVideo?.();
              if (playPromise && typeof playPromise.catch === 'function') {
                playPromise.catch(() => {
                  try {
                    autoplayMutedRef.current = true;
                    playerRef.current?.mute?.();
                    playerRef.current?.playVideo?.();
                    setNeedsUserGesture(true);
                  } catch (e2) {}
                });
              }
            } catch (e) {
              try {
                autoplayMutedRef.current = true;
                playerRef.current?.mute?.();
                playerRef.current?.playVideo?.();
                setNeedsUserGesture(true);
              } catch (e2) {}
            }
            setTimeout(() => {
              if (!isMounted) return;
              try {
                const state = playerRef.current?.getPlayerState?.();
                if (state === -1 || state === 2 || state === 5) {
                  autoplayMutedRef.current = true;
                  playerRef.current?.mute?.();
                  playerRef.current?.playVideo?.();
                  setNeedsUserGesture(true);
                }
              } catch (e3) {}
            }, 600);
          }, 300);
        }
      } catch (err) {
        console.error('Error loading video in YT Player:', err);
      }
      return;
    }

    try {
      ignoreLocalStateChangeUntilRef.current = Date.now() + 1500;
      playerRef.current = new window.YT.Player('yt-watch-together-player-frame', {
        width: '100%',
        height: '100%',
        videoId: activeVideoId,
        playerVars: {
          autoplay: 1,
          controls: 1,
          rel: 0,
          enablejsapi: 1,
          playsinline: 1,
          origin: typeof window !== 'undefined' ? window.location.origin : undefined,
        },
        events: {
          onReady: (event: any) => {
            if (!isMounted) return;
            setIsPlayerReady(true);
            try {
              if (event.target.isMuted?.()) {
                event.target.unMute?.();
                event.target.setVolume?.(100);
              }
            } catch (e) {}
            try {
              const dur = event.target.getDuration?.() || 0;
              setDuration(dur);
              if (initialSeekTimeRef.current > 0) {
                event.target.seekTo(initialSeekTimeRef.current, true);
                initialSeekTimeRef.current = 0;
              }
              const playPromise = event.target.playVideo?.();
              if (playPromise && typeof playPromise.catch === 'function') {
                playPromise.catch(() => {
                  try {
                    autoplayMutedRef.current = true;
                    event.target.mute?.();
                    event.target.playVideo?.();
                    setNeedsUserGesture(true);
                  } catch (e2) {}
                });
              }
            } catch (e) {
              try {
                event.target.playVideo?.();
              } catch (e) {}
            }

            setTimeout(() => {
              if (!isMounted) return;
              try {
                const state = event.target.getPlayerState?.();
                if (state === -1 || state === 2 || state === 5) {
                  autoplayMutedRef.current = true;
                  event.target.mute?.();
                  event.target.playVideo?.();
                  setNeedsUserGesture(true);
                }
              } catch (e3) {}
            }, 600);
          },
          onStateChange: (event: any) => {
            if (!isMounted) return;
            handlePlayerStateChange(event.data);
          },
        },
      });
    } catch (err) {
      console.error('Failed to create YouTube Player:', err);
    }
  };

  if (window.YT && window.YT.Player) {
    setTimeout(initOrLoad, 50);
  } else {
    pollInterval = setInterval(() => {
      if (window.YT && window.YT.Player) {
        clearInterval(pollInterval);
        initOrLoad();
      }
    }, 200);
  }

  return () => {
    isMounted = false;
    if (pollInterval) clearInterval(pollInterval);
  };
}
