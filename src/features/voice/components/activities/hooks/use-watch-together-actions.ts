import React from 'react';
import { Socket } from 'socket.io-client';
import { toast } from 'sonner';
import { useTranslation } from '@/core/i18n';
import type { YouTubeVideoItem } from './use-youtube-player';

interface UseWatchTogetherActionsOptions {
  channelId: string;
  socket: Socket | null;
  currentUserName: string;
  currentUser?: any;
  canEdit: boolean;
  isMeHost: boolean;
  allowEveryoneEdit: boolean;
  ytVideos: YouTubeVideoItem[];
  ytPlaylist: YouTubeVideoItem[];
  ytSearchQuery: string;
  activeVideoId: string | null;
  setActiveVideoId: (videoId: string | null) => void;
  setIsExpandedVideo: (expanded: boolean) => void;
  setYtPlaylist: React.Dispatch<React.SetStateAction<YouTubeVideoItem[]>>;
  setYtSearchQuery: (query: string) => void;
  setSubmittedSearchQuery: (query: string) => void;
  setSearchTriggerCount: React.Dispatch<React.SetStateAction<number>>;
  ignoreLocalStateChangeUntilRef: React.MutableRefObject<number>;
  initialSeekTimeRef: React.MutableRefObject<number>;
  ytPlaylistRef: React.MutableRefObject<YouTubeVideoItem[]>;
  handleSelectVideoRef: React.MutableRefObject<(video: YouTubeVideoItem) => void>;
  setHostUserId: (userId: string) => void;
  setHostUserName: (userName: string) => void;
  setHostUserAvatar: (avatar: string | null) => void;
  setIsHostMenuOpen: (open: boolean) => void;
  setAllowEveryoneEdit: (allow: boolean) => void;
}

export function useWatchTogetherActions({
  channelId,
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
}: UseWatchTogetherActionsOptions) {
  const { t } = useTranslation();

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
      channelId,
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
      channelId,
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
      channelId,
      action: 'YOUTUBE_TOGGLE_EDIT_PERMISSION',
      payload: { allowEveryoneEdit: nextVal },
    });
  };

  return {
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
  };
}
