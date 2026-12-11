import { toast } from 'sonner';
import type { YouTubeVideoItem } from '@/features/voice/presentation/components/activities/hooks/use-youtube-player';
import type {
  TranslateFn,
  UseWatchTogetherActionsOptions,
  WatchTogetherHostActions,
} from '@/features/voice/presentation/components/activities/hooks/watch-together-actions-types';

export function createWatchTogetherHostActions(
  options: UseWatchTogetherActionsOptions & {
    t: TranslateFn;
    handleSelectVideo: (video: YouTubeVideoItem) => void;
  },
): WatchTogetherHostActions {
  const {
    t,
    channelId,
    socket,
    currentUserName,
    currentUser,
    canEdit,
    isMeHost,
    allowEveryoneEdit,
    ytVideos,
    ytSearchQuery,
    setYtPlaylist,
    setYtSearchQuery,
    setSubmittedSearchQuery,
    setSearchTriggerCount,
    setHostUserId,
    setHostUserName,
    setHostUserAvatar,
    setIsHostMenuOpen,
    setAllowEveryoneEdit,
    handleSelectVideo,
  } = options;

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
    handlePlayYouTubeUrl,
    handleSearchSubmit,
    handleTransferHost,
    handleClaimHost,
    handleToggleAllowEveryone,
  };
}
