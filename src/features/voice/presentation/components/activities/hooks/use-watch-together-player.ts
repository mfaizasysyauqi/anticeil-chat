import React from 'react';
import { Socket } from 'socket.io-client';
import { toast } from 'sonner';
import { useYouTubePlayer, type YouTubeVideoItem } from '@/features/voice/presentation/components/activities/hooks/use-youtube-player';

export interface UseWatchTogetherPlayerParams {
  t: (text: string, params?: Record<string, any>) => string;
  channelId: string;
  activeVideoId: string | null;
  canEdit: boolean;
  isMeHost: boolean;
  socket: Socket | null;
  currentUser?: any;
  ytPlaylistRef: React.MutableRefObject<YouTubeVideoItem[]>;
  activeVideoIdRef: React.MutableRefObject<string | null>;
  participantsRef: React.MutableRefObject<any[]>;
  isMeHostRef: React.MutableRefObject<boolean>;
  canEditRef: React.MutableRefObject<boolean>;
  handleSelectVideoRef: React.MutableRefObject<(video: YouTubeVideoItem) => void>;
  hostUserId: string;
  hostUserName: string;
  hostUserAvatar: string | null;
  allowEveryoneEdit: boolean;
}

export function useWatchTogetherPlayer({
  t,
  channelId,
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
}: UseWatchTogetherPlayerParams) {
  return useYouTubePlayer({
    channelId,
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
}
