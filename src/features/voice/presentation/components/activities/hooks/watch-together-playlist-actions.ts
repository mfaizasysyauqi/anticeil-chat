import { toast } from 'sonner';
import type { YouTubeVideoItem } from '@/features/voice/presentation/components/activities/hooks/use-youtube-player';
import type {
  TranslateFn,
  UseWatchTogetherActionsOptions,
  WatchTogetherPlaylistActions,
} from '@/features/voice/presentation/components/activities/hooks/watch-together-actions-types';

export function createWatchTogetherPlaylistActions(
  options: UseWatchTogetherActionsOptions & { t: TranslateFn },
): WatchTogetherPlaylistActions {
  const {
    t,
    channelId,
    socket,
    currentUserName,
    currentUser,
    canEdit,
    ytPlaylist,
    activeVideoId,
    setActiveVideoId,
    setIsExpandedVideo,
    setYtPlaylist,
    ignoreLocalStateChangeUntilRef,
    initialSeekTimeRef,
    ytPlaylistRef,
    handleSelectVideoRef,
  } = options;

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
      channelId,
      action: 'YOUTUBE_CHANGE_VIDEO',
      payload: { videoId: video.id, isPlaying: true },
    });

    setTimeout(() => {
      socket?.emit('COMMUNITY_CALL_ACTIVITY_EVENT', {
        channelId,
        action: 'YOUTUBE_PLAY',
        payload: { videoId: video.id, currentTime: 0, senderId: currentUser?.id || socket?.id },
      });
    }, 1500);

    socket?.emit('COMMUNITY_CALL_ACTIVITY_EVENT', {
      channelId,
      action: 'YOUTUBE_UPDATE_PLAYLIST',
      payload: { playlist: nextPlaylist },
    });
  };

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
        channelId,
        action: 'YOUTUBE_UPDATE_PLAYLIST',
        payload: { playlist: nextPlaylist },
      });
      toast.success(t('Ditambahkan ke playlist: {{title}}', { title: video.title }));
    }

    if (!activeVideoId) {
      setActiveVideoId(video.id);
      setIsExpandedVideo(false);
      socket?.emit('COMMUNITY_CALL_ACTIVITY_EVENT', {
        channelId,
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
      channelId,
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
      channelId,
      action: 'YOUTUBE_UPDATE_PLAYLIST',
      payload: { playlist: nextPlaylist },
    });
    toast.success(t('Dihapus dari playlist: {{title}}', { title: item.title }));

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
      channelId,
      action: 'YOUTUBE_UPDATE_PLAYLIST',
      payload: { playlist: nextPlaylist },
    });
    toast.success(t('Akan diputar berikutnya: {{title}}', { title: item.title }));
  };

  return {
    handleSelectVideo,
    handleAddToQueue,
    handleReorderPlaylist,
    handleRemovePlaylistItem,
    handlePlayNext,
  };
}
